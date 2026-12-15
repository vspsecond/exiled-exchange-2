import { __testExports, NinjaSchema } from "@/web/background/Prices";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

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
