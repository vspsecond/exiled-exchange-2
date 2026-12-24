import { beforeAll, describe, expect, it } from "vitest";
import {
  allMistakes,
  isOnTradeSite,
  loadGame,
  parse,
  presetsOf,
  roll,
  searchOf,
  testData,
  TRADE_BASES,
} from "./helper";

interface Lines {
  lines: string[];
  ids: number[];
}
interface Unique {
  name: string;
  base: string;
  skills: string[];
  implicits: Lines[];
  mods: Lines[];
}

function itemText(item: Unique): string {
  const mods = (title: string, all: Lines[]) =>
    all.map((mod) => `{ ${title} }\n${mod.lines.map(roll).join("\n")}`);
  return [
    [`Item Class: Any\nRarity: Unique\n${item.name}\n${item.base}`],
    ["Item Level: 84"],
    item.skills.map(roll),
    mods("Implicit Modifier", item.implicits),
    mods("Unique Modifier", item.mods),
  ]
    .filter((section) => section.length)
    .map((section) => section.join("\n") + "\n")
    .join("--------\n");
}

describe("every unique item", () => {
  beforeAll(() => loadGame("en"));

  it("is recognised and searched by the right stats", () => {
    const uniques = testData<Unique>("uniques.ndjson");
    const problems: string[] = [];
    for (const unique of uniques) {
      const item = parse(itemText(unique));
      if (item.info.refName !== unique.name) {
        problems.push(`${unique.name}: taken for ${item.info.refName}`);
      }
      const found = item.statsByType.flatMap(
        ({ stat, type }) => stat.trade.ids?.[type] ?? [],
      );
      const check = (type: string, mods: Lines[]) => {
        for (const mod of mods) {
          const ids = mod.ids
            .map((id) => `${type}.stat_${id}`)
            .filter(isOnTradeSite);
          if (
            ids.length &&
            !ids.some((id) => found.some((f) => f.split("|")[0] === id))
          ) {
            problems.push(`${unique.name}: ${mod.lines.join(" / ")}`);
          }
        }
      };
      check("implicit", unique.implicits);
      check("explicit", unique.mods);
      problems.push(...allMistakes(item).map((m) => `${unique.name}: ${m}`));
    }
    expect(uniques.length).toBeGreaterThan(250);
    expect(problems).toEqual([]);
  });

  it("is searched on the base it has", () => {
    const problems = Object.entries(TRADE_BASES)
      .flatMap(([name, bases]) => bases.map((base) => ({ name, base })))
      .filter(({ name, base }) => {
        const text = { name, base, skills: [], implicits: [], mods: [] };
        const item = parse(itemText(text));
        return presetsOf(item).some((preset) => {
          const { query } = searchOf(item, preset) as {
            query: { name?: string; type?: string };
          };
          return query.name !== name || query.type !== base;
        });
      });
    expect(problems).toEqual([]);
  });

  it("selects a high physical roll of a weapon, not a low one", () => {
    const chosen = (value: number, times: string) => {
      const item = parse(
        itemText({
          name: "Redemption",
          base: "Trarthan Cannon",
          skills: [],
          implicits: [{ lines: ["Cannot load or fire Ammunition"], ids: [] }],
          mods: [],
        }) +
          `--------\n{ Unique Modifier }\n${value}(300-400)% increased Physical Damage\n` +
          `{ Unique Modifier }\n33(40-20)% reduced Cooldown Recovery Rate\n` +
          `{ Unique Modifier }\nGain 1 Explosive Rhythm every ${times} you use a Grenade Skill\n` +
          "Remove all Explosive Rhythm on reaching 10 to gain Explosive Fervour for 10 Seconds\n" +
          "{ Unique Modifier }\n+10(5-20) to Strength\n",
      );
      expect(item.unknownModifiers).toEqual([]);
      return presetsOf(item)[0]
        .stats.filter((stat) => !stat.disabled)
        .map((stat) => stat.statRef);
    };
    expect(chosen(383, "1(1-2) time")).toEqual([
      "#% increased Physical Damage",
    ]);
    expect(chosen(310, "2(1-2) times")).toEqual([]);
  });

  // the trade site finds worse items than yours when this is the wrong way round
  it.each([
    ["-10(-10--5) Physical Damage taken from Attack Hits", "max"],
    ["Lose 5(4-6)% of maximum Life per second", "max"],
    ["+50(40-60) to maximum Life", "min"],
    ["+150(100-200) Strength Requirement", "max"],
  ])("is searched for a better %s", (line, side) => {
    const item = parse(
      itemText({
        name: "Bramblejack",
        base: "Rusted Cuirass",
        skills: [],
        implicits: [],
        mods: [],
      }) + `--------\n{ Unique Modifier }\n${line}\n`,
    );
    const roll = presetsOf(item)[0].stats.find((stat) =>
      stat.tag.includes("explicit"),
    )!.roll!;
    expect([roll.min ? "min" : "", roll.max ? "max" : ""].join("")).toBe(side);
  });
});
