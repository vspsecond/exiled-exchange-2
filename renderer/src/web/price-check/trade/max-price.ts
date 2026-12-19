/** The typed limit as a number; null (no limit) when empty or not a price. */
export function parseMaxPrice(text: string): number | null {
  const price = Number(text.trim().replace(",", "."));
  return Number.isFinite(price) && price > 0 ? price : null;
}

/**
 * What the limit is counted in. Without a single currency the trade site
 * compares every price by its worth in Exalted Orbs.
 */
export function maxPriceUnit(currency: string | null): "ex" | "chaos" | "div" {
  if (currency === "chaos") return "chaos";
  return currency === "divine" ? "div" : "ex";
}
