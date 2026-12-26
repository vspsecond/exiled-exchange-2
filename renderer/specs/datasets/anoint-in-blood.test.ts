import { beforeAll, describe, expect, it } from "vitest";
import {
  allMistakes,
  isOnTradeSite,
  Language,
  loadGame,
  parse,
  presetsOf,
  searchOf,
} from "./helper";

// Each copy of the tablet rolls some of these; wording as in the game's data.
// null: the trade site has no filter for it.
const MODS: Array<[line: string, id: number | null]> = [
  ["Map contains The Crimson Wildwood", 2862642443],
  ["Map contains a Bloodbound Feeder", 856054164],
  ["Contains 2 additional Shrines to Romira", 900830418],
  ["Map contains 2 additional Bloodbound Rogue Exiles", 3289741000],
  ["Essence Monsters in Map are Bloodbound", 1987995822],
  ["Area contains 2 additional Essences", 395808938],
  ["Strongboxes in Map summon Bloodbound Rare monsters", 2392272770],
  ["Area contains an additional Strongbox", 3240183538],
  ["Area contains a Summoning Circle", 2839545956],
  ["Map contains an additional Summoning Circle", 2839545956],
  ["Map contains The Black Crow and many packs of bramble beasts", 1592393706],
  [
    "Map contains Gorian, the Moving Earth and many packs of their brood of vermin",
    286272493,
  ],
  [
    "Map contains Xilozoma, the Maw-Beast and many packs of beasts infused with the elements",
    2771409108,
  ],
  [
    "Map contains Caedron, the Hyena Lord and many packs of lesser beasts",
    1869653754,
  ],
  [
    "Map contains Zekoa, the Headcrusher and many packs of brutish quadrapeds",
    1269385073,
  ],
  [
    "Map contains Chetza, the Feathered Plague and many packs of mutated wildlife",
    2389318376,
  ],
  [
    "Map contains Karash, The Dune Dweller and many packs of arachnoids",
    3289135505,
  ],
  [
    "Map contains The Sandstrider and many packs aquatic mutations",
    2331158889,
  ],
  ["Blood from slain Enemies in Map merge to summon the Sanguar", null],
  ["Summoning Circles are bent to the will of Romira", null],
  [
    "All Extra Content in Map has a chance to be infuenced by the Sanguar",
    null,
  ],
];

// older modifiers: the Russian game has its own words for them
const TRANSLATED = new Set<number | null>([395808938, 3240183538, 2839545956]);

const NEVER_ON_HUNTING_GROUNDS = "explicit.stat_3674114622";

const TEXT = {
  en: ["Item Class: Tablet\nRarity: Unique", "Irradiated Tablet"],
  ru: ["Класс предмета: Плитка\nРедкость: Уникальный", "Заражённая плитка"],
};
const IMPLICIT = {
  en: "{ Implicit Modifier }\nAdds Irradiated to a Map\n3 uses remaining\n",
  ru: "{ Собственное свойство }\nДобавляет Заражение на карту\nОсталось зарядов - 3\n",
};
const UNSCALABLE = {
  en: " — Unscalable Value",
  ru: " — Неизменяемое значение",
};
const UNIQUE = { en: "{ Unique Modifier }", ru: "{ Уникальное свойство }" };

const tablet = (language: "en" | "ru", lines: string[]) =>
  [
    `${TEXT[language][0]}\nAnoint in Blood\n${TEXT[language][1]}\n`,
    language === "en" ? "Item Level: 82\n" : "Уровень предмета: 82\n",
    IMPLICIT[language],
    ["Cannot be applied to Hunting Grounds", ...lines]
      .map((line) => `${UNIQUE[language]}\n${line}${UNSCALABLE[language]}\n`)
      .join(""),
  ].join("--------\n");

describe.each<Language>(["en", "ru"])("Anoint in Blood, in %s", (language) => {
  beforeAll(() => loadGame(language));

  const mods = MODS.filter(
    ([, id]) => language === "en" || !TRANSLATED.has(id),
  );
  it.each(mods)("is searched by: %s", (line, id) => {
    const item = parse(tablet(language as "en" | "ru", [line]));
    expect(item.info.refName).toBe("Anoint in Blood");
    expect(item.unknownModifiers).toEqual([]);
    expect(allMistakes(item)).toEqual([]);

    const [preset] = presetsOf(item);
    const search = searchOf(item, preset);
    if (search.api !== "trade") throw new Error("not a search");
    expect(search.query).toMatchObject({
      name: "Anoint in Blood",
      type: "Irradiated Tablet",
    });
    const asked = preset.stats.filter((stat) => !stat.disabled);
    const ids = asked.flatMap((stat) => stat.tradeId);
    if (id) {
      expect(isOnTradeSite(`explicit.stat_${id}`)).toBe(true);
      expect(ids).toContain(`explicit.stat_${id}`);
    }
    // every copy has it, so it would only make the search longer
    expect(ids).not.toContain(NEVER_ON_HUNTING_GROUNDS);
  });
});
