import {
  __testExports,
  findSamePricedItems,
  findSimilarItems,
  openCoE,
  openFilterBlade,
  openPoedb,
  openWiki,
} from "@/web/item-check/hotkeyable-actions";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ParsedItem } from "@/parser";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import type { ItemCheckWidget } from "@/web/item-check/widget";
import {
  knownBase,
  Language,
  loadGame,
  parse,
  plainItem,
  testData,
} from "@specs/datasets/helper";

describe("encodePoe2dbUri", () => {
  it("should encode all spaces", () => {
    const result = __testExports.encodePoe2dbUri("a b c");
    expect(result).toBe("a_b_c");
  });

  it("should remove all single quotes", () => {
    const result = __testExports.encodePoe2dbUri("a'b'c");
    expect(result).toBe("abc");
  });

  it("should do both", () => {
    const result = __testExports.encodePoe2dbUri("a'b c");
    expect(result).toBe("ab_c");
  });

  it("should leave all others unchanged", () => {
    const result = __testExports.encodePoe2dbUri("A/b-cö");
    expect(result).toBe("A/b-cö");
  });
});

describe("the pages opened for an item", () => {
  const open = vi.fn();
  beforeAll(() => {
    vi.stubGlobal("window", { open });
    return loadGame("en");
  });
  beforeEach(() => void open.mockReset());

  const item = (name: string, more: Partial<ParsedItem> = {}) => ({
    ...parse(plainItem(knownBase(name)!, "Rare")),
    ...more,
  });
  const opened = (action: (item: ParsedItem) => void, item: ParsedItem) => {
    action(item);
    return open.mock.calls.at(-1)![0] as string;
  };

  // each of these answers on poe2db (checked 2026-12-20)
  it.each([
    ["Amethyst Ring", {}, "Rings#ModifiersCalc"],
    ["Golden Mail", { armourAR: 1, armourEV: 1 }, "Body_Armours_str_dex#"],
    ["Cavalry Boots", { armourEV: 1 }, "Boots_dex#ModifiersCalc"],
    ["Hardwood Targe", { armourAR: 1, armourEV: 1 }, "Targes#ModifiersCalc"],
    ["Blazon Crest Shield", { armourAR: 1, armourES: 1 }, "Crest_Shields#"],
    ["Splintered Tower Shield", { armourAR: 1 }, "Tower_Shields#"],
    ["Breach Tablet", {}, "Breach_Tablet#ModifiersCalc"],
    ["Waystone (Tier 5)", { mapTier: 5 }, "Waystones_low_tier#"],
    ["Waystone (Tier 10)", { mapTier: 10 }, "Waystones_mid_tier#"],
    ["Waystone (Tier 15)", { mapTier: 15 }, "Waystones_top_tier#"],
    ["Time-Lost Ruby", {}, "Time-Lost_Ruby#ModifiersCalc"],
    ["Omen of Light", {}, "Omen_of_Light"],
    ["Uncut Skill Gem (Level 19)", {}, "Uncut_Skill_Gem_%28Level_19%29"],
    [
      "Zarokh's Reliquary Key: Blessed Bonds",
      {},
      "Zarokhs_Reliquary_Key%3a_Blessed_Bonds",
    ],
  ])("poe2db has the page of %s", (name, more, page) => {
    expect(opened(openPoedb, item(name, more))).toContain(
      `https://poe2db.tw/us/${page}`,
    );
  });

  it("are the same for a Russian item", async () => {
    await loadGame("ru");
    const ring = parse(plainItem(knownBase("Amethyst Ring")!));
    expect(opened(openPoedb, ring)).toBe(
      "https://poe2db.tw/ru/Rings#ModifiersCalc",
    );
    expect(opened(openWiki, ring)).toBe(
      "https://www.poe2wiki.net/wiki/Amethyst Ring",
    );
    await loadGame("en");
  });

  it("are one wiki page for all levels of an uncut gem", () => {
    expect(opened(openWiki, item("Uncut Skill Gem (Level 19)"))).toBe(
      "https://www.poe2wiki.net/wiki/Uncut Skill Gem",
    );
  });

  it("get the whole item text", () => {
    for (const { text } of testData<{ text: string }>(
      "../datasets/real-items.ndjson",
    ).slice(0, 20)) {
      const copied = { rawText: text } as ParsedItem;
      for (const [action, parameter] of [
        [openCoE, "eimport"],
        [openFilterBlade, "importItem"],
      ] as const) {
        const url = new URL(opened(action, copied));
        expect(url.searchParams.get(parameter)).toBe(text);
        expect(url.searchParams.get("game")?.toLowerCase()).toBe("poe2");
      }
    }
  });
});

describe.each<Language>(["en", "ru"])("stash searches, in %s", (language) => {
  beforeAll(() => loadGame(language));
  const search = (action: () => void) => {
    vi.mocked(Host.sendEvent).mockClear();
    action();
    return vi
      .mocked(Host.sendEvent)
      .mock.calls.map(([{ payload }]) => (payload as { text: string }).text);
  };

  it("look for the item by the name the game shows", () => {
    const ring = parse(plainItem(knownBase("Amethyst Ring")!));
    expect(search(() => findSimilarItems(ring))).toEqual([
      `"${{ en: "Amethyst Ring", ru: "Кольцо с аметистом" }[language]}"`,
    ]);
  });

  it("look for items with the same price note", () => {
    const ring = parse(plainItem(knownBase("Amethyst Ring")!));
    expect(search(() => findSamePricedItems(ring))).toEqual([]);
    ring.note = "~b/o 5 divine";
    const widget = { wmType: "item-check", samePricedType: "price" };
    AppConfig().widgets.push(widget as ItemCheckWidget);
    expect(search(() => findSamePricedItems(ring))).toEqual([
      '"~b/o 5 divine"',
    ]);
    widget.samePricedType = "both";
    expect(search(() => findSamePricedItems(ring))).toEqual([
      `"~b/o 5 divine"${JSON.stringify(ring.info.name)}`,
    ]);
  });
});
