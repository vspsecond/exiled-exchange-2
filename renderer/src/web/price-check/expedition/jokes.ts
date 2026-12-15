// Exile Lens: a Runeshape Tome reward without a price gets a joke in its
// place, one that suits the item: a unique belt may be a Headhunter, a stack
// of currency is pocket change. The jokes are in app_i18n.json
// (expedition.jokes.<kind>), one per line.
import { UNIQUE_ROW, type PageReward } from "./page-rewards";

export const JOKE_KINDS = [
  "belt",
  "unique",
  "currency",
  "rune",
  "gem",
  "alloy",
  "other",
] as const;
export type JokeKind = (typeof JOKE_KINDS)[number];

const BELT_ROW = /\bbelt\b|пояс/iu;

// rows the item data does not know, by the tome's category ("Verisium
// Pile", "Medved's Boon"); the random uniques by their name ("Unique Belt",
// "Very Rare Unique item", "Уникальный пояс")
const CAT_KINDS: Record<string, JokeKind> = {
  Currency: "currency",
  Runes: "rune",
  Gems: "gem",
  Alloys: "alloy",
};

export function jokeKind(reward: PageReward): JokeKind {
  const { item, name, cat } = reward;
  if (!item) {
    if (cat === "Uniques" || UNIQUE_ROW.test(name)) {
      return BELT_ROW.test(name) ? "belt" : "unique";
    }
    return (cat && CAT_KINDS[cat]) || "other";
  }
  if (item.namespace === "UNIQUE") return "unique";
  if (item.namespace === "GEM" || /\bGem\b/u.test(item.refName)) return "gem";
  if (item.tags.includes("rune")) return "rune";
  if (/\bAlloy$/u.test(item.refName)) return "alloy";
  return "currency";
}

export function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
