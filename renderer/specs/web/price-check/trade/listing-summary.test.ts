import { describe, expect, it } from "vitest";
import { summarizeListings } from "@/web/price-check/trade/listing-summary";

type Groups = Parameters<typeof summarizeListings>[0];

function listings(...prices: Array<[number, string]>): Groups {
  return prices.map(([priceAmount, priceCurrency], i) => ({
    id: String(i),
    accountName: `seller${i}`,
    accountStatus: "online",
    priceAmount,
    priceCurrency,
    listedTimes: 1,
  })) as unknown as Groups;
}

describe("summarizeListings", () => {
  const rates = { exalted: 400, chaos: 50 };

  it("leaves out sellers with a currency that has no rate", () => {
    const summary = summarizeListings(
      listings([1, "regal"], [200, "exalted"], [1, "divine"], [2, "divine"]),
      rates,
    );
    expect(summary?.sellers).toBe(3);
    expect(summary?.typical.priceAmount).toBe(1);
    expect(summary?.typical.priceCurrency).toBe("divine");
  });

  it("gives no figure when a main rate is missing", () => {
    // skipping the cheap exalted sellers would raise the price
    expect(
      summarizeListings(
        listings([20, "exalted"], [1, "divine"], [2, "divine"], [3, "divine"]),
        {},
      ),
    ).toBeNull();
  });
});
