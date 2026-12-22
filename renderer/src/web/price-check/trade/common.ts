import { shallowReactive } from "vue";
import type { ItemFilters, StatFilter } from "../filters/interfaces";
import { AppConfig, poeWebApi } from "@/web/Config";
import type { PriceCheckWidget } from "@/web/overlay/interfaces";
import { RateLimiter } from "./RateLimiter";
import { RateLimitWaitError } from "./RateLimitWaitError";
import { ParsedItem, ItemCategory } from "@/parser";
export { poeWebApi as getTradeEndpoint } from "@/web/Config";

/**
 * The trade website, for links. PoE 2 1.0 moved it from
 * www.pathofexile.com/trade2 to pathofexile2.com/trade (the language sites to
 * pathofexile2.com/<lang>/trade, Korea to poe2.kakaogames.com); the API stays
 * on getTradeEndpoint(). Taiwan kept the old address.
 */
export function getTradeSite(): string {
  const host = poeWebApi() ?? "www.pathofexile.com";
  if (host === "pathofexile.tw") return `https://${host}/trade2`;
  if (host === "poe.kakaogames.com") return "https://poe2.kakaogames.com/trade";
  const lang = host.split(".")[0];
  return lang === "www"
    ? "https://pathofexile2.com/trade"
    : `https://pathofexile2.com/${lang}/trade`;
}

/** A trade site search id ("H4sI..."): the query as gzip JSON in base64url */
async function tradeSearchId(query: unknown): Promise<string> {
  const gzip = new Blob([JSON.stringify(query)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(gzip).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Link to a search (or a bulk exchange) on the trade website, by its id or
 * built from the request
 */
export async function tradeSearchLink(
  league: string,
  search: string | { query: unknown },
  kind: "search" | "exchange" = "search",
): Promise<string> {
  const site = getTradeSite();
  const base = `${site}/${kind}/poe2/${league}`;
  if (typeof search === "string") return `${base}/${search}`;
  // the old site takes the request in ?q= (an exchange as { exchange: query });
  // pathofexile2.com ignores ?q= and reads the query from the id
  if (site.endsWith("/trade2")) {
    const q = kind === "exchange" ? { exchange: search.query } : search;
    return `${base}?q=${JSON.stringify(q)}`;
  }
  return `${base}/${await tradeSearchId(search.query)}`;
}

export interface Account {
  name: string;
  lastCharacterName: string;
  online?: {
    status?: "afk";
  };
}

export function apiToSatisfySearch(
  item: ParsedItem,
  stats: StatFilter[],
  filters: ItemFilters,
): "trade" | "bulk" {
  if (stats.some((s) => !s.disabled)) {
    return "trade";
  }

  if (filters.stackSize) {
    if (
      item.category === ItemCategory.DivinationCard ||
      item.category === ItemCategory.Map
    ) {
      return filters.stackSize.disabled ? "trade" : "bulk";
    }
  }

  return tradeTag(item) != null ? "bulk" : "trade";
}

export function tradeTag(item: ParsedItem): string | undefined {
  return item.info.tradeTag;
}

export const RATE_LIMIT_RULES = {
  SEARCH: shallowReactive(new Set([new RateLimiter(1, 5)])),
  EXCHANGE: shallowReactive(new Set([new RateLimiter(1, 5)])),
  FETCH: shallowReactive(new Set([new RateLimiter(1, 5)])),
  // WHISPER: shallowReactive(new Set([new RateLimiter(1, 5)])),
  // HISTORY: shallowReactive(new Set([new RateLimiter(1, 5)])),
};

const loggedBadLimits = new Set<string>();

export function adjustRateLimits(
  clientLimits: Set<RateLimiter>,
  headers: Headers,
): void {
  if (headers.has("x-rate-limit-rules")) {
    const rules = headers.get("x-rate-limit-rules")!.split(",");

    _adjustRateLimits(
      clientLimits,
      rules.map((rule) => headers.get(`x-rate-limit-${rule}`)!).join(","),
      rules.map((rule) => headers.get(`x-rate-limit-${rule}-state`)!).join(","),
    );
  }

  // a 429 tells how long the whole policy is refused
  for (const limit of clientLimits) {
    limit.restrict(Number(headers.get("retry-after")));
  }
}

function _adjustRateLimits(
  clientLimits: Set<RateLimiter>,
  limitStr: string,
  stateStr: string,
): void {
  /* eslint-disable @typescript-eslint/no-unused-expressions */
  const DEBUG = false;
  const DESYNC_FIX =
    AppConfig<PriceCheckWidget>("price-check")!.apiLatencySeconds;

  // hits:period:active restriction in seconds
  const limitRuleState = stateStr
    .split(",")
    .map((rule) => rule.split(":").map(Number));
  const limitRule = limitStr
    .split(",")
    .map((rule) => rule.split(":"))
    .map((rule, idx) => ({
      max: Number(rule[0]),
      window: Number(rule[1]) + DESYNC_FIX,
      // the state header can be missing or shorter than the limit header
      state: limitRuleState[idx]?.[0],
      restriction: limitRuleState[idx]?.[2],
    }))
    // a missing or malformed limit header cannot make a working limiter
    .filter(
      (limit) =>
        Number.isSafeInteger(limit.max) &&
        limit.max > 0 &&
        Number.isFinite(limit.window) &&
        limit.window > 0,
    );
  if (
    limitRule.length < limitStr.split(",").length &&
    !loggedBadLimits.has(limitStr)
  ) {
    loggedBadLimits.add(limitStr);
    console.warn(`Skipping a missing or malformed rate limit in "${limitStr}"`);
  }
  // keep the limiters in use rather than send requests without any
  if (!limitRule.length) return;

  // destroy
  for (const limit of clientLimits) {
    const isActive = limitRule.some((serverLimit) =>
      limit.isEqualLimit(serverLimit),
    );
    if (!isActive) {
      clientLimits.delete(limit);
      limit.destroy();
      DEBUG && console.log("Destroy", limit.toString());
    }
  }

  // compare client<>server state
  for (const limit of clientLimits) {
    const serverLimit = limitRule.find((serverLimit) =>
      limit.isEqualLimit(serverLimit),
    )!;
    const delta = serverLimit.state - limit.stack.length;

    if (delta === 0) {
      DEBUG && console.log("Limits are in sync");
    } else if (delta > 0) {
      DEBUG &&
        console.error(
          `Rate limit state on Server is greater by ${Math.abs(delta)}. Bursting to prevent rate limiting.`,
        );
      // each wait() borrows a slot at once and lowers limit.available
      const missing = Math.min(delta, limit.available);
      for (let i = 0; i < missing; ++i) {
        limit.wait();
      }
    } else if (delta < 0) {
      DEBUG &&
        console.warn(
          `Rate limit state on Client is greater by ${Math.abs(delta)}`,
        );
    }
    limit.restrict(serverLimit.restriction);
  }

  // add new
  serverLimits: for (const serverLimit of limitRule) {
    for (const limit of clientLimits) {
      if (limit.isEqualLimit(serverLimit)) continue serverLimits;
    }

    const rl = new RateLimiter(serverLimit.max, serverLimit.window);
    clientLimits.add(rl);
    DEBUG && console.log("Add", rl.toString());

    for (let i = 0; i < serverLimit.state; ++i) {
      rl.wait();
    }
    rl.restrict(serverLimit.restriction);
  }
}

export function preventQueueCreation(
  targets: Array<{ count: number; limiters: Iterable<RateLimiter> }>,
) {
  const estimatedMillis = Math.max(
    ...targets.map((target) => {
      const estimated = RateLimiter.estimateTime(target.count, target.limiters);
      const estimatedCleanState = RateLimiter.estimateTime(
        target.count,
        target.limiters,
        true,
      );

      // ignore if impossible to run without queue
      return estimated === estimatedCleanState ? 0 : estimated;
    }),
  );

  if (estimatedMillis >= 1500) {
    throw new RateLimitWaitError(Math.round(estimatedMillis / 1000));
  }
}

/**
 * Exile Lens: a normal pause between two pages is waited for, a long refusal is
 * said (with a countdown) instead of loading without end.
 */
export function throwIfLongWait(limiters: Iterable<RateLimiter>) {
  const millis = RateLimiter.estimateTime(1, limiters);
  if (millis >= 20_000) {
    throw new RateLimitWaitError(Math.round(millis / 1000));
  }
}

// a 429 with a Retry-After says how long the site refuses this policy
export function throwIfRefusedFor(response: Response) {
  const seconds = Number(response.headers.get("retry-after"));
  if (response.status === 429 && seconds > 0) {
    throw new RateLimitWaitError(seconds);
  }
}
