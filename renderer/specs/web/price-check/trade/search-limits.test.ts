import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import { ParsedItem, parseClipboard } from "@/parser";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import {
  createExactStatFilters,
  initUiModFilters,
} from "@/web/price-check/filters/create-stat-filters";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { parseMaxPrice } from "@/web/price-check/trade/max-price";
import { createTestCreateOptions } from "@specs/helper";
import { RareMapFakeAllProps } from "@specs/Parser/items";
import { setupTests } from "@specs/vitest.setup";

const WITH_REQUIREMENT = `Item Class: Body Armours
Rarity: Rare
Doom Shell
Full Plate
--------
Item Level: 80
--------
{ Suffix Modifier "of Weight" (Tier: 1) }
+50(40-60) Strength Requirement
`;

function parse(text: string): ParsedItem {
  return parseClipboard(text)._unsafeUnwrap();
}

describe("the limits a search sends", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it("sends the minimum and the maximum of every waystone property", () => {
    const item = parse(RareMapFakeAllProps.rawText);
    const opts = createTestCreateOptions();
    const stats = createExactStatFilters(item, item.statsByType, opts).filter(
      (stat) => stat.tradeId[0]?.startsWith("item.map_"),
    );
    // the old and the new name of a property share one trade filter
    const properties = new Set(stats.map((stat) => stat.tradeId[0]));
    expect(properties.size).toBe(5);
    stats.forEach((stat) => {
      stat.disabled = false;
      stat.roll!.min = 3;
      stat.roll!.max = 7;
    });

    const { query } = createTradeRequest(
      createFilters(item, opts),
      stats,
      item,
    );
    const sent = Object.entries(query.filters.map_filters!.filters).filter(
      ([key]) => key !== "map_tier",
    );
    expect(sent).toHaveLength(properties.size);
    sent.forEach(([, range]) => expect(range).toEqual({ min: 3, max: 7 }));
  });

  it("searches an attribute requirement as a maximum", () => {
    const item = parse(WITH_REQUIREMENT);
    const stat = initUiModFilters(item, createTestCreateOptions()).find(
      (s) => s.statRef === "# Strength Requirement",
    );
    expect(stat?.roll).toMatchObject({ min: undefined, max: 55 });
  });

  it("sends the highest price beside the currency, and nothing without one", () => {
    const item = parse(WITH_REQUIREMENT);
    const opts = createTestCreateOptions();
    const filters = createFilters(item, opts);
    expect(
      createTradeRequest(filters, [], item).query.filters.trade_filters?.filters
        .price,
    ).toBeUndefined();

    filters.trade.currency = "divine";
    filters.trade.maxPrice = parseMaxPrice("2,5");
    expect(
      createTradeRequest(filters, [], item).query.filters.trade_filters?.filters
        .price,
    ).toEqual({ option: "divine", max: 2.5 });
    expect(["1,000", "1 000", "12,500", "1,5"].map(parseMaxPrice)).toEqual([
      1000, 1000, 12500, 1.5,
    ]);
    expect(["", "0", "-3", "abc"].map(parseMaxPrice)).toEqual(
      Array(4).fill(null),
    );
  });
});
