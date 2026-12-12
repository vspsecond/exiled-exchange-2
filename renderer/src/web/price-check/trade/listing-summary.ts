import type { PricingResult } from "./pathofexile-trade";

type Group = PricingResult & { listedTimes: number };

/** How many of each currency one divine buys (poe.ninja). */
export interface DivineRates {
  exalted?: number;
  chaos?: number;
}

export interface ListingSummary {
  /** the listing in the middle, shown as it is listed */
  typical: PricingResult;
  /** how many sellers the figure comes from */
  sellers: number;
  /** ids of the counted listings under half the typical price */
  outliers: Set<string>;
}

/** One fetch page: the cheap end is what a seller has to beat. */
const MAX_SELLERS = 10;
const MIN_SELLERS = 3;

function counted(group: Group): boolean {
  return (
    !group.isMine &&
    !group.gone &&
    !group.stackSize &&
    group.priceAmount > 0 &&
    (group.accountStatus !== "offline" || group.isInstantBuyout)
  );
}

/** The value in divines, or null when the currency or its rate is unknown. */
function inDivines(group: Group, rates: DivineRates): number | null {
  const per =
    group.priceCurrency === "divine"
      ? 1
      : group.priceCurrency === "exalted"
        ? rates.exalted
        : group.priceCurrency === "chaos"
          ? rates.chaos
          : undefined;
  return per !== undefined && Number.isFinite(per) && per > 0
    ? group.priceAmount / per
    : null;
}

/**
 * The typical asking price of one search: the upper middle of the first ten
 * sellers, each at their lowest price. Listings under half of it are outliers
 * (price fixing sits at the bottom). Null when no honest figure exists.
 */
export function summarizeListings(
  groups: ReadonlyArray<Group>,
  rates: DivineRates,
): ListingSummary | null {
  const seen = new Set<string>();
  const sellers: Group[] = [];
  for (const group of groups) {
    if (sellers.length === MAX_SELLERS) break;
    if (!counted(group) || seen.has(group.accountName)) continue;
    seen.add(group.accountName);
    sellers.push(group);
  }
  if (sellers.length < MIN_SELLERS) return null;

  const sameCurrency = sellers.every(
    (s) => s.priceCurrency === sellers[0].priceCurrency,
  );
  const values = sellers.map((s) =>
    sameCurrency ? s.priceAmount : inDivines(s, rates),
  );
  if (values.some((v) => v === null)) return null;

  const ranked = sellers
    .map((group, i) => ({ group, value: values[i]! }))
    .sort((a, b) => a.value - b.value);
  const middle = ranked[ranked.length >> 1];
  return {
    typical: middle.group,
    sellers: sellers.length,
    outliers: new Set(
      ranked.filter((r) => r.value < middle.value / 2).map((r) => r.group.id),
    ),
  };
}
