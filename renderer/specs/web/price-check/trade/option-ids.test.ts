import { describe, expect, it, vi } from "vitest";
import * as data from "@/assets/data";
import { __testExports } from "@/web/price-check/trade/pathofexile-trade";
import type { StatFilter } from "@/web/price-check/filters/interfaces";

vi.mock("@/assets/data", async (importOriginal) => {
  const actual = (await importOriginal()) as object;
  return { ...actual, TRADE_STAT_BY_STAT_ID: vi.fn() };
});

const allocates = {
  tradeId: ["fractured.stat_2954116742"],
  option: { value: 8483 },
  disabled: false,
} as unknown as StatFilter;

describe("option ids the trade site does not have", () => {
  it("searches a missing fractured option as explicit", () => {
    vi.mocked(data.TRADE_STAT_BY_STAT_ID).mockImplementation(
      (id) => id === "explicit.stat_2954116742|8483",
    );
    const query = __testExports.tradeIdToQuery(
      "fractured.stat_2954116742",
      allocates,
    );
    expect(query.id).toBe("explicit.stat_2954116742|8483");
  });

  it("keeps the fractured option when the trade site has it", () => {
    vi.mocked(data.TRADE_STAT_BY_STAT_ID).mockReturnValue(true);
    const query = __testExports.tradeIdToQuery(
      "fractured.stat_2954116742",
      allocates,
    );
    expect(query.id).toBe("fractured.stat_2954116742|8483");
  });

  it("changes nothing before the trade site's list is loaded", () => {
    vi.mocked(data.TRADE_STAT_BY_STAT_ID).mockReturnValue(false);
    const query = __testExports.tradeIdToQuery(
      "fractured.stat_2954116742",
      allocates,
    );
    expect(query.id).toBe("fractured.stat_2954116742|8483");
  });
});
