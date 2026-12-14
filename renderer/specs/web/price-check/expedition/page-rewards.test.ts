import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import {
  readPageRewards,
  rewardPriceQuery,
  TextLine,
} from "@/web/price-check/expedition/page-rewards";
import { setupTests } from "@specs/vitest.setup";

const line = (text: string, x: number, y: number, width: number): TextLine => ({
  text,
  x,
  y,
  width,
  height: 20,
});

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
});
