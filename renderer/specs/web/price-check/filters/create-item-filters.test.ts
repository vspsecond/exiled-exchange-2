import { ItemCategory, ItemRarity, ParsedItem } from "@/parser";
import {
  areaLevelByAscendancyPoints,
  ascendancyPointsByAreaLevel,
  createFilters,
} from "@/web/price-check/filters/create-item-filters";
import { describe, expect, it } from "vitest";
import { createTestCreateOptions, createTestItem } from "@specs/helper";

describe("unidentified item tests", () => {
  it("should not have unid filter if identified", () => {
    const item: ParsedItem = {
      ...createTestItem(),
      isUnidentified: false,
    };

    const res = createFilters(item, createTestCreateOptions());

    expect(res.unidentified).toBeUndefined();
  });

  it("should have unid filter if unidentified", () => {
    const item: ParsedItem = {
      ...createTestItem(),
      isUnidentified: true,
    };

    const res = createFilters(item, createTestCreateOptions());

    expect(res.unidentified).toBeTruthy();
    expect(res.unidentifiedTier).toBeUndefined();
  });

  it("should have unid tier filter if unidentified is tiered", () => {
    const item: ParsedItem = {
      ...createTestItem(),
      isUnidentified: true,
      unidentifiedTier: 4,
    };

    const res = createFilters(item, createTestCreateOptions());

    expect(res.unidentified).toBeUndefined();
    expect(res.unidentifiedTier).toBeTruthy();
    expect(res.unidentifiedTier!.value).toBe(4);
  });

  // Exile Lens: identified items are no comparison for an unidentified one
  it.each([ItemRarity.Magic, ItemRarity.Rare, ItemRarity.Unique])(
    "%s: the unidentified filter should be enabled by default",
    (rarity) => {
      const item: ParsedItem = {
        ...createTestItem(),
        isUnidentified: true,
        rarity,
      };

      const res = createFilters(item, createTestCreateOptions());

      expect(res.unidentified?.disabled).toBe(false);
    },
  );

  it.each([2, 3, 4, 5])(
    "T%i: the unidentified tier filter should be enabled by default",
    (tier) => {
      const item: ParsedItem = {
        ...createTestItem(),
        isUnidentified: true,
        unidentifiedTier: tier,
      };

      const res = createFilters(item, createTestCreateOptions());

      expect(res.unidentifiedTier!.value).toBe(tier);
      expect(res.unidentifiedTier!.disabled).toBe(false);
    },
  );

  it("should not limit a plain map to unidentified ones", () => {
    const item: ParsedItem = {
      ...createTestItem(),
      category: ItemCategory.Map,
      rarity: ItemRarity.Rare,
      isUnidentified: true,
    };

    const res = createFilters(item, createTestCreateOptions());

    expect(res.unidentified?.disabled).toBe(true);
  });
});

describe("Ascendancy Points calcs", () => {
  it.each([
    ["Inscribed Ultimatum", 1, 1],
    ["Inscribed Ultimatum", 23, 1],
    ["Inscribed Ultimatum", 34, 1],
    ["Inscribed Ultimatum", 42, 1],
    ["Inscribed Ultimatum", 48, 1],
    ["Inscribed Ultimatum", 55, 1],
    ["Inscribed Ultimatum", 70, 2],
    ["Inscribed Ultimatum", 78, 3],
    ["Inscribed Ultimatum", 80, 3],
    ["Inscribed Ultimatum", 100, 3],
    ["Djinn Barya", 1, 1],
    ["Djinn Barya", 23, 1],
    ["Djinn Barya", 34, 1],
    ["Djinn Barya", 42, 1],
    ["Djinn Barya", 48, 2],
    ["Djinn Barya", 55, 2],
    ["Djinn Barya", 70, 3],
    ["Djinn Barya", 78, 4],
    ["Djinn Barya", 80, 4],
    ["Djinn Barya", 100, 4],
  ])(
    "#. Should return correct points for %s area level %d",
    (refName, areaLevel, expected) => {
      const res = ascendancyPointsByAreaLevel(refName, areaLevel);

      expect(res).toBe(expected);
    },
  );

  it.each([
    ["Inscribed Ultimatum", 0, 1],
    ["Inscribed Ultimatum", 1, 1],
    ["Inscribed Ultimatum", 2, 60],
    ["Inscribed Ultimatum", 3, 75],
    ["Inscribed Ultimatum", 4, 75],
    ["Inscribed Ultimatum", 5, 75],
    ["Djinn Barya", 0, 1],
    ["Djinn Barya", 1, 1],
    ["Djinn Barya", 2, 45],
    ["Djinn Barya", 3, 60],
    ["Djinn Barya", 4, 75],
    ["Djinn Barya", 5, 75],
  ])(
    "#. Should return correct area level for %s points %d",
    (refName, points, expected) => {
      const res = areaLevelByAscendancyPoints(refName, points);

      expect(res).toBe(expected);
    },
  );
});
