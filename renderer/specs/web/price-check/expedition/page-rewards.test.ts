import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import {
  PageReward,
  readPage,
  readPageRewards,
  rewardPriceQuery,
  TextLine,
} from "@/web/price-check/expedition/page-rewards";
import { loadTomeBook } from "@/web/price-check/expedition/tome-book";
import { jokeKind } from "@/web/price-check/expedition/jokes";
import { setupTests } from "@specs/vitest.setup";

const line = (
  text: string,
  x: number,
  y: number,
  width: number,
  height = 20,
): TextLine => ({ text, x, y, width, height });

// Windows OCR of a Runeshape Tome page (1.0), rows end at x = 715
const TOME = [
  line("Runeshape Combimt10M _", 276, 118, 319),
  line("6x Blacksmith's Whetstone", 411, 175, 304),
  line("6x Arcanist's Etcher", 492, 238, 223),
  line("6x Armourer's Scrap", 488, 301, 226),
  line("4x Blacksmith's Whetstone", 411, 364, 303),
  line("4x Arcanist's Etcher", 493, 427, 222),
  line("4x Armourer's Scrap", 489, 490, 225),
];

describe("Runeshape Tome rewards read from the screen", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it("takes the page's rows and ignores other text on screen", () => {
    const rewards = readPageRewards(
      [
        line("Exalted Orb", 1500, 640, 120), // a label on the ground
        line("You have joined global chat channel 820", 20, 900, 400),
        ...TOME,
      ],
      { x: 600, y: 300 },
    );
    expect(rewards.map((r) => [r.count, r.item?.refName])).toEqual([
      [6, "Blacksmith's Whetstone"],
      [6, "Arcanist's Etcher"],
      [6, "Armourer's Scrap"],
      [4, "Blacksmith's Whetstone"],
      [4, "Arcanist's Etcher"],
      [4, "Armourer's Scrap"],
    ]);
  });

  it("joins a row Windows split at a wide space", () => {
    // Windows OCR of a page of runes: "1x Greater Storm" and "Rune"
    const rewards = readPageRewards([
      line("GAME PAUSED", 1122, 188, 316, 35),
      line("IX Greater Storm", 464, 220, 186, 18),
      line("Rune", 661, 220, 54, 18),
      line("IX Greater Desert Rune", 459, 283, 256, 18),
      line("IX Greater Iron", 484, 346, 164, 18),
      line("Rune", 660, 346, 55, 18),
      line("IX Greater Glacial", 456, 407, 192),
      line("Rune", 660, 409, 54, 18),
      line("IX Storm Rune", 554, 472, 161, 18),
      line("IX Desert Rune", 550, 535, 164, 18),
      line("IX Iron Rune", 575, 598, 140, 18),
      line("IX Glacial Rune", 547, 659, 167),
    ]);
    expect(rewards.map((r) => [r.count, r.item?.refName])).toEqual([
      [1, "Greater Storm Rune"],
      [1, "Greater Desert Rune"],
      [1, "Greater Iron Rune"],
      [1, "Greater Glacial Rune"],
      [1, "Storm Rune"],
      [1, "Desert Rune"],
      [1, "Iron Rune"],
      [1, "Glacial Rune"],
    ]);
  });

  it("takes the rows any read of the picture found, most reads deciding", () => {
    // the picture read as it is, in another tone (askew: garbage) and at
    // another size; the tome's frame read after a row ("<")
    const asIs = [
      TOME[1],
      line("6x Arcanist's Etcher <", 492, 238, 250),
      TOME[4],
      TOME[5],
      TOME[6],
    ];
    const toned = [line("Ruweshape c?CiQ/", 300, 400, 160), TOME[5]];
    const sized = [
      TOME[1],
      TOME[3],
      TOME[4],
      line("8x Arcanist's Etcher", 493, 427, 222),
      TOME[6],
    ];
    const rewards = readPage([asIs, toned, sized]);
    expect(rewards.map((r) => `${r.count}x ${r.item?.refName}`)).toEqual([
      "6x Blacksmith's Whetstone",
      "6x Arcanist's Etcher",
      "6x Armourer's Scrap",
      "4x Blacksmith's Whetstone",
      "4x Arcanist's Etcher",
      "4x Armourer's Scrap",
    ]);
    // its price right after the row, not after the frame
    expect(rewards[1].line.x + rewards[1].line.width).toBe(715);
  });

  it("takes a row that lost its count and start only as its list allows", async () => {
    // "1x Greater Storm Rune" read as "Storm Rune", a cheaper rune's name
    const runes = [
      line("Storm Rune", 590, 220, 125, 18),
      line("IX Greater Desert Rune", 459, 283, 256, 18),
      line("IX Greater Iron Rune", 484, 346, 231, 18),
      line("IX Storm Rune", 554, 472, 161, 18),
      line("IX Desert Rune", 550, 535, 164, 18),
    ];
    const show = (rewards: PageReward[]) =>
      rewards.map((r) => `${r.count}x ${r.item?.refName}`);
    expect(show(readPageRewards(runes))).toEqual([
      "1x Greater Desert Rune",
      "1x Greater Iron Rune",
      "1x Storm Rune",
      "1x Desert Rune",
    ]);
    // the page's list holds only a Greater Storm Rune before the Desert one
    const book = await loadTomeBook();
    expect(show(readPageRewards(runes, undefined, book))[0]).toBe(
      "1x Greater Storm Rune",
    );
  });

  it("forgives small OCR mistakes and keeps rows it cannot price", () => {
    const rewards = readPageRewards([
      line("6x Blacksmlth's Whetstone", 411, 175, 304),
      line("Uncut Skill Gem (Level 12)", 451, 238, 264),
      line("5x Random Currency", 520, 301, 195),
    ]);
    expect(rewards.map((r) => [r.count, r.item?.refName])).toEqual([
      [6, "Blacksmith's Whetstone"],
      [1, "Uncut Skill Gem (Level 12)"],
      [5, undefined],
    ]);
    expect(rewardPriceQuery(rewards[1])).toEqual({
      ns: "ITEM",
      name: "Uncut Skill Gem (Level 12)",
      variant: undefined,
    });
  });

  it("keeps the rows of rewards the item data does not know", async () => {
    const show = (rewards: PageReward[]) =>
      rewards.map(
        (r) => `${r.count}x ${r.item?.refName ?? `${r.name} (${r.cat})`}`,
      );
    // Windows OCR of a page whose unique row shows no count
    const page = readPageRewards([
      line("Runeshape Combinati0M", 252, 131, 224, 29),
      line("Unique Jewellery", 502, 188, 188, 26),
      line("3x Orb of Alchemy", 485, 251, 205, 26),
      line("3x Exalted Orb", 530, 314, 160, 21),
      line("IX Regal Orb", 554, 566, 136, 26),
    ]);
    expect(show(page)).toEqual([
      "1x Unique Jewellery (Uniques)",
      "3x Orb of Alchemy",
      "3x Exalted Orb",
      "1x Regal Orb",
    ]);
    expect(jokeKind(page[0])).toBe("unique");
    // other rewards of no item, known from the book: "Verisium Pile"
    const book = await loadTomeBook();
    const gems = readPageRewards(
      [
        line("Verisium Pile", 475, 144, 147),
        line("Support: Scouring Flame", 348, 207, 274),
        line("Skill: Grim Pillars", 430, 522, 192),
      ],
      undefined,
      book,
    );
    expect(show(gems)).toEqual([
      "1x Verisium Pile (Currency)",
      "1x Scouring Flame",
      "1x Grim Pillars",
    ]);
    expect(jokeKind(gems[0])).toBe("currency");
  });

  it("reads the gem after a row's label", () => {
    // Windows OCR of a page of gems; "Verisium Pile" is not an item
    const rewards = readPageRewards([
      line("Verisium Pile", 475, 144, 147),
      line("Support: Scouring Flame", 348, 207, 274),
      line("Skill: Verisium Manifestations", 285, 333, 337),
      line("Skill: Grim Pillars", 430, 522, 192),
    ]);
    expect(rewards.map((r) => [r.count, r.item?.refName])).toEqual([
      [1, "Scouring Flame"],
      [1, "Verisium Manifestations"],
      [1, "Grim Pillars"],
    ]);
    expect(rewardPriceQuery(rewards[2])).toEqual({
      ns: "GEM",
      name: "Grim Pillars",
      variant: undefined,
    });
  });

  it("reads a count of one the OCR took for a letter", () => {
    // Windows OCR of a page with "1x" rows; the cursor hid "Orb of Alchemy"
    const rewards = readPageRewards([
      line("IX Crackling Flux", 527, 268, 188),
      line("IX Blazing Flux", 552, 376, 163),
      line("lx Chilling Flux", 547, 484, 168),
      line("rt Df", 558, 542, 54),
      line("Ichemy", 635, 542, 79),
      line("2x Runic Alloy", 557, 605, 157),
      line("3x Artificer's Orb", 527, 668, 187),
    ]);
    expect(rewards.map((r) => [r.count, r.item?.refName])).toEqual([
      [1, "Crackling Flux"],
      [1, "Blazing Flux"],
      [1, "Chilling Flux"],
      [2, "Runic Alloy"],
      [3, "Artificer's Orb"],
    ]);

    // another page: "1x" read as "nx"
    const page = readPageRewards([
      line("6x Blacksmith's Whetstone", 394, 149, 304),
      line("nx Protective Alloy", 490, 212, 207),
      line("IX Chaos Orb", 553, 275, 144),
    ]);
    expect(page.map((r) => [r.count, r.item?.refName])).toEqual([
      [6, "Blacksmith's Whetstone"],
      [1, "Protective Alloy"],
      [1, "Chaos Orb"],
    ]);
  });

  it("prices a row under the cursor only for what it clearly shows", () => {
    // Windows OCR with the game's cursor (a disc four text heights wide)
    // over the page: the letters under it are lost or misread
    const show = (rewards: PageReward[]) =>
      rewards.map((r) =>
        r.unread
          ? "unread"
          : `${r.countHidden ? "?" : r.count}x ${r.item?.refName}`,
      );
    const chaos = line("IX Perfect Chaos Orb", 465, 218, 230);

    // over "1x Perfect": not an Exalted Orb
    const exalted = readPageRewards(
      [chaos, line("Exalted Orb", 568, 326, 127)],
      {
        x: 520,
        y: 328,
      },
    );
    expect(show(exalted)).toEqual(["1x Perfect Chaos Orb", "unread"]);

    // a little more to the left: enough of the name, but not the count
    const perfect = readPageRewards(
      [
        chaos,
        line("pr fe", 482, 326, 53),
        line("t Exalted Orb", 549, 326, 146),
      ],
      { x: 506, y: 340 },
    );
    expect(show(perfect)).toEqual([
      "1x Perfect Chaos Orb",
      "?x Perfect Exalted Orb",
    ]);

    // over the "6" of "6x Arcanist's Etcher": not one Etcher
    const etcher = readPageRewards(
      TOME.map((l) =>
        l.y === 238 ? line("x Arcanist's Etcher", 505, 238, 210) : l,
      ),
      { x: 462, y: 240 },
    );
    expect(show(etcher)).toEqual([
      "6x Blacksmith's Whetstone",
      "?x Arcanist's Etcher",
      "6x Armourer's Scrap",
      "4x Blacksmith's Whetstone",
      "4x Arcanist's Etcher",
      "4x Armourer's Scrap",
    ]);

    // over "wered by" of "Skill: Powered by Verisium": not the gem Verisium
    const gems = readPageRewards(
      [
        line("Verisium Pile", 475, 144, 147),
        line("Support: Scouring Flame", 348, 207, 274, 26),
        line("Support: Runeforged Blades", 313, 270, 309, 26),
        line("Skill: Verisium Manifestations", 285, 333, 337),
        line("Skill: Po", 322, 396, 88),
        line("Verisium", 523, 397, 99, 19),
        line("Skill: Remnants of Kalguur", 323, 459, 300, 26),
        line("Skill: Grim Pillars", 430, 522, 192),
        line("Skill: Bitter Dead", 436, 585, 188),
      ],
      { x: 472, y: 401 },
    );
    expect(show(gems)).toEqual([
      "1x Scouring Flame",
      "1x Runeforged Blades",
      "1x Verisium Manifestations",
      "unread",
      "1x Remnants of Kalguur",
      "1x Grim Pillars",
      "1x Bitter Dead",
    ]);
  });

  it("reads rows under the cursor again against the tome's lists", async () => {
    const book = await loadTomeBook();
    expect(book?.length).toBeGreaterThan(0);
    const show = (rewards: PageReward[]) =>
      rewards.map((r) =>
        r.unread
          ? "unread"
          : `${r.countHidden ? "?" : r.count}x ${r.item?.refName}`,
      );

    // the "6" of "6x Arcanist's Etcher" hidden: the page's list has only
    // six Etchers between six Whetstones and six Scraps
    const etcher = TOME.map((l) =>
      l.y === 238 ? line("x Arcanist's Etcher", 505, 238, 210) : l,
    );
    expect(show(readPageRewards(etcher, { x: 462, y: 240 }, book))[1]).toBe(
      "6x Arcanist's Etcher",
    );

    // "Ski[ll: Gr]im Pillars": the label's colon hidden too
    const gems = [
      line("Verisium Pile", 475, 144, 147),
      line("Support: Scouring Flame", 348, 207, 274, 26),
      line("Support: Runeforged Blades", 313, 270, 309, 26),
      line("Skill: Verisium Manifestations", 285, 333, 337),
      line("Skill: Powered by Verisium", 322, 396, 300, 26),
      line("Skill: Remnants of Kalguur", 323, 459, 300, 26),
      line("Ski", 430, 522, 30),
      line("Pillars", 556, 522, 66),
      line("Skill: Bitter Dead", 436, 585, 188),
    ];
    const cursor = { x: 508, y: 524 };
    expect(show(readPageRewards(gems, cursor))[5]).toBe("unread");
    // with the book, the "Verisium Pile" row comes first
    expect(show(readPageRewards(gems, cursor, book))[6]).toBe(
      "1x Grim Pillars",
    );

    // over "1x Perfect": both "Exalted Orb" and "Perfect Exalted Orb" come
    // after a Perfect Chaos Orb in some list, so it stays unread
    const exalted = readPageRewards(
      [
        line("IX Perfect Chaos Orb", 465, 218, 230),
        line("Exalted Orb", 568, 326, 127),
      ],
      { x: 520, y: 328 },
      book,
    );
    expect(show(exalted)).toEqual(["1x Perfect Chaos Orb", "unread"]);
  });
});

describe("Runeshape Tome rewards in Russian", () => {
  beforeEach(async () => {
    setupTests();
    await init("ru");
  });

  const show = (rewards: PageReward[]) =>
    rewards.map((r) =>
      r.unread
        ? "unread"
        : `${r.countHidden ? "?" : r.count}x ${r.item?.refName}${r.level != null ? ` L${r.level}` : ""}`,
    );

  // Windows OCR of a page of runes in the Russian game, rows end at x = 714
  const RUNES = [
    line("Большая руна шторма (1)", 437, 220, 277, 22),
    line("Большая руна пустыни (1)", 429, 283, 285, 22),
    line("Большая руна железа (1)", 445, 346, 269, 22),
    line("Большая руна ледника (1)", 430, 407, 283, 22),
    line("Руна шторма (1)", 539, 472, 175, 22),
    line("Руна пустыни (1)", 530, 535, 183, 22),
  ];

  it("reads the count after the name, also when the OCR misreads it", () => {
    const rewards = readPageRewards([
      line("Точильный камень (б)", 439, 175, 275, 24),
      line("Резец чародея (6)", 502, 238, 212, 25),
      line("Деталь доспеха (6 ]", 487, 301, 226, 23),
      line("Точильный камень (4)", 439, 364, 274, 24),
      line("Резец чародея (4)", 502, 427, 212, 25),
      line("Деталь доспеха О)", 487, 490, 226, 24),
    ]);
    expect(show(rewards)).toEqual([
      "6x Blacksmith's Whetstone",
      "6x Arcanist's Etcher",
      "6x Armourer's Scrap",
      "4x Blacksmith's Whetstone",
      "4x Arcanist's Etcher",
      // "О)" is surely a count, not surely of one
      "?x Armourer's Scrap",
    ]);
  });

  it("keeps the unique rows, which show no count", () => {
    const rewards = readPageRewards([
      line("Уникальный пояс", 514, 220, 200, 22),
      ...RUNES.slice(1, 3),
    ]);
    expect(rewards.map((r) => r.item?.refName ?? r.cat)).toEqual([
      "Uniques",
      "Greater Desert Rune",
      "Greater Iron Rune",
    ]);
    expect(jokeKind(rewards[0])).toBe("belt");
  });

  it("takes a row that lost its start only as its list allows", async () => {
    // "Большая" lost: "руна шторма (1)" is a cheaper rune's name
    const lost = [
      line("руна шторма (1)", 546, 220, 168, 22),
      ...RUNES.slice(1),
    ];
    expect(show(readPageRewards(lost))).toEqual([
      "1x Greater Desert Rune",
      "1x Greater Iron Rune",
      "1x Greater Glacial Rune",
      "1x Storm Rune",
      "1x Desert Rune",
    ]);
    const book = await loadTomeBook();
    expect(show(readPageRewards(lost, undefined, book))[0]).toBe(
      "1x Greater Storm Rune",
    );
  });

  it("reads rows under the cursor in Russian", async () => {
    const book = await loadTomeBook();
    // a colon read under the cursor is no label ("Skill: ")
    const colon = RUNES.map((l) =>
      l.y === 407 ? line("Бол ш: р а ледника (1)", 430, 407, 284, 22) : l,
    );
    expect(show(readPageRewards(colon, { x: 514, y: 420 }, book))[3]).toBe(
      "1x Greater Glacial Rune",
    );
    // "Бол" lost just past the disc: not the shorter "Малая руна шторма"
    const start = RUNES.map((l) =>
      l.y === 220 ? line("ьш я р а шторма (1)", 478, 220, 236, 22) : l,
    );
    expect(show(readPageRewards(start, { x: 515, y: 233 }, book))[0]).toBe(
      "1x Greater Storm Rune",
    );
    // the frame read after the next row ("(1) (") keeps that row
    const orbs = [
      line("Сове", 343, 219, 56, 18),
      line("е -на", 438, 224, 55, 13),
      line("сфера хаоса (1)", 515, 217, 179, 26),
      line("Совершенная сфера возвышения (1) (", 255, 325, 478, 26),
    ];
    expect(show(readPageRewards(orbs, { x: 455, y: 232 }, book))).toEqual([
      "1x Perfect Chaos Orb",
      "1x Perfect Exalted Orb",
    ]);
  });
});
