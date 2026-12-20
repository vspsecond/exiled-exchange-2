import { describe, expect, it } from "vitest";
import { apiToSatisfySearch } from "@/web/price-check/trade/common";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { appData, Language, loadGame, parse, presetsOf } from "./helper";

// The trade site keeps how often a Mageblood has a Legacy as the value of that
// Legacy's stat. These tests ask every possible belt whether a search finds it.

type Belt = number[];
type Query = ReturnType<typeof createTradeRequest>["query"];

const LEGACIES = Array.from({ length: 14 }, (_, i) => i + 1);
const BELTS: Belt[] = LEGACIES.flatMap((a) =>
  LEGACIES.flatMap((b) =>
    LEGACIES.flatMap((c) => LEGACIES.map((d) => [a, b, c, d])),
  ),
).filter((belt) => belt.every((legacy, i) => !i || belt[i - 1] <= legacy));

const ID = "explicit.stat_264262054|";

function finds(query: Query, belt: Belt): boolean {
  return query.stats.every((group) => {
    const legacies = group.filters.filter(
      (filter) => filter.id.startsWith(ID) && !filter.disabled,
    );
    const matches = legacies.filter(({ id, value }) => {
      const copies = belt.filter((l) => id === ID + l).length;
      return (
        copies > 0 && copies >= (value?.min ?? 1) && copies <= (value?.max ?? 4)
      );
    });
    if (group.type === "and") return matches.length === legacies.length;
    return !legacies.length || matches.length >= (group.value?.min ?? 1);
  });
}

const TEXT: Record<Language, (legacies: string[]) => string> = {
  en: (legacies) => `Item Class: Belts
Rarity: Unique
Mageblood
Utility Belt
--------
Requires: Level 55
--------
Item Level: 80
--------
{ Implicit Modifier }
20% of Flask Recovery applied Instantly
{ Implicit Modifier — Charm }
Has 2(1-2) Charm Slots
--------
${legacies.map((legacy) => `{ Unique Modifier }\n${legacy}(...) — Unscalable Value`).join("\n")}
{ Unique Modifier }
All Mage's Legacies have 40(25-50)% increased effect per duplicate Mage's Legacy you have
`,
  ru: (legacies) => `Класс предмета: Пояса
Редкость: Уникальный
BELT
--------
Требуется: Уровень 55
--------
Уровень предмета: 80
--------
${legacies.map((legacy) => `{ Уникальное свойство }\n${legacy}(...) — Неизменяемое значение`).join("\n")}
`,
};

interface StatLine {
  ref: string;
  matchers: Array<{ string: string; value: number }>;
}
const named = (language: Language, refName: string) =>
  appData<{ refName: string; name: string }>(language, "items").find(
    (item) => item.refName === refName,
  )!.name;

function checked(language: Language, belt: Belt) {
  const { matchers } = appData<StatLine>(language, "stats").find(
    (stat) => stat.ref === "Legacy of #",
  )!;
  const text = TEXT[language](
    belt.map((value) => matchers.find((m) => m.value === value)!.string),
  ).replace(
    "BELT",
    () => `${named(language, "Mageblood")}\n${named(language, "Utility Belt")}`,
  );
  const item = parse(text);
  expect(item.unknownModifiers).toEqual([]);
  const [preset, ...others] = presetsOf(item);
  expect(others).toEqual([]);
  expect(apiToSatisfySearch(item, preset.stats, preset.filters)).toBe("trade");
  const rows = preset.stats.filter((s) => s.statRef === "Legacy of #");
  return {
    rows,
    duplicates: preset.stats.find((s) => s.tradeId[0] === "item.duplicates")!,
    found: () => {
      const { query } = createTradeRequest(preset.filters, preset.stats, item);
      return BELTS.filter((other) => finds(query, other));
    },
  };
}

const GOLD = 5;
const GRANITE = 6;
const QUICKSILVER = 8;
const has = (belt: Belt, ...legacies: Belt) =>
  legacies.every((legacy) => belt.includes(legacy));
const copies = (belt: Belt, legacy: number) =>
  belt.filter((l) => l === legacy).length;

describe.each<Language>(["en", "ru"])("Mageblood, in %s", (language) => {
  it("finds only belts with the same Legacies, equal ones counted", async () => {
    await loadGame(language);
    expect(BELTS).toHaveLength(2380);
    // all belts of the first four Legacies and a part of the others
    const belts = BELTS.filter(
      (belt, i) => belt.every((legacy) => legacy <= 4) || i % 60 === 0,
    );
    for (const belt of belts) {
      const { rows, found } = checked(language, belt);
      expect(rows.map((row) => row.option!.value).toSorted((a, b) => a - b))
        // a row for every line of the belt, all selected
        .toEqual(belt);
      expect(rows.every((row) => !row.disabled && !row.hidden)).toBe(true);
      expect(found()).toEqual([belt]);
    }
  });

  it("follows the rows the player selects", async () => {
    await loadGame(language);
    const belt = [GOLD, GOLD, GRANITE, QUICKSILVER];
    const { rows, found } = checked(language, belt);
    const [gold] = rows.filter((row) => row.option!.value === GOLD);

    gold.disabled = true;
    expect(found()).toEqual(
      BELTS.filter((other) => has(other, GOLD, GRANITE, QUICKSILVER)),
    );

    gold.disabled = false;
    for (const row of rows) row.disabled = row.option!.value !== GOLD;
    expect(found()).toEqual(BELTS.filter((other) => copies(other, GOLD) >= 2));
  });

  it("finds any duplicate when that is selected", async () => {
    await loadGame(language);
    const belt = [GOLD, GOLD, GRANITE, QUICKSILVER];
    const { duplicates, found } = checked(language, belt);
    expect(duplicates.disabled && !!duplicates.hidden).toBe(true);
    expect(duplicates.roll!.min).toBe(1);
    duplicates.disabled = false;
    expect(found()).toEqual([
      [GOLD, GOLD, GRANITE, QUICKSILVER],
      [GOLD, GRANITE, GRANITE, QUICKSILVER],
      [GOLD, GRANITE, QUICKSILVER, QUICKSILVER],
    ]);
  });
});
