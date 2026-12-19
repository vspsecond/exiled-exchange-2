import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { compareWithItem } from "@/web/price-check/trade/listing-comparison";
import type { DisplayItem } from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";

const RING = `Item Class: Rings
Rarity: Rare
Doom Turn
Ruby Ring
--------
Item Level: 80
--------
{ Implicit Modifier — Elemental, Fire, Resistance }
+25(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Hale" (Tier: 5) — Life }
+60(50-69) to maximum Life
{ Prefix Modifier "Smoking" (Tier: 5) — Damage, Elemental, Fire, Attack }
Adds 5(4-6) to 10(8-12) Fire damage to Attacks
{ Suffix Modifier "of the Drake" (Tier: 4) — Elemental, Fire, Resistance }
+30(26-30)% to Fire Resistance
{ Suffix Modifier "of Weight" (Tier: 1) }
+50(40-60) Strength Requirement
`;

const line = (text: string) => ({ text, color: 1 });

describe("a listing compared with the checked item", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it("judges each modifier against the same one of the item", () => {
    const item = parseClipboard(RING)._unsafeUnwrap();
    const listing = {
      implicitMods: [line("+20% to Fire Resistance")],
      explicitMods: [
        line("+75 to maximum Life"),
        line("Adds 7 to 14 Fire damage to Attacks"),
        line("+30% to Fire Resistance"),
        line("+20 Strength Requirement"),
        line("+40 to maximum Mana"),
      ],
    } as unknown as DisplayItem;

    const found = compareWithItem(listing, item);
    const result = [...listing.implicitMods!, ...listing.explicitMods!].map(
      (l) => found.get(l),
    );
    expect(result).toEqual([
      { amount: -5, isBetter: false },
      { amount: 15, isBetter: true },
      { amount: 3, isBetter: true },
      { amount: 0, isBetter: undefined },
      // less of a requirement is better
      { amount: -30, isBetter: true },
      undefined,
    ]);
  });

  it("says nothing about a stat the listing has twice", () => {
    const item = parseClipboard(RING)._unsafeUnwrap();
    const listing = {
      explicitMods: [line("+75 to maximum Life")],
      fracturedMods: [line("+20 to maximum Life")],
    } as unknown as DisplayItem;
    expect(compareWithItem(listing, item).size).toBe(0);
  });
});
