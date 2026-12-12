import type { PricingResult } from "./pathofexile-bulk";

/**
 * The median price of one unit over the loaded rows. The median, not the
 * cheapest row: the cheapest listings can be price fixing. `count` is the
 * number of rows the figure comes from.
 */
export function medianUnitPrice(
  rows: ReadonlyArray<PricingResult | undefined>,
): { price: number; count: number } | null {
  const prices = rows
    .filter((row) => row && row.exchangeAmount > 0 && row.itemAmount > 0)
    .map((row) => row!.exchangeAmount / row!.itemAmount)
    .sort((a, b) => a - b);
  if (prices.length === 0) return null;

  const mid = prices.length >> 1;
  const median =
    prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  // the same rounding as the price column
  return { price: Number(median.toFixed(4)), count: prices.length };
}
