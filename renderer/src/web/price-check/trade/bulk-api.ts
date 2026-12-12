import { ParsedItem } from "@/parser";
import { AppConfig } from "@/web/Config";
import { Ref, ComputedRef, shallowRef, shallowReactive, computed } from "vue";
import { ItemFilters } from "../filters/interfaces";
import { RateLimitWaitError } from "./RateLimitWaitError";
import { TradeSiteError } from "./TradeSiteError";
import { BulkSearch, execBulkSearch, PricingResult } from "./pathofexile-bulk";

export function useBulkApi() {
  type BulkSearchExtended = Record<
    "xchgExalted" | "xchgChaos" | "xchgStable",
    {
      listed: Ref<BulkSearch | null>;
      listedLazy: ComputedRef<PricingResult[]>;
    }
  >;

  let searchId = 0;
  let controller = new AbortController();
  const error = shallowRef<string | null>(null);
  const rateLimitWait = shallowRef<RateLimitWaitError | null>(null);
  const siteError = shallowRef<TradeSiteError | null>(null);
  const result = shallowRef<BulkSearchExtended | null>(null);

  async function search(item: ParsedItem, filters: ItemFilters) {
    searchId += 1;
    const _searchId = searchId;
    // a replaced search that is still waiting in the limiter sends nothing
    controller.abort();
    controller = new AbortController();
    const { signal } = controller;
    try {
      error.value = null;
      rateLimitWait.value = null;
      siteError.value = null;
      result.value = null;

      // override, because at league start many players set wrong price, and this breaks optimistic search
      let have;
      switch (item.info.refName) {
        case "Exalted Orb":
          have = ["divine", "chaos"];
          break;
        case "Chaos Orb":
          have = ["divine", "exalted"];
          break;
        case "Divine Orb":
          have = ["exalted", "chaos"];
          break;
        default:
          have = ["divine", "exalted", "chaos"];
          break;
      }

      const optimisticSearch = await execBulkSearch(item, filters, have, {
        accountName: AppConfig().accountName,
        signal,
      });
      if (_searchId === searchId) {
        result.value = {
          xchgStable: getResultsByHave(
            item,
            filters,
            optimisticSearch,
            "divine",
          ),
          xchgExalted: getResultsByHave(
            item,
            filters,
            optimisticSearch,
            "exalted",
          ),
          xchgChaos: getResultsByHave(item, filters, optimisticSearch, "chaos"),
        };
      }
    } catch (err) {
      if (_searchId === searchId) setError(err as Error);
    }
  }

  function setError(err: Error) {
    error.value = err.message;
    rateLimitWait.value = err instanceof RateLimitWaitError ? err : null;
    siteError.value = err instanceof TradeSiteError ? err : null;
  }

  function getResultsByHave(
    item: ParsedItem,
    filters: ItemFilters,
    preloaded: Array<BulkSearch | null>,
    have: "divine" | "exalted" | "chaos",
  ) {
    const _result = shallowRef(
      preloaded.some((res) => res?.haveTag === have)
        ? shallowReactive(preloaded.find((res) => res?.haveTag === have)!)
        : null,
    );
    const items = shallowRef<PricingResult[]>(_result.value?.listed ?? []);
    let requested: boolean = _result.value != null;
    const _searchId = searchId;

    const listedLazy = computed(() => {
      if (!requested) {
        (async function () {
          try {
            requested = true;
            _result.value = shallowReactive(
              (
                await execBulkSearch(item, filters, [have], {
                  accountName: AppConfig().accountName,
                })
              )[0]!,
            );
            items.value = _result.value.listed;
            const otherHave =
              have === "divine"
                ? result.value?.xchgExalted?.listed.value
                : result.value?.xchgStable?.listed.value;
            // fix best guess we did while making optimistic search; the other tab is not loaded when the first search did not include its currency
            if (otherHave) otherHave.total -= _result.value.total;
          } catch (err) {
            if (_searchId === searchId) setError(err as Error);
          }
        })();
      }

      return items.value;
    });

    return { listed: _result, listedLazy };
  }

  return { error, rateLimitWait, siteError, result, search };
}
