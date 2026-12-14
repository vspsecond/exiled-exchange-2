// Exile Lens: a Runeshape Tome reward without a price gets a joke in its
// place, one that suits the item: a unique belt may be a Headhunter, a stack
// of currency is pocket change. The jokes are in app_i18n.json
// (expedition.jokes.<kind>), one per line.
import type { PageReward } from "./page-rewards";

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

// rows the item data does not know: the tome's random uniques, as the game
// writes them ("Unique Belt", "Very Rare Unique item", "Уникальный пояс")
const UNIQUE_ROW = /\bunique\b|уникальн/iu;
const BELT_ROW = /\bbelt\b|пояс/iu;

export function jokeKind(reward: PageReward): JokeKind {
  const { item, name } = reward;
  if (!item) {
    if (!UNIQUE_ROW.test(name)) return "other";
    return BELT_ROW.test(name) ? "belt" : "unique";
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
