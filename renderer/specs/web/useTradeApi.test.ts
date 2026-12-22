import { beforeEach, describe, expect, it, vi } from "vitest";
import { ItemFilters } from "@/web/price-check/filters/interfaces";
import { ParsedItem } from "@/parser";
import { useTradeApi } from "@/web/price-check/trade/trade-api";
import {
  createTradeRequest,
  PricingResult,
  requestResults,
  requestTradeResultList,
} from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

vi.mock("@/web/price-check/trade/pathofexile-trade", () => {
  return {
    createTradeRequest: vi.fn(),
    requestTradeResultList: vi.fn(),
    requestResults: vi.fn(),
  };
});

describe("useTradeApi", () => {
  let composableResult: ReturnType<typeof useTradeApi>;

  beforeEach(async () => {
    setupTests();
    await init("en");
    composableResult = useTradeApi();
    vi.clearAllMocks();
  });

  it("initializes error and results as empty", () => {
    expect(composableResult.error.value).toBeNull();
    expect(composableResult.searchResult.value).toBeNull();
  });

  it("when trade request throws, error is set", async () => {
    vi.mocked(createTradeRequest).mockImplementation(() => {
      throw new Error("test");
    });

    expect(composableResult.error.value).toBeNull();
    await composableResult.search({} as ItemFilters, [], {} as ParsedItem);
    expect(composableResult.error.value).toBe("test");
    expect(createTradeRequest).toHaveBeenCalled();
  });

  it.each([
    [1, 1],
    [10, 1],
    [11, 2],
    [20, 2],
    [21, 3],
  ])(
    "%#. when result list has %i result(s), requestResults is called %i time(s)",
    async (resultCount, expectedCalls) => {
      vi.mocked(createTradeRequest).mockReturnValue(
        {} as ReturnType<typeof createTradeRequest>,
      );
      vi.mocked(requestTradeResultList).mockResolvedValue({
        id: "test",
        result: Array.from({ length: resultCount }, (_, i) => `test-${i}`),
        total: resultCount,
        inexact: false,
      });
      vi.mocked(requestResults).mockResolvedValue([
        {} as unknown as PricingResult,
      ]);

      expect(composableResult.error.value).toBeNull();
      await composableResult.search(
        { trade: { league: "test" } } as ItemFilters,
        [],
        {} as ParsedItem,
      );
      expect(composableResult.error.value).toBeNull();
      expect(requestResults).toHaveBeenCalledTimes(expectedCalls);
    },
  );

  it("keeps the listings when a later page fails", async () => {
    vi.mocked(createTradeRequest).mockReturnValue(
      {} as ReturnType<typeof createTradeRequest>,
    );
    vi.mocked(requestTradeResultList).mockResolvedValue({
      id: "test",
      result: Array.from({ length: 33 }, (_, i) => `test-${i}`),
      total: 33,
      inexact: false,
    });
    const page = async (_: string, ids: string[]) =>
      ids.map((id) => ({ id, accountName: id }) as PricingResult);
    const start = () =>
      composableResult.search(
        { trade: { league: "test" } } as ItemFilters,
        [],
        {} as ParsedItem,
      );
    const api = composableResult;

    vi.mocked(requestResults)
      .mockImplementationOnce(page)
      .mockRejectedValueOnce(new Error("second page"));
    await start();
    expect(api.error.value).toBeNull();
    expect(api.loadMoreError.value?.message).toBe("second page");
    expect(api.groupedResults.value).toHaveLength(10);

    // the button goes on where it stopped
    vi.mocked(requestResults).mockImplementation(page);
    await api.loadMore();
    expect(api.groupedResults.value.at(-1)?.id).toBe("test-19");

    // nothing to show: the whole window says what is wrong
    vi.mocked(requestResults).mockRejectedValueOnce(new Error("first page"));
    await start();
    expect(api.error.value).toBe("first page");
  });

  it("loads one more page per click and keeps the listings when it fails", async () => {
    vi.mocked(createTradeRequest).mockReturnValue(
      {} as ReturnType<typeof createTradeRequest>,
    );
    vi.mocked(requestTradeResultList).mockResolvedValue({
      id: "test",
      result: Array.from({ length: 33 }, (_, i) => `test-${i}`),
      total: 33,
      inexact: false,
    });
    vi.mocked(requestResults).mockImplementation(async (_, ids) =>
      ids.map((id) => ({ id, accountName: id }) as PricingResult),
    );
    const api = composableResult;

    await api.search(
      { trade: { league: "test" } } as ItemFilters,
      [],
      {} as ParsedItem,
    );
    expect(requestResults).toHaveBeenCalledTimes(2);
    expect(api.nextPageSize.value).toBe(10);

    vi.mocked(requestResults).mockRejectedValueOnce(new Error("limit"));
    await api.loadMore();
    expect(api.loadMoreError.value?.message).toBe("limit");
    expect(api.error.value).toBeNull();
    expect(api.groupedResults.value).toHaveLength(20);

    // a second click while the page loads sends nothing
    await Promise.all([api.loadMore(), api.loadMore()]);
    expect(requestResults).toHaveBeenCalledTimes(4);
    expect(api.groupedResults.value).toHaveLength(30);
    expect(api.nextPageSize.value).toBe(3);

    await api.loadMore();
    expect(api.groupedResults.value).toHaveLength(33);
    expect(api.nextPageSize.value).toBe(0);
  });
});
