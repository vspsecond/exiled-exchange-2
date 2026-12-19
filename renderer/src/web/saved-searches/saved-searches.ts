import isDeepEqual from "fast-deep-equal";
import { AppConfig } from "@/web/Config";
import type { ParsedItem } from "@/parser";
import type { StatFilter } from "../price-check/filters/interfaces";
import {
  requestResults,
  requestTradeResultList,
  type TradeRequest,
} from "../price-check/trade/pathofexile-trade";
import {
  summarizeListings,
  type DivineRates,
} from "../price-check/trade/listing-summary";
import type { SavedSearch, SavedSearchesWidget, SearchPrice } from "./widget";

export const MAX_SAVED_SEARCHES = 50;
const LISTINGS_CHECKED = 10;

function savedSearches(): SavedSearch[] {
  return AppConfig<SavedSearchesWidget>("saved-searches")?.entries ?? [];
}

export function findSavedSearch(
  league: string,
  body: TradeRequest,
): SavedSearch | undefined {
  // as config.json keeps it: without the undefined limits of a request
  const plain = JSON.parse(JSON.stringify(body));
  return savedSearches().find(
    (entry) =>
      entry.league === league &&
      isDeepEqual(JSON.parse(JSON.stringify(entry.body)), plain),
  );
}

function describeStat({ roll, option, ...stat }: StatFilter): string {
  const text = stat.text.replace(/\s+/g, " ").trim();
  if (!roll || option) return text;
  const min = typeof roll.min === "number" ? roll.min : undefined;
  const max = typeof roll.max === "number" ? roll.max : undefined;
  if (min === undefined && max === undefined) return text;
  const range =
    max === undefined
      ? `≥${min}`
      : min === undefined
        ? `≤${max}`
        : `${min}–${max}`;
  return text.split("#").length === 2
    ? text.replace(/\+?#/, range)
    : `${text} (${range})`;
}

/** Saves the search, newest first; a full list drops its oldest one. */
export function addSavedSearch(
  league: string,
  body: TradeRequest,
  item: ParsedItem,
  stats: StatFilter[],
) {
  const widget = AppConfig<SavedSearchesWidget>("saved-searches")!;
  const entry: SavedSearch = {
    id: Math.max(0, ...widget.entries.map((e) => e.id)) + 1,
    name: item.info.name,
    details: stats
      .filter((stat) => !stat.disabled)
      .map(describeStat)
      .join(", "),
    league,
    body: JSON.parse(JSON.stringify(body)),
  };
  widget.entries = [entry, ...widget.entries].slice(0, MAX_SAVED_SEARCHES);
}

export function removeSavedSearch(id: number) {
  const widget = AppConfig<SavedSearchesWidget>("saved-searches")!;
  widget.entries = widget.entries.filter((entry) => entry.id !== id);
}

/** One search and one page of listings, only when the player asks for it. */
export async function checkSavedSearch(
  entry: SavedSearch,
  rates: DivineRates,
): Promise<SearchPrice> {
  const list = await requestTradeResultList(entry.body, entry.league);
  const listings = list.result.length
    ? await requestResults(list.id, list.result.slice(0, LISTINGS_CHECKED), {
        accountName: AppConfig().accountName,
      })
    : [];
  const typical =
    summarizeListings(
      listings.map((listing) => ({ ...listing, listedTimes: 1 })),
      rates,
    )?.typical ?? listings.find((l) => !l.isMine && !l.gone);
  return {
    price: typical ? `${typical.priceAmount} ${typical.priceCurrency}` : null,
    total: list.total,
    time: Date.now(),
  };
}
