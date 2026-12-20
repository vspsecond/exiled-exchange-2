import { shallowRef, watch, readonly, computed } from "vue";
import { createGlobalState } from "@vueuse/core";
import { Host } from "@/web/background/IPC";
import { useLeagues } from "./Leagues";
import { AppConfig } from "../Config";
import { PriceCheckWidget } from "../overlay/widgets";
import {
  DropEntry,
  ITEM_BY_REF,
  ITEM_DROP as BUNDLED_ITEM_DROP,
} from "@/assets/data";
import type { DivineRates } from "@/web/price-check/trade/listing-summary";

export type NinjaSchema = NinjaSchemaV1;
type NinjaSchemaV1 = {
  schemaVersion: 1;
  map: Array<{
    ns: "ITEM" | "GEM" | "UNIQUE";
    cx: boolean;
    url: string;
    type: string;
  }>;
};

interface NinjaDenseExchangeInfo {
  name: string;
  variant?: string;
  primaryValue: number;
  detailsId: string;
  id: string;
  volumePrimaryValue: number;
  maxVolumeCurrency: string;
  maxVolumeRate: number;
  sparkline: {
    totalChange: number;
    data: Array<number | null>;
  };
}

interface NinjaDenseStashInfo {
  name: string;
  variant?: string;
  primaryValue: number;
  detailsId: string;
  sparkline: {
    totalChange: number;
    data: Array<number | null>;
  };
}

interface NinjaXchgRates {
  rates: Record<string, number>;
  primary: string;
  secondary: string;
}

type PriceDatabase = Array<{
  // My namespace for searching
  ns: string;
  // If db is from the currency exchange (cx)
  cx: boolean;
  // base url on ninja
  url: string;
  // json blob data
  lines: string;
}>;
const RETRY_INTERVAL_MS = 4 * 60 * 1000;
const FAIL_PAUSE_MS = 30 * 1000;
const UPDATE_INTERVAL_MS = 31 * 60 * 1000;
const INTEREST_SPAN_MS = 20 * 60 * 1000;

interface DbQuery {
  ns: string;
  name: string;
  variant?: string;
}

export interface CurrencyValue {
  min: number;
  max: number;
  currency: "chaos" | "exalted" | "div";
}

export interface CoreCurrency {
  id: "exalted" | "chaos" | "div";
  abbrev: string;
  ref: string;
  text: string;
  icon: string;
}

function getAvailableCoreCurrencies(): CoreCurrency[] {
  return [
    {
      id: "exalted",
      abbrev: "ex",
      ref: "Exalted Orb",
      text: "Exalted Orb",
      icon: "/images/exa.png",
    },
    {
      id: "chaos",
      abbrev: "c",
      ref: "Chaos Orb",
      text: "Chaos Orb",
      icon: "/images/chaos.png",
    },
  ];
}
export const DivCurrency: CoreCurrency = {
  id: "div",
  abbrev: "div",
  ref: "Divine Orb",
  text: "Divine Orb",
  icon: "/images/div.png",
};

export const usePoeninja = createGlobalState(() => {
  const leagues = useLeagues();

  // TODO: move out of here
  const ITEM_DROP = shallowRef<DropEntry[]>([]);

  const availableCoreCurrencies = shallowRef<CoreCurrency[]>([]);
  const selectedCoreCurrencyId = computed<"exalted" | "chaos">({
    get() {
      return availableCoreCurrencies.value.length
        ? AppConfig<PriceCheckWidget>("price-check")!.coreCurrency
        : "exalted";
    },
    set(id) {
      AppConfig<PriceCheckWidget>("price-check")!.coreCurrency = id;
    },
  });

  const selectedCoreCurrency = computed(() => {
    const { coreCurrency } = AppConfig<PriceCheckWidget>("price-check")!;
    if (!availableCoreCurrencies.value || !coreCurrency) return undefined;
    const listed = availableCoreCurrencies.value.find(
      (currency) => currency.id === coreCurrency,
    );
    return listed;
  });

  /**
   * core/div
   */
  const xchgRate = shallowRef<number | undefined>(undefined);
  /**
   * Current core currency
   */
  const xchgRateCurrency = shallowRef<"chaos" | "exalted" | undefined>(
    undefined,
  );
  /**
   * How many of each currency one divine buys
   */
  const ratesOfDivine = shallowRef<DivineRates>({});

  const isLoading = shallowRef(false);
  let PRICES_DB: PriceDatabase = [];
  let lastUpdateTime = 0;
  let downloadController: AbortController | undefined;
  let lastInterestTime = 0;
  let lastFailTime = 0;

  // the currency that `xchgRate` counts: the rate can fall back to exalted
  const rateCurrency = computed(
    () =>
      availableCoreCurrencies.value.find(
        (currency) => currency.id === xchgRateCurrency.value,
      ) ?? selectedCoreCurrency.value,
  );

  let priceCache = new Map<string, CurrencyValue>();

  async function load(force: boolean = false) {
    const league = leagues.selected.value;
    if (!league || !league.isPopular || league.realm !== "pc-ggg") return;
    if (
      !force &&
      (Date.now() - lastUpdateTime < UPDATE_INTERVAL_MS ||
        Date.now() - lastInterestTime > INTEREST_SPAN_MS)
    )
      return;
    if (downloadController) downloadController.abort();
    const controller = new AbortController();
    downloadController = controller;
    try {
      isLoading.value = true;

      // TODO(remove-ee2-api): api.exiledexchange2.dev is only a cache that merges
      // poe.ninja's PoE2 per-category overviews (24 requests) into one file.
      // When poe.ninja offers a combined PoE2 endpoint like PoE1's
      // `poe.ninja/poe1/api/economy/current/dense/overviews?league=...`
      // (checked 2026-12-12: `poe2/.../dense/overviews` returned 404), fetch from
      // poe.ninja directly and drop this host from main/src/proxy.ts.
      // Exile Lens: the drop list ships with the app (data/item-drop.json,
      // loaded at startup); the copy on api.exiledexchange2.dev is the same file
      ITEM_DROP.value = BUNDLED_ITEM_DROP;

      availableCoreCurrencies.value = getAvailableCoreCurrencies().map(
        (currency) => ({
          ...currency,
          text: ITEM_BY_REF("ITEM", currency.ref)![0].name,
        }),
      );
      const haveCurrency = availableCoreCurrencies.value.some(
        (currency) => currency.id === selectedCoreCurrencyId.value,
      );
      if (!haveCurrency) {
        selectedCoreCurrencyId.value = "exalted";
      }

      const ninjaSchema: NinjaSchema = JSON.parse(
        await Host.proxy(
          "api.exiledexchange2.dev/proxy/data/namespaceMap.json",
          {
            signal: controller.signal,
          },
        ).then(readText),
      );
      const response = await Host.proxy(
        `api.exiledexchange2.dev/proxy/${selectedLeagueToUrl(true)}/overviewData.json`,
        {
          signal: controller.signal,
        },
      );
      const jsonBlob = await readText(response);

      const ninjaXchg = parseXchg(jsonBlob);

      const database = splitJsonBlob(jsonBlob, ninjaSchema).concat(
        await fetchMissingExchanges(league.id, ninjaSchema, controller.signal),
      );
      if (!database.length) throw new Error("the price data is empty");
      PRICES_DB = database;

      // TODO: update to search for requested currency instead of divine
      const divineRates = ninjaXchg.rates;
      const preferred = selectedCoreCurrency.value;
      ratesOfDivine.value = {
        exalted: divineRates?.exalted,
        chaos: divineRates?.chaos,
      };

      if (divineRates && Object.values(divineRates).some((v) => v >= 10)) {
        if (
          preferred &&
          preferred.id !== "div" &&
          divineRates[preferred.id] >= 5
        ) {
          xchgRate.value = divineRates[preferred.id];
          xchgRateCurrency.value = preferred.id;
        } else {
          xchgRate.value = divineRates.exalted;
          xchgRateCurrency.value = "exalted";
        }
      }

      // Clear cache
      priceCache = new Map<string, CurrencyValue>();

      lastUpdateTime = Date.now();
    } catch (e) {
      // replaced by a newer download (another league or currency)
      if (downloadController !== controller) return;
      lastFailTime = Date.now();
      console.warn(e);
    } finally {
      if (downloadController === controller) isLoading.value = false;
    }
  }

  function queuePricesFetch() {
    lastInterestTime = Date.now();
    // a price check must not restart a running download or repeat a failed one
    if (isLoading.value || Date.now() - lastFailTime < FAIL_PAUSE_MS) return;
    load();
  }

  function selectedLeagueToUrl(proxy: boolean): string {
    const league = leagues.selectedId.value!;
    switch (league) {
      case "Standard":
        return "standard";
      case "Hardcore":
        return "hardcore";
    }
    if (proxy) {
      return league;
    }

    const ninjaLeague = league.toLowerCase().replaceAll(" ", "");
    if (ninjaLeague.startsWith("hc")) {
      return ninjaLeague.slice(2) + "hc";
    }
    return ninjaLeague;
  }

  function findPriceByQuery(query: DbQuery) {
    // NOTE: order of keys is important
    const searchString = JSON.stringify({
      name: query.name,
      variant: query.variant,
      primaryValue: 0,
    }).replace(":0}", ":");
    const endSearchString = "}}";

    for (const { ns, cx, url, lines } of PRICES_DB) {
      if (ns !== query.ns) continue;

      const startPos = lines.indexOf(searchString);
      if (startPos === -1) continue;
      const endPos = lines.indexOf(endSearchString, startPos);

      let info: NinjaDenseExchangeInfo | NinjaDenseStashInfo;
      try {
        info = JSON.parse(
          lines.slice(startPos, endPos + endSearchString.length),
        );
      } catch (e) {
        // one broken entry must not break the whole price check
        console.warn(e);
        return null;
      }

      return {
        ...info,
        cx,
        url: `https://poe.ninja/poe2/economy/${selectedLeagueToUrl(false)}/${url}/${info.detailsId}`,
      };
    }
    return null;
  }

  /**
   * Converts item value from divines to current core currency
   * @param value item value in divines
   * @returns Value in core currency or div
   */
  function autoCurrency(
    value: number | [number, number],
    coreOnly: boolean = false,
  ): CurrencyValue {
    // no rate: the value is only known in divines
    if (!xchgRate.value) {
      const [min, max] = Array.isArray(value) ? value : [value, value];
      return { min, max, currency: "div" };
    }
    if (Array.isArray(value)) {
      const coreValue = value.map(divineToCore);
      if (coreValue[0] > (xchgRate.value || 9999) && !coreOnly) {
        return {
          min: value[0],
          max: value[1],
          currency: "div",
        };
      }
      if (rateCurrency.value?.id) {
        return {
          min: coreValue[0],
          max: coreValue[1],
          currency: rateCurrency.value.id,
        };
      }
      // this should never run, assuming we have loaded a currency
      return { min: value[0], max: value[1], currency: "div" };
    }
    const coreValue = divineToCore(value);
    if (coreValue > (xchgRate.value || 9999) * 0.94 && !coreOnly) {
      if (coreValue < (xchgRate.value || 9999) * 1.06) {
        return { min: 1, max: 1, currency: "div" };
      } else {
        return {
          min: value,
          max: value,
          currency: "div",
        };
      }
    }
    if (rateCurrency.value?.id) {
      return {
        min: coreValue,
        max: coreValue,
        currency: rateCurrency.value.id,
      };
    }
    // this should never run, assuming we have loaded a currency
    return { min: value, max: value, currency: "div" };
  }

  function divineToCore(count: number) {
    return count * (xchgRate.value || 9999);
  }

  function cachedCurrencyByQuery(query: DbQuery, count: number) {
    // variant should always be undefined for currencies
    const key = `${query.ns}:${query.name}:${query.variant ?? ""}:${count}`;
    if (priceCache.has(key)) {
      return priceCache.get(key)!;
    }

    const price = findPriceByQuery(query);
    if (!price) {
      return;
    }
    const currency = autoCurrency(price.primaryValue * count);
    priceCache.set(key, currency);
    return currency;
  }

  function toDivine(value: CurrencyValue): CurrencyValue {
    if (value.currency === "div") return value;
    if (xchgRate.value) {
      if (xchgRateCurrency.value !== value.currency) {
        throw new Error(
          `Cannot convert ${value.currency} to div, current core currency is ${xchgRateCurrency.value}`,
        );
      }

      return {
        min: value.min / xchgRate.value,
        max: value.max / xchgRate.value,
        currency: "div",
      };
    }
    return value;
  }

  function addPrice(
    addend1: CurrencyValue,
    addend2: CurrencyValue,
  ): CurrencyValue {
    const addend1Div = toDivine(addend1);
    const addend2Div = toDivine(addend2);

    return autoCurrency([
      addend1Div.min + addend2Div.min,
      addend1Div.max + addend2Div.max,
    ]);
  }

  function subtractPrice(
    minuend: CurrencyValue,
    subtrahend: CurrencyValue,
  ): CurrencyValue {
    const minuendDiv = toDivine(minuend);
    const subtrahendDiv = toDivine(subtrahend);

    return autoCurrency([
      minuendDiv.min - subtrahendDiv.max,
      minuendDiv.max - subtrahendDiv.min,
    ]);
  }

  function comparePrice(
    left: CurrencyValue,
    op: ">" | ">=" | "==" | "===" | "<=" | "<",
    right: CurrencyValue,
  ): boolean {
    const leftDiv = toDivine(left);
    const rightDiv = toDivine(right);

    switch (op) {
      case ">":
        return leftDiv.min > rightDiv.max;
      case ">=":
        return leftDiv.min >= rightDiv.max;
      case "==":
        return leftDiv.min === rightDiv.max && leftDiv.max === rightDiv.min;
      case "===":
        return (
          left.currency === right.currency &&
          leftDiv.min === rightDiv.max &&
          leftDiv.max === rightDiv.min
        );
      case "<=":
        return leftDiv.max <= rightDiv.min;
      case "<":
        return leftDiv.max < rightDiv.min;
    }
  }

  setInterval(() => {
    load();
  }, RETRY_INTERVAL_MS);

  watch(leagues.selectedId, () => {
    xchgRate.value = undefined;
    ratesOfDivine.value = {};
    resetPrices();
  });

  watch(selectedCoreCurrencyId, (curr, prev) => {
    if (curr === prev) return;
    xchgRateCurrency.value = curr ?? "exalted";
    xchgRate.value = undefined;
    resetPrices();
  });

  function resetPrices() {
    PRICES_DB = [];
    priceCache.clear();
    // if this download fails, the next price check tries again
    lastUpdateTime = 0;
    load(true);
  }

  return {
    xchgRate: readonly(xchgRate),
    xchgRateCurrency: readonly(rateCurrency),
    divineRates: readonly(ratesOfDivine),
    findPriceByQuery,
    autoCurrency,
    queuePricesFetch,
    cachedCurrencyByQuery,
    initialLoading: () => isLoading.value && !PRICES_DB.length,
    availableCoreCurrencies: readonly(availableCoreCurrencies),
    ITEM_DROP,
    // math
    addPrice,
    subtractPrice,
    comparePrice,
  };
});

async function readText(response: Response): Promise<string> {
  if (!response.ok) throw new Error(`prices: HTTP ${response.status}`);
  return await response.text();
}

function parseXchg(jsonBlob: string): NinjaXchgRates {
  const RATES = '{"rates":';
  const END_RATES = '"}';
  const startPos = jsonBlob.indexOf(RATES);
  const endPos = jsonBlob.indexOf(END_RATES, startPos) + END_RATES.length;
  return JSON.parse(jsonBlob.slice(startPos, endPos));
}

// poe.ninja pages renamed after the namespace map (from
// api.exiledexchange2.dev) was written: the "open on poe.ninja" links
const NINJA_PAGE_RENAMES: Record<string, string> = {
  "distilled-emotions": "liquid-emotions",
};

function splitJsonBlob(jsonBlob: string, schema: NinjaSchema): PriceDatabase {
  const NINJA_OVERVIEW = '{"type":"';
  if (schema.schemaVersion !== 1) {
    console.warn("Unsupported ninja schema version", schema.schemaVersion);
    return [];
  }
  const NAMESPACE_MAP: Array<{
    ns: string;
    cx: boolean;
    url: string;
    type: string;
  }> = schema.map;

  const database: PriceDatabase = [];
  let startPos = jsonBlob.indexOf(NINJA_OVERVIEW);
  if (startPos === -1) return [];

  while (true) {
    const endPos = jsonBlob.indexOf(NINJA_OVERVIEW, startPos + 1);

    const type = jsonBlob.slice(
      startPos + NINJA_OVERVIEW.length,
      jsonBlob.indexOf('"', startPos + NINJA_OVERVIEW.length),
    );
    const lines = jsonBlob.slice(
      startPos,
      endPos === -1 ? jsonBlob.length : endPos,
    );

    const isSupported = NAMESPACE_MAP.find((entry) => entry.type === type);
    if (isSupported) {
      database.push({
        ns: isSupported.ns,
        cx: isSupported.cx,
        url: NINJA_PAGE_RENAMES[isSupported.url] ?? isSupported.url,
        lines,
      });
    }

    if (endPos === -1) break;
    startPos = endPos;
  }
  return database;
}

// Exile Lens: poe.ninja exchange categories that the namespace map of
// api.exiledexchange2.dev does not list yet (a new league's currency), read
// from poe.ninja itself until the cache has them. `type` is the category in
// poe.ninja's API, `url` its page on poe.ninja (see poe.ninja's sitemap).
const EXTRA_NINJA_EXCHANGES: NinjaSchemaV1["map"] = [
  {
    ns: "ITEM",
    cx: true,
    url: "forgemarks-and-bloodmarks",
    type: "Forgemarks",
  },
];

interface NinjaExchangeOverview {
  core: { primary: string; rates: Record<string, number> };
  lines: Array<{
    id: string;
    primaryValue: number;
    volumePrimaryValue?: number;
    maxVolumeCurrency?: string;
    maxVolumeRate?: number;
    sparkline?: NinjaDenseExchangeInfo["sparkline"];
  }>;
  items: Array<{ id: string; name: string; detailsId: string }>;
}

async function fetchMissingExchanges(
  league: string,
  schema: NinjaSchema,
  signal: AbortSignal,
): Promise<PriceDatabase> {
  const database: PriceDatabase = [];
  for (const extra of EXTRA_NINJA_EXCHANGES) {
    if (schema.map.some((entry) => entry.type === extra.type)) continue;
    try {
      const response = await Host.proxy(
        `poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${extra.type}`,
        { signal },
      );
      const lines = toDenseLines(extra.type, await response.json());
      if (lines) {
        database.push({ ns: extra.ns, cx: extra.cx, url: extra.url, lines });
      }
    } catch (e) {
      if (signal.aborted) throw e;
      console.warn(e);
    }
  }
  return database;
}

// The overview in the cache's form, which findPriceByQuery searches as text:
// `name` and `primaryValue` first, `sparkline` last, values in divines (the
// cache's primary currency; poe.ninja's is exalted in some leagues)
function toDenseLines(
  type: string,
  overview: NinjaExchangeOverview,
): string | undefined {
  const { primary, rates } = overview.core;
  const toDivines = primary === "divine" ? 1 : rates.divine;
  if (!toDivines) return undefined;

  const items = new Map(overview.items.map((item) => [item.id, item]));
  const lines: NinjaDenseExchangeInfo[] = [];
  for (const line of overview.lines) {
    const item = items.get(line.id);
    if (!item) continue;
    lines.push({
      name: item.name,
      primaryValue: line.primaryValue * toDivines,
      detailsId: item.detailsId,
      id: line.id,
      volumePrimaryValue: (line.volumePrimaryValue ?? 0) * toDivines,
      maxVolumeCurrency: line.maxVolumeCurrency ?? "",
      maxVolumeRate: line.maxVolumeRate ?? 0,
      sparkline: line.sparkline ?? { totalChange: 0, data: [] },
    });
  }
  return JSON.stringify({ type, lines });
}

export function displayRounding(
  value: number,
  fraction: boolean = false,
  truncateLargeNumbers: boolean = false,
): string {
  if (fraction && Math.abs(value) < 1) {
    if (value === 0) return "0";
    const r = `1\u200A/\u200A${displayRounding(1 / value)}`;
    return r === "1\u200A/\u200A1" ? "1" : r;
  }
  if (Math.abs(value) < 10) {
    // Exile Lens: 0.04 stays 0.04 and does not become 0
    const rounded =
      Math.abs(value) < 0.05 ? value.toPrecision(1) : value.toFixed(1);
    return Number(rounded).toString().replace(".", "\u200A.\u200A");
  }
  if (truncateLargeNumbers && Math.abs(value) > 2250) {
    if (Math.abs(value) < 1_050_000) {
      // keep 1 decimal 12324 -> 12.3k
      return (
        Number((value / 1000).toFixed(1))
          .toString()
          .replace(".", "\u200A.\u200A") + "k"
      );
    }
    if (Math.abs(value) < 1_050_000_000) {
      return (
        Number((value / 1_000_000).toFixed(1))
          .toString()
          .replace(".", "\u200A.\u200A") + "m"
      );
    }
    if (Math.abs(value) < 1_050_000_000_000) {
      return (
        Number((value / 1_000_000_000).toFixed(1))
          .toString()
          .replace(".", "\u200A.\u200A") + "b"
      );
    }
    return (
      Number((value / 1_000_000_000_000).toFixed(1))
        .toString()
        .replace(".", "\u200A.\u200A") + "t"
    );
  }
  return Math.round(value).toString();
}

// Disable since this is export for tests
// eslint-disable-next-line @typescript-eslint/naming-convention
export const __testExports = {
  parseXchg,
  splitJsonBlob,
  toDenseLines,
};
