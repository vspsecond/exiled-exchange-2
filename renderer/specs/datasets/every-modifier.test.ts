import { beforeAll, describe, expect, it } from "vitest";
import { betterRoll } from "@/web/price-check/filters/create-stat-filters";
import {
  allMistakes,
  isOnTradeSite,
  knownBase,
  loadGame,
  parse,
  testData,
  roll,
} from "./helper";

interface Modifier {
  kind: "explicit" | "desecrated" | "corrupted" | "rune";
  suffix?: boolean;
  name?: string;
  lines: string[];
  ids: number[];
  on: string[];
}

const MAGIC = /Flask$|Charm$|Coin$/;

function itemText(mod: Modifier, base: string): string {
  const magic = MAGIC.test(base);
  const name = magic
    ? mod.suffix
      ? `${base} ${mod.name}`.trim()
      : `${mod.name} ${base}`.trim()
    : `Doom Grip\n${base}`;
  const header =
    mod.kind === "corrupted"
      ? "Corruption Enhancement"
      : `${mod.kind === "desecrated" ? "Desecrated " : ""}${mod.suffix ? "Suffix" : "Prefix"} Modifier "${mod.name || "Doom"}" (Tier: 1)`;
  const lines = mod.lines.map(roll);
  if (mod.kind === "rune") lines[lines.length - 1] += " (rune)";
  return `Item Class: Any
Rarity: ${magic ? "Magic" : "Rare"}
${name}
--------
Item Level: 84
--------
${mod.kind === "rune" ? "" : `{ ${header} }\n`}${lines.join("\n")}
`;
}

describe("every modifier items can roll", () => {
  beforeAll(() => loadGame("en"));

  it("is searched by its own trade id on every item it rolls on", () => {
    const problems: string[] = [];
    let checked = 0;
    for (const mod of testData<Modifier>("modifiers.ndjson")) {
      const type = mod.kind === "corrupted" ? "enchant" : mod.kind;
      const ids = mod.ids
        .map((id) => `${type}.stat_${id}`)
        .filter(isOnTradeSite);
      for (const base of mod.on) {
        if (!knownBase(base)) continue;
        checked += 1;
        const item = parse(itemText(mod, base));
        const found = item.statsByType.flatMap(
          ({ stat, type }) => stat.trade.ids?.[type] ?? [],
        );
        const missing = ids.filter(
          (id) => !found.some((other) => other.split("|")[0] === id),
        );
        const unread = item.unknownModifiers.map((line) => line.text);
        const wrong = allMistakes(item);
        if (missing.length || (ids.length && unread.length) || wrong.length) {
          problems.push(
            `${base}: ${mod.lines.join(" / ")} -> ${[...found, ...wrong].join(", ") || "not read"}, not ${missing.join(", ")}`,
          );
        }
      }
    }
    expect(checked).toBeGreaterThan(1500);
    expect(problems).toEqual([]);
  });

  // the trade site finds worse items than yours when this is the wrong way round
  it("is searched for better rolls, not worse ones", () => {
    const problems: string[] = [];
    for (const mod of testData<Modifier>("modifiers.ndjson")) {
      // an item's own modifiers help the player, if they are not a trade-off
      if (!/explicit|desecrated/.test(mod.kind) || mod.lines.length > 1)
        continue;
      const base = mod.on.find(knownBase);
      if (!base) continue;
      const item = parse(itemText(mod, base));
      for (const { stat, sources } of item.statsByType) {
        const value = sources[0].contributes?.value;
        if (value && betterRoll(stat) === -Math.sign(value)) {
          problems.push(`${mod.lines[0]} on ${item.info.refName}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
