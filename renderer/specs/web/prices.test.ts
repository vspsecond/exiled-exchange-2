import { __testExports, NinjaSchema } from "@/web/background/Prices";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { Host } from "@/web/background/IPC";

describe("useTradeApi", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
    vi.clearAllMocks();
  });

  it("parseXchg", () => {
    const blob =
      '{"core":{"rates":{"exalted":2312,"chaos":76.2},"primary":"divine","secondary":"chaos"},"itemOverviews":[{"type":"Currency","lines":[{"name":"Orb of Alchemy","detailsId":"orb-of-alchemy","id":"alch","primaryValue":0.00003575,"volumePrimaryValue":0.4008,"maxVolumeCurrency":"exalted",';
    const expected = {
      rates: {
        exalted: 2312,
        chaos: 76.2,
      },
      primary: "divine",
      secondary: "chaos",
    };
    const result = __testExports.parseXchg(blob);

    expect(result).toEqual(expected);
  });

  it("splitJsonBlob", () => {
    const blobSchema: NinjaSchema = {
      schemaVersion: 1,
      map: [
        {
          ns: "ITEM",
          cx: true,
          url: "my-url",
          type: "Currency",
        },
      ],
    };
    const blob =
      'chaos"},"itemOverviews":[{"type":"Currency","lines":[{"name":"Orb of Alchemy","detailsId":"orb-of-alchemy","id":"alch","primaryValue":0.00003575,"volumePrimaryValue":0.4008,"maxVolumeCurrency":"exalted","maxVolumeRate":12.05,"sparkline":{"totalChange":-40.89,"data":[-9.56,-69.14,-70.07,-20.05,-14.13,18.75,-40.89]}},{"name":"Exalted Orb","detailsId":"exalted-orb","id":"exalted","primaryValue":0.0004308,"volumePrimaryValue":449.7,"maxVolumeCurrency":"divine","maxVolumeRate":2321,"sparkline":{"totalChange":-20.32,"data":[-5.22,-15.82,-13.6,-15.2,-15.99,-21.78,-20.32]}}]}]';

    const result = __testExports.splitJsonBlob(blob, blobSchema);
    expect(result).toHaveLength(1);
  });

  it("toDenseLines", () => {
    // poe.ninja's own overview; in hardcore its primary currency is exalted
    const overview = {
      core: { primary: "exalted", rates: { divine: 0.02, chaos: 0.6 } },
      lines: [
        {
          id: "incurable-hide",
          primaryValue: 50,
          volumePrimaryValue: 1000,
          maxVolumeCurrency: "chaos",
          maxVolumeRate: 0.5,
          sparkline: { totalChange: 3, data: [null, 1, 3] },
        },
      ],
      items: [
        {
          id: "incurable-hide",
          name: "Incurable Hide",
          detailsId: "incurable-hide",
        },
      ],
    };

    const lines = __testExports.toDenseLines("Forgemarks", overview)!;
    // what findPriceByQuery searches for, and the end of the entry
    const start = lines.indexOf('{"name":"Incurable Hide","primaryValue":');
    const end = lines.indexOf("}}", start) + 2;
    const entry = JSON.parse(lines.slice(start, end));
    expect(entry.primaryValue).toBeCloseTo(1);
    expect(entry.volumePrimaryValue).toBeCloseTo(20);
    expect(entry.detailsId).toBe("incurable-hide");
    expect(lines.startsWith('{"type":"Forgemarks"')).toBe(true);
  });
});

describe("downloadPrices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const LEAGUE = "New League";
  const exchange = {
    core: { primary: "divine", rates: { exalted: 350, chaos: 24 } },
    lines: [{ id: "alch", primaryValue: 0.004 }],
    items: [
      { id: "alch", name: "Orb of Alchemy", detailsId: "orb-of-alchemy" },
    ],
  };
  const stash = {
    core: exchange.core,
    lines: [
      {
        id: 730,
        name: "Mageblood",
        baseType: "Utility Belt",
        detailsId: "mageblood-utility-belt",
        primaryValue: 465,
        sparkLine: { totalChange: 1, data: [0, 1] },
      },
      {
        id: 733,
        name: "Abyss Tablet",
        baseType: "Abyss Tablet",
        variant: "Normal",
        detailsId: "abyss-tablet-normal",
        primaryValue: 0.4,
      },
    ],
  };
  const map = [{ ns: "ITEM", cx: true, url: "currency", type: "Currency" }];
  const priced =
    '{"core":{"rates":{"exalted":300},"primary":"divine","secondary":"chaos"},"itemOverviews":[{"type":"Currency","lines":[{"name":"Orb of Alchemy","primaryValue":0.5,"sparkline":{"totalChange":0,"data":[]}}]}]}';
  const asked: string[] = [];

  const saved = (age: number) =>
    Response.json({
      savedAt: new Date(Date.now() - age).toISOString(),
      overviews: {
        Currency: {
          ...exchange,
          core: { primary: "divine", rates: { exalted: 222 } },
        },
        SoulCores: exchange,
        UniqueWeapons: stash,
      },
    });

  function answer(
    cache: () => Response,
    ninja = (_: string) => true,
    copy = () => new Response("", { status: 502 }),
  ) {
    asked.length = 0;
    vi.mocked(Host.proxy).mockImplementation(async (input) => {
      const url = String(input);
      asked.push(url);
      if (url.endsWith("namespaceMap.json")) {
        return Response.json({ schemaVersion: 1, map });
      }
      if (url.startsWith("api.exiledexchange2.dev/")) return cache();
      if (url.startsWith("raw.githubusercontent.com/")) return copy();
      if (!ninja(url)) return new Response("", { status: 502 });
      return Response.json(url.includes("/stash/") ? stash : exchange);
    });
  }
  const download = (signal = new AbortController().signal) =>
    __testExports.downloadPrices(LEAGUE, LEAGUE, signal);

  it.each([
    ["is blocked", () => new Response("", { status: 502 })],
    ["does not have the league", () => new Response("", { status: 404 })],
    [
      "has no prices yet",
      () =>
        new Response(
          '{"core":{"rates":{},"primary":"divine","secondary":"chaos"},"itemOverviews":[{"type":"Currency","lines":[]}]}',
        ),
    ],
  ])("asks poe.ninja when the cache %s", async (_, cache) => {
    answer(cache);
    const { rates, database } = await download();
    expect(rates).toEqual({ exalted: 350, chaos: 24 });
    expect(database).toHaveLength(24);
    const text = database.map(({ lines }) => lines).join();
    // what findPriceByQuery searches for
    expect(text).toContain('{"name":"Orb of Alchemy","primaryValue":0.004,');
    expect(text).toContain(
      '{"name":"Mageblood","variant":"Utility Belt","primaryValue":465,',
    );
    expect(text).toContain(
      '{"name":"Abyss Tablet","variant":"Normal","primaryValue":0.4,',
    );
    expect(asked.some((url) => url.includes("league=New%20League"))).toBe(true);
    expect(asked.some((url) => url.endsWith("type=SoulCores"))).toBe(true);
  });

  it("takes a category without any listing as empty, not as failed", async () => {
    answer(() => new Response("", { status: 404 }));
    const { lines } = stash;
    Object.assign(stash, { core: undefined, lines: [] });
    const { database } = await download();
    Object.assign(stash, { core: exchange.core, lines });
    expect(database).toHaveLength(15);
    expect(asked.some((url) => url.startsWith("raw."))).toBe(false);
  });

  it("takes from poe.ninja only what the cache lacks", async () => {
    answer(() => new Response(priced));
    const { rates, database } = await download();
    expect(rates).toEqual({ exalted: 300 });
    expect(database).toHaveLength(24);
    expect(asked.some((url) => url.endsWith("type=Currency"))).toBe(false);
  });

  it("never takes an answer from the browser's cache unasked", async () => {
    answer(() => new Response("", { status: 404 }));
    await download();
    for (const [, init] of vi.mocked(Host.proxy).mock.calls) {
      expect(init?.cache).toBe("no-cache");
    }
  });

  it("keeps the other prices when categories fail, and gives up soon", async () => {
    answer(
      () => new Response("", { status: 502 }),
      (url) => !url.includes("/stash/"),
    );
    const { database } = await download();
    expect(database).toHaveLength(15);
    expect(asked.filter((url) => url.includes("/stash/"))).toHaveLength(2);
  });

  it.each([
    ["does not answer", () => false],
    ["answers only in part", (url: string) => !url.includes("/stash/")],
  ])("takes our copy when poe.ninja %s", async (_, ninja) => {
    answer(
      () => new Response("", { status: 502 }),
      ninja,
      () => saved(60_000),
    );
    const { rates, database } = await download();
    expect(rates).toEqual({ exalted: 222 });
    expect(database.map(({ url }) => url)).toContain("soul-cores");
    expect(asked.at(-1)).toBe(
      "raw.githubusercontent.com/vspsecond/exile-lens/prices/poe2/New%20League.json",
    );
  });

  it("does not take a copy of days ago", async () => {
    answer(
      () => new Response("", { status: 502 }),
      () => false,
      () => saved(25 * 60 * 60_000),
    );
    await expect(download()).rejects.toThrow("too old");
  });

  it("leaves poe.ninja and our copy alone while the cache answers", async () => {
    answer(() => new Response(priced));
    await download();
    expect(asked.some((url) => url.startsWith("raw."))).toBe(false);
  });

  it("fails when neither answers", async () => {
    answer(
      () => new Response("", { status: 502 }),
      () => false,
    );
    await expect(download()).rejects.toThrow("HTTP 502");
    expect(asked.filter((url) => url.startsWith("poe.ninja"))).toHaveLength(1);
  });

  it("converts rates of a league whose primary currency is not divine", async () => {
    answer(() => new Response("", { status: 404 }));
    const { core } = exchange;
    exchange.core = {
      primary: "exalted",
      rates: { divine: 0.02, chaos: 0.5 },
    } as never;
    const { rates } = await download();
    exchange.core = core;
    expect(rates).toEqual({ exalted: 50, chaos: 25 });
  });
});
