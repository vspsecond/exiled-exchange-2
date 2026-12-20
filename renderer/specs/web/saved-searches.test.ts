import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { RATE_LIMIT_RULES } from "@/web/price-check/trade/common";
import {
  addSavedSearch,
  checkSavedSearch,
  findSavedSearch,
  MAX_SAVED_SEARCHES,
  removeSavedSearch,
} from "@/web/saved-searches/saved-searches";
import type { SavedSearchesWidget } from "@/web/saved-searches/widget";
import { loadGame, parse, presetsOf } from "@specs/datasets/helper";

const RING = `Item Class: Rings
Rarity: Rare
Doom Grip
Amethyst Ring
--------
Item Level: 80
--------
{ Implicit Modifier — Chaos, Resistance }
+10(7-13)% to Chaos Resistance (implicit)
--------
{ Prefix Modifier "Robust" (Tier: 5) — Life }
+60(55-69) to maximum Life
{ Suffix Modifier "of the Lynx" (Tier: 6) — Attribute }
+15(13-16) to Dexterity
`;

describe("saved searches", () => {
  let widget: SavedSearchesWidget;
  beforeAll(() => loadGame("en"));
  beforeEach(() => {
    for (const limiters of Object.values(RATE_LIMIT_RULES)) {
      for (const limiter of limiters) limiter.stack.length = 0;
    }
    AppConfig().widgets = AppConfig().widgets.filter(
      (w) => w.wmType !== "saved-searches",
    );
    widget = {
      wmType: "saved-searches",
      entries: [],
    } as unknown as SavedSearchesWidget;
    AppConfig().widgets.push(widget);
  });

  function search(minLife = 50) {
    const item = parse(RING);
    const { filters, stats } = presetsOf(item)[0];
    const life = stats.find((stat) => /maximum Life/.test(stat.text))!;
    life.disabled = false;
    life.roll!.min = minLife;
    return { item, stats, body: createTradeRequest(filters, stats, item) };
  }

  it("are found again, also after the app was restarted", () => {
    const { item, stats, body } = search();
    expect(findSavedSearch("Standard", body)).toBe(undefined);
    addSavedSearch("Standard", body, item, stats);

    widget.entries = JSON.parse(JSON.stringify(widget.entries));
    expect(findSavedSearch("Standard", search().body)?.name).toBe(
      "Amethyst Ring",
    );
    expect(widget.entries[0].details).toContain("≥50 total maximum Life");
    expect(findSavedSearch("Hardcore", body)).toBe(undefined);
    expect(findSavedSearch("Standard", search(51).body)).toBe(undefined);

    removeSavedSearch(widget.entries[0].id);
    expect(findSavedSearch("Standard", body)).toBe(undefined);
  });

  it("keep the newest ones, each with its own id", () => {
    for (let i = 0; i < MAX_SAVED_SEARCHES + 5; i++) {
      const { item, stats, body } = search(i + 1);
      addSavedSearch("Standard", body, item, stats);
    }
    expect(widget.entries).toHaveLength(MAX_SAVED_SEARCHES);
    expect(new Set(widget.entries.map((e) => e.id)).size).toBe(
      MAX_SAVED_SEARCHES,
    );
    expect(findSavedSearch("Standard", search(55).body)).toBeTruthy();
    expect(findSavedSearch("Standard", search(1).body)).toBe(undefined);
  });

  /** A listing as the trade site sends it */
  const listing = (amount: number, currency: string, seller: string) => ({
    id: `${seller}-${amount}`,
    item: {
      name: "Doom Grip",
      typeLine: "Amethyst Ring",
      baseType: "Amethyst Ring",
      rarity: "Rare",
      frameType: 2,
      ilvl: 80,
      identified: true,
      explicitMods: ["+60 to maximum Life"],
      properties: [],
    },
    listing: {
      indexed: "2026-12-20T00:00:00Z",
      price: { amount, currency, type: "~price" },
      account: {
        name: seller,
        lastCharacterName: "Exile",
        online: { league: "Standard" },
      },
    },
  });

  it("show a typical price with one search and one page of listings", async () => {
    const { item, stats, body } = search(77);
    addSavedSearch("Standard", body, item, stats);
    const ids = Array.from({ length: 30 }, (_, i) => `id${i}`);
    vi.mocked(Host.proxy)
      .mockReset()
      .mockImplementationOnce(
        async () =>
          new Response(JSON.stringify({ id: "q", result: ids, total: 30 })),
      )
      .mockImplementationOnce(
        async () =>
          new Response(
            JSON.stringify({
              result: [
                listing(1, "exalted", "bait#1"),
                listing(5, "divine", "a#1"),
                null,
                listing(6, "divine", "b#1"),
                listing(7, "divine", "c#1"),
              ],
            }),
          ),
      );

    const price = await checkSavedSearch(widget.entries[0], { exalted: 300 });
    expect(price).toMatchObject({ price: "6 divine", total: 30 });
    const urls = vi.mocked(Host.proxy).mock.calls.map(([url]) => url);
    expect(urls).toEqual([
      "www.pathofexile.com/api/trade2/search/Standard",
      `www.pathofexile.com/api/trade2/fetch/${ids.slice(0, 10).join(",")}?query=q`,
    ]);
  });

  it("say when nothing is listed", async () => {
    const { item, stats, body } = search(78);
    addSavedSearch("Standard", body, item, stats);
    vi.mocked(Host.proxy)
      .mockReset()
      .mockImplementation(
        async () =>
          new Response(JSON.stringify({ id: "q", result: [], total: 0 })),
      );
    const price = await checkSavedSearch(widget.entries[0], {});
    expect(price).toMatchObject({ price: null, total: 0 });
    expect(Host.proxy).toHaveBeenCalledTimes(1);
  });
});
