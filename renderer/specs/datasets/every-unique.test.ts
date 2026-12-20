import { beforeAll, describe, expect, it } from "vitest";
import {
  allMistakes,
  isOnTradeSite,
  loadGame,
  parse,
  testData,
  roll,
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
});
