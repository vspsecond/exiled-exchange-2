import { ParsedItem } from "@/parser";
import { AppConfig } from "@/web/Config";
import { shallowRef, computed, shallowReactive } from "vue";
import { ItemFilters, StatFilter } from "../filters/interfaces";
import {
  SearchResult,
  PricingResult,
  createTradeRequest,
  requestTradeResultList,
  requestResults,
} from "@/web/price-check/trade/pathofexile-trade";
import { RateLimitWaitError } from "./RateLimitWaitError";
import { TradeSiteError } from "./TradeSiteError";

const API_FETCH_LIMIT = 100;
const MIN_NOT_GROUPED = 7;
const MIN_GROUPED = 10;
const PAGE_SIZE = 10;

export function useTradeApi() {
  let searchId = 0;
  let controller = new AbortController();
  const error = shallowRef<string | null>(null);
  const rateLimitWait = shallowRef<RateLimitWaitError | null>(null);
  const siteError = shallowRef<TradeSiteError | null>(null);
  const searchResult = shallowRef<SearchResult | null>(null);
  const fetchResults = shallowRef<PricingResult[]>([]);
  // listings requested so far; 0 while a search runs
  const loaded = shallowRef(0);
  // the first two pages arrive one after the other
  const firstPagesLoaded = shallowRef(false);
  const loadingMore = shallowRef(false);
  const loadMoreError = shallowRef<Error | null>(null);

  /** How many listings the next page has. */
  const nextPageSize = computed(() => {
    if (!loaded.value || !searchResult.value) return 0;
    const total = Math.min(searchResult.value.result.length, API_FETCH_LIMIT);
    return Math.max(0, Math.min(total - loaded.value, PAGE_SIZE));
  });

  const groupedResults = computed(() => {
    const out: Array<PricingResult & { listedTimes: number }> = [];
    for (const result of fetchResults.value) {
      if (result == null) break;
      if (out.length === 0) {
        out.push({ listedTimes: 1, ...result });
        continue;
      }
      const existingRes = out.find(
        (added, idx) =>
          (added.accountName === result.accountName &&
            added.priceCurrency === result.priceCurrency &&
            added.priceAmount === result.priceAmount) ||
          (added.accountName === result.accountName && out.length - idx <= 2), // last or prev
      );
      if (existingRes) {
        if (existingRes.stackSize) {
          existingRes.stackSize += result.stackSize!;
        } else {
          existingRes.listedTimes += 1;
        }
      } else {
        out.push({ listedTimes: 1, ...result });
      }
    }
    return out;
  });

  async function search(
    filters: ItemFilters,
    stats: StatFilter[],
    item: ParsedItem,
  ) {
    searchId += 1;
    const _searchId = searchId;
    // a replaced search that is still waiting in the limiter sends nothing
    controller.abort();
    controller = new AbortController();
    const { signal } = controller;
    let fetched = 0;
    try {
      error.value = null;
      rateLimitWait.value = null;
      siteError.value = null;
      searchResult.value = null;
      loaded.value = 0;
      firstPagesLoaded.value = false;
      loadingMore.value = false;
      loadMoreError.value = null;
      const _fetchResults: PricingResult[] = shallowReactive([]);
      fetchResults.value = _fetchResults;

      const request = createTradeRequest(filters, stats, item);
      const _searchResult = await requestTradeResultList(
        request,
        filters.trade.league,
        signal,
      );
      if (_searchId !== searchId) {
        return;
      }
      searchResult.value = _searchResult;

      // first two req are parallel, then sequential on demand
      {
        const r1 =
          _searchResult.result.length > 0
            ? requestResults(
                _searchResult.id,
                _searchResult.result.slice(0, 10),
                { accountName: AppConfig().accountName, signal },
              ).then((results) => {
                _fetchResults.push(...results);
              })
            : Promise.resolve();
        const r2 =
          _searchResult.result.length > 10
            ? requestResults(
                _searchResult.id,
                _searchResult.result.slice(10, 20),
                { accountName: AppConfig().accountName, signal },
              ).then(async (results) => {
                await r1.then(() => {
                  _fetchResults.push(...results);
                });
              })
            : Promise.resolve();
        const [first, second] = await Promise.allSettled([r1, r2]);
        if (_searchId !== searchId) return;
        if (first.status === "rejected") throw first.reason;
        fetched = second.status === "rejected" ? 10 : 20;
        if (second.status === "rejected") throw second.reason;
        firstPagesLoaded.value = true;
      }

      async function fetchMore(): Promise<void> {
        if (_searchId !== searchId) return;
        const totalGrouped = groupedResults.value.length;
        const totalNotGrouped = groupedResults.value.reduce(
          (len, res) => (res.listedTimes <= 2 ? len + 1 : len),
          0,
        );
        if (
          (totalNotGrouped < MIN_NOT_GROUPED || totalGrouped < MIN_GROUPED) &&
          fetched < _searchResult.result.length &&
          fetched < API_FETCH_LIMIT
        ) {
          await requestResults(
            _searchResult.id,
            _searchResult.result.slice(fetched, fetched + 10),
            { accountName: AppConfig().accountName, signal },
          ).then((results) => {
            _fetchResults.push(...results);
          });
          fetched += 10;
          await fetchMore();
        }
      }
      await fetchMore();
      if (_searchId === searchId) loaded.value = fetched;
    } catch (err) {
      if (_searchId === searchId && fetched) {
        // the listings already shown stay, "load more" goes on from there
        firstPagesLoaded.value = true;
        loaded.value = fetched;
        loadMoreError.value = err as Error;
      } else if (_searchId === searchId) {
        error.value = (err as Error).message;
        if (err instanceof RateLimitWaitError) rateLimitWait.value = err;
        if (err instanceof TradeSiteError) siteError.value = err;
      }
    }
  }

  /** Requests the next page only: one click, one request. */
  async function loadMore() {
    if (!nextPageSize.value || loadingMore.value) return;
    const _searchId = searchId;
    const from = loaded.value;
    const { id, result } = searchResult.value!;
    loadingMore.value = true;
    loadMoreError.value = null;
    try {
      const results = await requestResults(
        id,
        result.slice(from, from + nextPageSize.value),
        { accountName: AppConfig().accountName, signal: controller.signal },
      );
      if (_searchId !== searchId) return;
      fetchResults.value.push(...results);
      loaded.value = from + PAGE_SIZE;
    } catch (err) {
      // the listings already shown stay
      if (_searchId === searchId) loadMoreError.value = err as Error;
    } finally {
      if (_searchId === searchId) loadingMore.value = false;
    }
  }

  return {
    error,
    rateLimitWait,
    siteError,
    searchResult,
    groupedResults,
    firstPagesLoaded,
    nextPageSize,
    loadingMore,
    loadMoreError,
    loadMore,
    search,
  };
}
