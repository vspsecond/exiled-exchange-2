import { describe, expect, it } from "vitest";
import { CLIENT_STRINGS as _$, Stat, StatOrGroup } from "@/assets/data";
import { appData, Language, loadGame, parse, REDUCED_WORDINGS } from "./helper";

/** How the game writes the line of a stat: in the item's mod header or at its end */
const WRITTEN: Record<string, (line: string) => string> = {
  explicit: (line) => `{ ${_$.PREFIX_MODIFIER} "Doom" }\n${line}`,
  implicit: (line) => `{ ${_$.IMPLICIT_MODIFIER} }\n${line}`,
  fractured: (line) =>
    `{ ${_$.FRACTURED_MODIFIER} ${_$.PREFIX_MODIFIER} "Doom" }\n${line}`,
  desecrated: (line) =>
    `{ ${_$.DESECRATED_MODIFIER} ${_$.PREFIX_MODIFIER} "Doom" }\n${line}`,
  crafted: (line) =>
    `{ ${_$.CRAFTED_MODIFIER} ${_$.PREFIX_MODIFIER} "Doom" }\n${line}`,
  enchant: (line) => `${line} (enchant)`,
  rune: (line) => `${line} (rune)`,
};

const itemText = (mod: string, base: string) => `${_$.ITEM_CLASS}?
${_$.RARITY}${_$.RARITY_RARE}
Doom Grip
${base}
--------
${_$.ITEM_LEVEL}84
--------
${mod}
`;

describe.each<Language>(["en", "ru"])("every stat, in %s", (language) => {
  it("is read back from an item with its value and trade id", async () => {
    await loadGame(language);
    const base = { en: "Ruby Ring", ru: "Кольцо с рубином" }[language];
    const problems: string[] = [];
    let checked = 0;

    const check = (stat: Stat, type: string, line: string, value?: number) => {
      checked += 1;
      const item = parse(itemText(WRITTEN[type](line), base));
      const [found] = item.statsByType;
      const ids = found?.stat.trade.ids?.[found.type] ?? [];
      const roll = found?.sources[0].contributes?.value;
      if (
        item.unknownModifiers.length ||
        found?.type !== type ||
        !stat.trade.ids[type].every((id) => ids.includes(id)) ||
        (value !== undefined && roll !== value)
      ) {
        problems.push(
          `${type}: ${line} -> ${found ? `${ids} = ${roll}` : "not read"}`,
        );
      }
    };

    for (const entry of appData<StatOrGroup>(language, "stats")) {
      // a group's stats share a text; the item decides between them
      if ("stats" in entry) continue;
      for (const type in WRITTEN) {
        if (!entry.trade.ids?.[type]) continue;
        for (const [i, matcher] of entry.matchers.entries()) {
          const { string } = matcher;
          // a slip in the game's Russian text, for a value no item has
          if (string.includes("#}")) continue;
          // read by an earlier wording of the same stat
          if (
            entry.matchers.some(
              (m, j) =>
                j !== i &&
                (string.startsWith(`${m.string}\n`) ||
                  (j < i && m.string === string)),
            )
          ) {
            continue;
          }
          const holes = matcher.string.split("#").length - 1;
          const line = matcher.string.replace(/#/g, "7");
          const value =
            holes === 1 && matcher.value === undefined
              ? matcher.negate
                ? -7
                : 7
              : undefined;
          check(entry, type, line, value);
        }
      }
    }
    expect(checked).toBeGreaterThan(5000);
    expect(problems).toEqual([]);
  });
});

it("knows which wording the trade site counts", async () => {
  await loadGame("en");
  const problems: string[] = [];
  for (const entry of appData<StatOrGroup>("en", "stats")) {
    for (const stat of "stats" in entry ? entry.stats : [entry]) {
      for (const id of Object.values(stat.trade.ids ?? {}).flat()) {
        const text = REDUCED_WORDINGS[id];
        const same = stat.matchers.filter((m) => m.string === text);
        if (
          same.length &&
          same.every((m) => m.negate) !== !!stat.trade.inverted
        ) {
          problems.push(`${id} ${text}`);
        }
      }
    }
  }
  expect(problems).toEqual([]);
});

it("is searched the same way in both languages", () => {
  const [en, ru] = (["en", "ru"] as const).map(
    (language) =>
      new Set(
        appData<StatOrGroup>(language, "stats")
          .flatMap((entry) => ("stats" in entry ? entry.stats : [entry]))
          .map(({ ref, better, trade }) =>
            JSON.stringify({ ref, better, trade }),
          ),
      ),
  );
  expect(ru).toEqual(en);
});
