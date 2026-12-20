import { beforeAll, describe, expect, it, vi } from "vitest";
import { CLIENT_STRINGS as _$, ITEM_BY_REF } from "@/assets/data";
import { Host } from "@/web/background/IPC";
import { NinjaSchema, usePoeninja } from "@/web/background/Prices";
import { getDetailsId } from "@/web/price-check/trends/getDetailsId";
import { Language, loadGame, parse, plainItem } from "./helper";
import prices from "./prices.json";

vi.mock("@/web/background/Leagues", async () => {
  const { ref } = await import("vue");
  const league = { id: "Standard", isPopular: true, realm: "pc-ggg" };
  return {
    useLeagues: () => ({ selected: ref(league), selectedId: ref(league.id) }),
  };
});

type Namespace = "ITEM" | "GEM" | "UNIQUE";
const map = prices.map as NinjaSchema["map"];
const names = prices.names as Record<string, string[][]>;

// the price file as the app downloads it; each item has its own price
const ALL = Object.entries(names).flatMap(([type, lines]) =>
  lines.map(([name, variant]) => ({ type, name, variant })),
);
const overview = JSON.stringify({
  core: {
    rates: { exalted: 300, chaos: 20 },
    primary: "divine",
    secondary: "chaos",
  },
  itemOverviews: Object.keys(names).map((type) => ({
    type,
    lines: ALL.flatMap((line, i) =>
      line.type !== type
        ? []
        : {
            name: line.name,
            variant: line.variant,
            primaryValue: i + 1,
            detailsId: line.name,
            sparkline: { totalChange: 0, data: [] },
          },
    ),
  })),
});

describe.each<Language>(["en", "ru"])(
  "every priced item, in %s",
  (language) => {
    beforeAll(async () => {
      await loadGame(language);
      vi.mocked(Host.proxy).mockImplementation(
        async (url) =>
          new Response(
            String(url).endsWith("namespaceMap.json")
              ? JSON.stringify({ schemaVersion: 1, map })
              : overview,
          ),
      );
      const { queuePricesFetch, divineRates } = usePoeninja();
      queuePricesFetch();
      await vi.waitFor(() => expect(divineRates.value.exalted).toBe(300));
    });

    it("gets its own price", () => {
      const { findPriceByQuery } = usePoeninja();
      const problems: string[] = [];
      for (const [i, { type, name, variant }] of ALL.entries()) {
        const ns = map.find((entry) => entry.type === type)?.ns as Namespace;
        const base = ITEM_BY_REF(ns, name)?.find(
          (item) => ns !== "UNIQUE" || item.unique!.base === variant,
        );
        if (!base) {
          problems.push(`${type}: no item ${name}, ${variant}`);
          continue;
        }
        const rarity = { Magic: _$.RARITY_MAGIC, Rare: _$.RARITY_RARE }[
          variant
        ];
        const query = getDetailsId(parse(plainItem(base, rarity)));
        if (!query || findPriceByQuery(query)?.primaryValue !== i + 1) {
          problems.push(
            `${type}: ${name}, ${variant} -> ${JSON.stringify(query)}`,
          );
        }
      }
      expect(ALL.length).toBeGreaterThan(1000);
      expect(problems).toEqual([]);
    });
  },
);
