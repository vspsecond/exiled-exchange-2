import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItemCategory } from "@/parser";
import type { PriceCheckWidget } from "@/web/overlay/widgets";
import type { ItemFilters } from "@/web/price-check/filters/interfaces";
import {
  adjustRateLimits,
  apiToSatisfySearch,
  preventQueueCreation,
} from "@/web/price-check/trade/common";
import { RateLimiter } from "@/web/price-check/trade/RateLimiter";
import { createTestItem, createTestStatFilter } from "@specs/helper";
import { defaultConfigMock } from "@specs/vitest.setup";

function rateLimitHeaders(
  rules: Record<string, [limit: string, state: string]>,
  extra: Record<string, string> = {},
) {
  const headers = new Headers({
    ...extra,
    "x-rate-limit-rules": Object.keys(rules).join(","),
  });
  for (const [rule, [limit, state]] of Object.entries(rules)) {
    headers.set(`x-rate-limit-${rule}`, limit);
    headers.set(`x-rate-limit-${rule}-state`, state);
  }
  return headers;
}

function describeLimits(limiters: Set<RateLimiter>) {
  return [...limiters].map((l) => ({
    max: l.max,
    window: l.window,
    stack: l.stack.length,
  }));
}

async function borrowed(max: number, window: number, count: number) {
  const limiter = new RateLimiter(max, window);
  for (let i = 0; i < count; i++) await limiter.wait();
  return limiter;
}

describe("adjustRateLimits", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    defaultConfigMock({
      widgets: [
        { wmType: "price-check", apiLatencySeconds: 2 } as PriceCheckWidget,
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps the limiters when the response has no rate limit headers", async () => {
    const limiter = await borrowed(1, 5, 1);
    const limiters = new Set([limiter]);

    adjustRateLimits(limiters, new Headers({ "content-type": "text/html" }));

    expect([...limiters]).toEqual([limiter]);
    expect(limiter.stack.length).toBe(1);
  });

  it("replaces the default limiter with the server's rules", async () => {
    const initial = new RateLimiter(1, 5);
    const limiters = new Set([initial]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({ Ip: ["7:15:60,15:90:120", "1:15:0,1:90:0"] }),
    );

    expect(describeLimits(limiters)).toEqual([
      { max: 7, window: 17, stack: 1 },
      { max: 15, window: 92, stack: 1 },
    ]);
    await expect(initial.wait()).rejects.toThrow(
      "RateLimiter is no longer active",
    );
  });

  it("merges the limits of every rule into one set", () => {
    const limiters = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({
        Account: ["3:5:60", "1:5:0"],
        Ip: ["7:15:60", "0:15:0"],
      }),
    );

    expect(describeLimits(limiters)).toEqual([
      { max: 3, window: 7, stack: 1 },
      { max: 7, window: 17, stack: 0 },
    ]);
  });

  it("counts no hits for a limit without a state entry", () => {
    const limitHeaders = {
      "x-rate-limit-rules": "Ip",
      "x-rate-limit-ip": "3:5:60,5:15:60",
    };
    const shortState = new Set([new RateLimiter(1, 5)]);
    const noState = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(
      shortState,
      new Headers({ ...limitHeaders, "x-rate-limit-ip-state": "1:5:0" }),
    );
    adjustRateLimits(noState, new Headers(limitHeaders));

    expect(describeLimits(shortState)).toEqual([
      { max: 3, window: 7, stack: 1 },
      { max: 5, window: 17, stack: 0 },
    ]);
    expect(describeLimits(noState)).toEqual([
      { max: 3, window: 7, stack: 0 },
      { max: 5, window: 17, stack: 0 },
    ]);
  });

  it("borrows slots when the server counts more requests", async () => {
    const limiter = await borrowed(7, 17, 1);
    const limiters = new Set([limiter]);

    adjustRateLimits(limiters, rateLimitHeaders({ Ip: ["7:15:60", "4:15:0"] }));

    expect([...limiters]).toEqual([limiter]);
    expect(limiter.stack.length).toBe(4);
  });

  it("never releases slots when the server counts fewer requests", async () => {
    const limiter = await borrowed(7, 17, 1);
    const limiters = new Set([limiter]);

    adjustRateLimits(limiters, rateLimitHeaders({ Ip: ["7:15:60", "0:15:0"] }));

    expect(limiter.stack.length).toBe(1);
  });

  it("fills an existing limiter when the server has used every slot", async () => {
    const limiter = await borrowed(7, 17, 1);
    const limiters = new Set([limiter]);

    adjustRateLimits(limiters, rateLimitHeaders({ Ip: ["7:15:60", "7:15:0"] }));

    expect(limiter.stack.length).toBe(7);
  });

  it("caps a new limiter from a 429 at max and queues the extra request", async () => {
    const limiters = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({ Ip: ["7:15:60", "8:15:60"] }),
    );

    const [limiter] = limiters;
    expect(limiter.stack.length).toBe(7);
    expect(limiter.queue.value).toBe(1);
    const search = [{ count: 1, limiters }];
    expect(() => preventQueueCreation(search)).toThrow(
      "Retry after 60 seconds",
    );

    // the queued request takes the first slot after the restriction
    await vi.advanceTimersByTimeAsync(60_000);
    expect(limiter.stack.length).toBe(1);
    expect(limiter.queue.value).toBe(0);
    expect(() => preventQueueCreation(search)).not.toThrow();
  });

  it("holds an existing limiter for the restriction in its state header", async () => {
    const limiter = await borrowed(7, 17, 7);
    const limiters = new Set([limiter]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({ Ip: ["7:15:60", "8:15:60"] }),
    );

    expect([...limiters]).toEqual([limiter]);
    expect(() => preventQueueCreation([{ count: 1, limiters }])).toThrow(
      "Retry after 60 seconds",
    );
  });

  it("keeps refusing searches for the whole 60 s restriction", async () => {
    const limiters = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({ Ip: ["7:15:60", "8:15:60"] }, { "retry-after": "60" }),
    );

    await vi.advanceTimersByTimeAsync(30_000);
    expect(() => preventQueueCreation([{ count: 1, limiters }])).toThrow(
      "Retry after 30 seconds",
    );
  });

  it("holds every request for the Retry-After of a 429 without rate limit headers", async () => {
    const limiters = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(limiters, new Headers({ "retry-after": "60" }));

    let sent = false;
    const fetch = RateLimiter.waitMulti(limiters).then(() => (sent = true));
    await vi.advanceTimersByTimeAsync(59_999);
    expect(sent).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await fetch;
    expect(sent).toBe(true);
  });

  it("ignores a rule whose limit header is missing, and logs it once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const limiters = new Set([new RateLimiter(1, 5)]);
    const headers = new Headers({ "x-rate-limit-rules": "Ip" });

    adjustRateLimits(limiters, headers);
    adjustRateLimits(limiters, headers);

    const invalid = [...limiters].filter(
      (l) => !(l.max > 0 && Number.isFinite(l.window)),
    );
    expect(invalid).toEqual([]);
    // with no usable rule, the limiter in use stays
    expect(describeLimits(limiters)).toEqual([{ max: 1, window: 5, stack: 0 }]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("skips a malformed limit and applies the other rules", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const limiters = new Set([new RateLimiter(1, 5)]);

    adjustRateLimits(
      limiters,
      rateLimitHeaders({
        Account: ["3:5:60", "1:5:0"],
        Ip: ["7:abc:60", "0:15:0"],
      }),
    );

    expect(describeLimits(limiters)).toEqual([{ max: 3, window: 7, stack: 1 }]);
  });
});

describe("preventQueueCreation", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refuses a search that would wait 1.5 s or more", async () => {
    const limiters = new Set([await borrowed(1, 5, 1)]);
    const search = [{ count: 1, limiters }];

    expect(() => preventQueueCreation(search)).toThrow("Retry after 5 seconds");

    await vi.advanceTimersByTimeAsync(3600);
    expect(() => preventQueueCreation(search)).not.toThrow();
  });

  it("allows a batch that would queue even on an empty limiter", () => {
    const limiters = new Set([new RateLimiter(1, 5)]);
    expect(() => preventQueueCreation([{ count: 3, limiters }])).not.toThrow();
  });
});

describe("apiToSatisfySearch", () => {
  const noFilters = {} as ItemFilters;

  it("uses item search when a stat filter is enabled", () => {
    const item = {
      ...createTestItem(),
      info: { ...createTestItem().info, tradeTag: "chaos" },
    };
    expect(apiToSatisfySearch(item, [createTestStatFilter()], noFilters)).toBe(
      "trade",
    );
  });

  it("uses bulk exchange for a card stack only while its stack size is enabled", () => {
    const card = { ...createTestItem(), category: ItemCategory.DivinationCard };
    const stackSize = (disabled: boolean) =>
      ({ stackSize: { value: 5, disabled } }) as ItemFilters;

    expect(apiToSatisfySearch(card, [], stackSize(false))).toBe("bulk");
    expect(apiToSatisfySearch(card, [], stackSize(true))).toBe("trade");
  });

  it("uses bulk exchange for an item with a trade tag and no stats", () => {
    const item = createTestItem();
    const tagged = { ...item, info: { ...item.info, tradeTag: "chaos" } };

    expect(apiToSatisfySearch(tagged, [], noFilters)).toBe("bulk");
    expect(apiToSatisfySearch(item, [], noFilters)).toBe("trade");
  });
});
