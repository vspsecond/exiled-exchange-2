import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Host } from "@/web/background/IPC";
import { useBulkApi } from "@/web/price-check/trade/bulk-api";
import { medianUnitPrice } from "@/web/price-check/trade/bulk-unit-price";
import {
  execBulkSearch,
  type PricingResult,
} from "@/web/price-check/trade/pathofexile-bulk";
import { RATE_LIMIT_RULES } from "@/web/price-check/trade/common";
import {
  knownBase,
  loadGame,
  parse,
  plainItem,
  presetsOf,
} from "@specs/datasets/helper";

/** An offer: `pay` of a currency for `get` of the item */
type Offer = [currency: string, pay: number, get: number, seller?: string];

const answer = (offers: Offer[], total = offers.length) => ({
  id: "query",
  total,
  result: Object.fromEntries(
    offers.map(([currency, pay, get, seller = "seller#1"], i) => [
      `offer${i}`,
      {
        id: `offer${i}`,
        listing: {
          indexed: "2026-12-20T00:00:00Z",
          offers: [
            {
              exchange: { currency, amount: pay },
              item: { amount: get, stock: 40 },
            },
          ],
          account: {
            name: seller,
            lastCharacterName: "Exile",
            online: i % 2 ? { status: "afk" } : {},
          },
        },
      },
    ]),
  ),
});

const answers = (...bodies: object[]) => {
  vi.mocked(Host.proxy).mockReset();
  for (const body of bodies) {
    vi.mocked(Host.proxy).mockImplementationOnce(
      async () => new Response(JSON.stringify(body)),
    );
  }
};
const sent = () =>
  vi
    .mocked(Host.proxy)
    .mock.calls.map(([, init]) => JSON.parse(init!.body as string));

/** As if enough time went by for the next request */
function waitForLimits() {
  for (const limiter of RATE_LIMIT_RULES.EXCHANGE) limiter.stack.length = 0;
}

let league = 0;
function check(name: string, stack?: number) {
  const item = parse(plainItem(knownBase(name)!));
  const { filters } = presetsOf(item)[0];
  // answers are kept for a while: another league is another search
  filters.trade.league = `League ${league++}`;
  filters.trade.listingType = "online";
  if (stack) filters.stackSize = { value: stack, disabled: false };
  return { item, filters };
}

describe("currency exchange search", () => {
  beforeAll(() => loadGame("en"));
  beforeEach(waitForLimits);

  it("lists the offers of each currency, the cheapest unit first", async () => {
    answers(
      answer([
        ["divine", 1, 10],
        ["exalted", 30, 2],
        ["divine", 5, 100, "me#1"],
        ["exalted", 12, 1],
      ]),
    );
    const { item, filters } = check("Perfect Jeweller's Orb", 5);
    const [divine, exalted, chaos] = await execBulkSearch(
      item,
      filters,
      ["divine", "exalted", "chaos"],
      { accountName: "me#1" },
    );

    expect(sent()).toEqual([
      {
        engine: "new",
        query: {
          have: ["divine", "exalted", "chaos"],
          want: ["perfect-jewellers-orb"],
          status: { option: "online" },
          minimum: 5,
        },
        sort: { have: "asc" },
      },
    ]);
    expect(
      divine!.listed.map((row) => [
        row.exchangeAmount,
        row.itemAmount,
        row.isMine,
        row.accountStatus,
      ]),
    ).toEqual([
      [5, 100, true, "online"],
      [1, 10, false, "online"],
    ]);
    expect(exalted!.listed.map((row) => row.exchangeAmount)).toEqual([12, 30]);
    expect([divine!.total, exalted!.total]).toEqual([2, 2]);
    expect(chaos!.listed).toEqual([]);
  });

  it.each([
    ["Exalted Orb", ["divine", "chaos"]],
    ["Chaos Orb", ["divine", "exalted"]],
    ["Divine Orb", ["exalted", "chaos"]],
    ["Orb of Alchemy", ["divine", "exalted", "chaos"]],
  ])("never offers %s for itself", async (name, have) => {
    answers(answer([]));
    const { item, filters } = check(name);
    const { search, error } = useBulkApi();
    await search(item, filters);
    expect(error.value).toBe(null);
    expect(sent()[0].query.have).toEqual(have);
  });

  it("asks for exalted offers only when their tab is opened", async () => {
    const rows = (currency: string, count: number): Offer[] =>
      Array.from({ length: count }, (_, i) => [currency, i + 1, 1]);
    answers(
      answer([...rows("divine", 90), ...rows("exalted", 3)], 400),
      answer(rows("exalted", 20), 150),
    );
    const { item, filters } = check("Orb of Alchemy");
    const { search, result, error } = useBulkApi();
    await search(item, filters);
    expect(Host.proxy).toHaveBeenCalledTimes(1);

    const { xchgExalted, xchgStable } = result.value!;
    expect(xchgStable.listedLazy.value).toHaveLength(8);
    expect(Host.proxy).toHaveBeenCalledTimes(1);

    waitForLimits();
    expect(xchgExalted.listedLazy.value).toEqual([]);
    await vi.waitFor(() =>
      expect(xchgExalted.listedLazy.value).toHaveLength(8),
    );
    expect(Host.proxy).toHaveBeenCalledTimes(2);
    expect(sent()[1].query.have).toEqual(["exalted"]);
    expect(xchgExalted.listed.value!.total).toBe(150);
    expect(error.value).toBe(null);
  });

  it("shows why a search failed", async () => {
    answers({ error: { code: 1, message: "Invalid query" } });
    const { item, filters } = check("Orb of Alchemy");
    const { search, result, error } = useBulkApi();
    await search(item, filters);
    expect(error.value).toBe("Invalid query");
    expect(result.value).toBe(null);
  });
});

describe("the price of one unit", () => {
  const rows = (...prices: Array<[pay: number, get: number]>) =>
    prices.map(
      ([exchangeAmount, itemAmount]) =>
        ({ exchangeAmount, itemAmount }) as PricingResult,
    );

  it("is the middle one, so a bait price does not move it", () => {
    expect(medianUnitPrice(rows([1, 1000], [10, 5], [2, 1], [3, 1]))).toEqual({
      price: 2,
      count: 4,
    });
    expect(medianUnitPrice([...rows([1, 3]), undefined])).toEqual({
      price: 0.3333,
      count: 1,
    });
  });

  it("is unknown without usable offers", () => {
    expect(medianUnitPrice(rows([0, 1], [1, 0]))).toBe(null);
  });
});
