// Rebuilds the test data in this folder after a game patch:
//   node specs/datasets/update.mjs <trade lists folder> <league>
// <trade lists folder> has the trade site's public lists, saved from
// https://www.pathofexile.com/api/trade2/data/{stats,items,static,filters}
// as stats.json, items.json, static.json and filters.json.
// Modifiers, bases and uniques come from Path of Building (MIT, see README.md).
import fs from "fs";
import path from "path";

const REPO = "PathOfBuildingCommunity/PathOfBuilding-PoE2";
const HERE = import.meta.dirname;
const [, , LISTS, LEAGUE] = process.argv;

// ---- the trade site: every id a search may use

const list = (name) =>
  JSON.parse(fs.readFileSync(path.join(LISTS, `${name}.json`), "utf8")).result;

const stats = {};
// wordings that count down: for "#% reduced ..." the site expects 20, not -20
const reduced = {};
for (const entry of list("stats").flatMap((group) => group.entries)) {
  const dot = entry.id.indexOf(".");
  (stats[entry.id.slice(0, dot)] ??= []).push(entry.id.slice(dot + 1));
  if (
    /#.*\b(reduced|less|slower|fewer|slowed|lose)\b|\b(slowed|lose)\b.*#/i.test(
      entry.text,
    )
  ) {
    reduced[entry.id] = entry.text.replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, "$1");
  }
}
const items = list("items").flatMap((group) => group.entries);
const filters = {};
for (const group of list("filters")) {
  filters[group.id] = {};
  for (const filter of group.filters) {
    filters[group.id][filter.id] =
      filter.option?.options?.map((option) => option.id) ?? null;
  }
}
const unique = (values) => [...new Set(values.filter(Boolean))].sort();
fs.writeFileSync(
  path.join(HERE, "trade-site.json"),
  JSON.stringify(
    {
      stats,
      reduced,
      types: unique(items.map((item) => item.type)),
      names: unique(items.map((item) => item.name)),
      // uniques that have several bases, like "Runemastered Iron Crown"
      bases: Object.fromEntries(
        unique(items.map((item) => item.name))
          .filter((name) => name !== "INCOMPLETE")
          .map((name) => [
            name,
            unique(
              items
                .filter((item) => item.name === name)
                .map((item) => item.type),
            ),
          ])
          .filter(([, types]) => types.length > 1),
      ),
      tags: unique(list("static").flatMap((g) => g.entries.map((e) => e.id))),
      filters,
    },
    null,
    0,
  ).replaceAll("],", "],\n") + "\n",
);

// ---- the prices the app downloads: only the names, the values change daily

const PRICES = "https://api.exiledexchange2.dev/proxy";
const getJson = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return await response.json();
};
const schema = await getJson(`${PRICES}/data/namespaceMap.json`);
const overview = await getJson(
  `${PRICES}/${encodeURIComponent(LEAGUE)}/overviewData.json`,
);
fs.writeFileSync(
  path.join(HERE, "prices.json"),
  `{"map":${JSON.stringify(schema.map)},\n"names":{\n` +
    overview.itemOverviews
      .map(({ type, lines }) => {
        const names = lines
          .map(({ name, variant }) => (variant ? [name, variant] : [name]))
          .sort();
        return `${JSON.stringify(type)}:${JSON.stringify(names)}`;
      })
      .join(",\n") +
    "}}\n",
);

// ---- Path of Building

async function pob(file) {
  const url = `https://raw.githubusercontent.com/${REPO}/dev/src/Data/${file}.lua`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.text()).replaceAll("\r", "");
}

const STRING = /"((?:[^"\\]|\\.)*)"/g;
const strings = (lua) =>
  Array.from(lua.matchAll(STRING), (m) =>
    m[1].replaceAll("\\n", "\n").replace(/\\(.)/g, "$1"),
  );
const field = (lua, name) =>
  new RegExp(`\\b${name} = "((?:[^"\\\\]|\\\\.)*)"`).exec(lua)?.[1];

/** "+(5-8) to Strength" -> "+# to Strength" */
const template = (text) =>
  text.replace(/([+-]?)\(-?[\d.]+--?[\d.]+\)|([+-]?)\d+(?:\.\d+)?/g, "$1$2#");

const BASES =
  "amulet axe belt body boots bow claw coin crossbow dagger flail flask focus gloves helmet jewel mace quiver ring sceptre shield spear staff sword talisman traptool wand".split(
    " ",
  );
const KINDS = {
  ModItem: "explicit",
  ModJewel: "explicit",
  ModFlask: "explicit",
  ModCharm: "explicit",
  ModAssassinCoin: "explicit",
  ModBloodmarked: "explicit",
  ModVeiled: "desecrated",
  ModCorrupted: "corrupted",
  ModItemExclusive: "unique",
};

const bases = [];
for (const lua of await Promise.all(
  BASES.map((name) => pob(`Bases/${name}`)),
)) {
  for (const [, base] of lua.matchAll(
    /itemBases\[.*\] = \{\n([\s\S]*?)\n\}/g,
  )) {
    bases.push({
      name: field(base, "name"),
      type: field(base, "type"),
      tags: new Set(/\btags = \{(.*)\}/.exec(base)[1].match(/\w+(?= = true)/g)),
    });
  }
}

const mods = [];
for (const [file, kind] of Object.entries(KINDS)) {
  for (const line of (await pob(file)).split("\n")) {
    if (!/^\t\["/.test(line)) continue;
    const head = line
      .slice(line.indexOf("{"), line.indexOf("statOrder = "))
      .replace(/\b(type|affix|group) = "(?:[^"\\]|\\.)*",/g, "");
    const hashes = line.slice(line.indexOf("tradeHashes = "));
    let lines = strings(head);
    // the beginning of a radius jewel's line is only in the trade texts
    const full = strings(hashes);
    if (
      full.length === lines.length &&
      full.every((text, i) => text !== lines[i] && text.endsWith(lines[i]))
    ) {
      lines = full;
    }
    const weights = /weightVal = \{(.*?)\}/.exec(line)[1].match(/\d+/g) ?? [];
    mods.push({
      file,
      kind,
      suffix: field(line, "type") === "Suffix",
      name: field(line, "affix") ?? "",
      lines,
      ids: Array.from(hashes.matchAll(/\[(\d+)\]/g), (m) => Number(m[1])),
      spawn: strings(/weightKey = \{(.*?)\}/.exec(line)[1]).map((tag, i) => [
        tag,
        Number(weights[i]),
      ]),
    });
  }
}

// one line per wording: where it can roll, and its trade ids
const OWN_ITEMS = {
  ModJewel: "Jewel",
  ModFlask: "Flask",
  ModCharm: "Charm",
  ModAssassinCoin: "Prospero's Coin",
};
const rows = new Map();
for (const mod of mods) {
  if (mod.kind === "unique" || !mod.lines.length) continue;
  // a formatting slip in the source, and "Legacy of (1-14)": a name in the game
  if (mod.lines.some((line) => /\{0|^Legacy of \(/.test(line))) continue;
  const on = new Map();
  for (const base of bases) {
    if (on.has(base.type) || base.tags.has("demigods")) continue;
    const own = OWN_ITEMS[mod.file];
    const special = Object.values(OWN_ITEMS).includes(base.type);
    if (own ? own !== base.type : special) {
      // corrupted and desecrated jewels are in the files of the other items
      if (own || mod.kind === "explicit" || base.type !== "Jewel") continue;
    }
    const spawn = mod.spawn.find(([tag]) => base.tags.has(tag));
    if (spawn?.[1] > 0) on.set(base.type, base.name);
  }
  if (!on.size) continue;
  const key = JSON.stringify([mod.kind, mod.lines.map(template), mod.ids]);
  const row = rows.get(key);
  if (row) {
    for (const [type, name] of on) {
      if (!row.on.has(type)) row.on.set(type, name);
    }
  } else {
    rows.set(key, { ...mod, on });
  }
}

// what runes and soul cores add, on the items that take them
const SOCKETS = {
  "weapon": ["One Hand Mace", "Bow", "Spear", "Crossbow", "Staff"],
  "caster": ["Wand", "Staff"],
  "armour": ["Body Armour", "Helmet", "Gloves", "Boots", "Shield"],
  "buckler": ["Leather Buckler"],
  "targe": ["Hardwood Targe"],
  "tower shield": ["Splintered Tower Shield"],
  "crest shield": ["Blazon Crest Shield"],
  "quarterstaff": ["Wrapped Quarterstaff"],
};
const titleCase = (text) => text.replace(/\b\w/g, (c) => c.toUpperCase());
let slot;
for (const line of (await pob("ModRunes")).split("\n")) {
  slot = /^\t\t\["(.+)"\] = \{$/.exec(line)?.[1] ?? slot;
  if (!/^\t+tradeHashes = /.test(line)) continue;
  const ids = Array.from(line.matchAll(/\[(\d+)\]/g), (m) => Number(m[1]));
  const lines = strings(line);
  const on = (SOCKETS[slot] ?? [titleCase(slot)]).map(
    (type) => bases.find((base) => base.type === type)?.name ?? type,
  );
  const key = JSON.stringify(["rune", lines.map(template), ids]);
  const row = rows.get(key) ?? { kind: "rune", lines, ids, on: new Map() };
  for (const name of on) row.on.set(name, name);
  rows.set(key, row);
}

fs.writeFileSync(
  path.join(HERE, "modifiers.ndjson"),
  Array.from(
    rows.values(),
    ({ kind, suffix, name, lines, ids, on }) =>
      JSON.stringify({ kind, suffix, name, lines, ids, on: [...on.values()] }) +
      "\n",
  ).join(""),
);

// ---- uniques, as they drop now

const idsOf = new Map();
for (const mod of mods) {
  const key = template(mod.lines.join("\n"));
  if (!idsOf.has(key)) idsOf.set(key, new Set());
  for (const id of mod.ids) idsOf.get(key).add(id);
}

const uniques = new Map();
for (const lua of await Promise.all(
  BASES.map((name) => pob(`Uniques/${name}`).catch(() => "")),
)) {
  for (const [, text] of lua.matchAll(/\[\[\n?([\s\S]*?)\]\]/g)) {
    const all = text.split("\n").map((line) => line.trim());
    const count = (prefix) => all.filter((l) => l.startsWith(prefix)).length;
    const value = (prefix) =>
      Number(all.find((l) => l.startsWith(prefix))?.slice(prefix.length));
    const start = all.findIndex((line) => line.startsWith("Implicits: "));
    const base = all
      .slice(1, 8)
      .map((line) => line.replace(/\{.*?\}/g, ""))
      .filter((line) => bases.some((b) => b.name === line))
      .at(-1);
    if (start === -1 || !base) continue;
    const variant = value("Selected Variant: ") || count("Variant: ");
    const version = count("Version: ");
    const implicits = value("Implicits: ");

    const current = [];
    for (const [i, raw] of all.slice(start + 1).entries()) {
      const only = (name, now) => {
        const ids = new RegExp(`\\{${name}:([\\d,]+)\\}`).exec(raw)?.[1];
        return !ids || ids.split(",").includes(String(now));
      };
      const line = raw.replace(/\{.*?\}/g, "");
      if (!line || !only("variant", variant) || !only("version", version)) {
        continue;
      }
      current.push({ line, implicit: i < implicits });
    }
    const out = { name: all[0], base, skills: [], implicits: [], mods: [] };
    for (let i = 0; i < current.length;) {
      const { line, implicit } = current[i];
      if (line.startsWith("Grants Skill: ")) {
        out.skills.push(line);
        i += 1;
        continue;
      }
      // a modifier of several lines
      const part = [4, 3, 2]
        .map((n) => current.slice(i, i + n).map((row) => row.line))
        .find(
          (lines) => lines.length > 1 && idsOf.has(template(lines.join("\n"))),
        );
      const lines = part ?? [line];
      out[implicit ? "implicits" : "mods"].push({
        lines,
        ids: [...(idsOf.get(template(lines.join("\n"))) ?? [])],
      });
      i += lines.length;
    }
    uniques.set(out.name, out);
  }
}
fs.writeFileSync(
  path.join(HERE, "uniques.ndjson"),
  Array.from(uniques.values(), (item) => JSON.stringify(item) + "\n").join(""),
);

console.log(`${rows.size} modifiers, ${uniques.size} uniques`);
