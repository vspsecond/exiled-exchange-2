import { beforeAll, describe, expect, it } from "vitest";
import { ItemCategory } from "@/parser";
import {
  decisionCreate,
  decisionHasColor,
  isOutdated,
  nextDecision,
} from "@/web/map-check/common";
import { prepareMapStats } from "@/web/map-check/prepare-map-stats";
import { loadGame, parse, testData } from "@specs/datasets/helper";

describe("the map check", () => {
  beforeAll(() => loadGame("en"));

  it("remembers every modifier of a real waystone", () => {
    const stats = testData<{ language: string; text: string }>(
      "real-items.ndjson",
    )
      .filter(({ language }) => language === "en")
      .map(({ text }) => parse(text))
      .filter(({ category }) => category === ItemCategory.Map)
      .flatMap(prepareMapStats);
    expect(stats.length).toBeGreaterThan(20);

    // a decision is found again by this text
    const decision = decisionCreate("d", 1);
    for (const { matcher } of stats) {
      expect(isOutdated(1, { matcher, decision }), matcher).toBe(false);
    }
    expect(isOutdated(1, { matcher: "no such text", decision })).toBe(true);
  });

  it("shows the value a waystone has", () => {
    const waystone = parse(`Item Class: Waystones
Rarity: Rare
Profane Bearings
Waystone (Tier 15)
--------
Item Level: 79
--------
{ Prefix Modifier "Tough" (Tier: 1) }
25(20-25)% more Monster Life
{ Suffix Modifier "of Drought" (Tier: 1) }
Players gain 32(35-30)% reduced Flask Charges
{ Suffix Modifier "Flaming" (Tier: 1) }
Area has patches of Ignited Ground
`);
    expect(
      prepareMapStats(waystone).map(({ matcher, roll }) => [matcher, roll]),
    ).toEqual([
      ["#% more Monster Life", 25],
      ["Players gain #% reduced Flask Charges", 32],
      ["Area has patches of Ignited Ground", undefined],
    ]);
  });

  it("keeps a separate decision for each of the three profiles", () => {
    let decisions = decisionCreate("d", 1);
    decisions = decisionCreate("s", 3, decisions);
    expect(decisions).toBe("d-s");
    expect([1, 2, 3].map((n) => decisionHasColor(decisions, n))).toEqual([
      true,
      false,
      false,
    ]);
    expect(["-", "d", "w", "g", "s"].map(nextDecision).join("")).toBe("dwgsd");
  });
});
