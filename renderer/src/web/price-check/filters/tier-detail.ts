import { ItemCategory, type ParsedItem } from "@/parser";
import { FilterTag, type StatFilter } from "./interfaces";

// What the copied text says about the modifier behind a row. Only an
// advanced copy carries the tier and the generation; nothing is guessed.

// "prefix" or "suffix" when every source of the row is one; mixed rows and
// property rows (whose value is an item property) have none.
export function affixOf(filter: StatFilter): "prefix" | "suffix" | undefined {
  if (filter.tag === FilterTag.Property || !filter.sources.length) return;
  const [first, ...rest] = filter.sources.map(
    (source) => source.modifier.info.generation,
  );
  if (rest.some((generation) => generation !== first)) return;
  return first === "prefix" || first === "suffix" ? first : undefined;
}

// The roll range of the tier of a row with one one-value modifier, in the
// row's own units, ordered low to high.
export function tierBounds(
  filter: StatFilter,
  item: ParsedItem,
): { tier: number; low: number; high: number } | undefined {
  if (
    filter.tag === FilterTag.Property ||
    item.category === ItemCategory.Map ||
    item.category === ItemCategory.Tablet ||
    filter.sources.length !== 1
  ) {
    return;
  }
  const [{ modifier, stat, contributes }] = filter.sources;
  const tier = modifier.info.tier;
  if (
    !tier ||
    !contributes ||
    stat.roll?.legacy ||
    stat.translation.string.split("#").length !== 2
  ) {
    return;
  }
  // the parser flips the bounds of a "reduced" line to negative
  const sign = stat.translation.negate ? -1 : 1;
  const [low, high] = [contributes.min * sign, contributes.max * sign]
    .sort((a, b) => a - b)
    .map((value) => Number(value.toPrecision(15)));
  if (low === high) return;
  return { tier, low, high };
}

// The same range as the text the row shows.
export function tierRange(
  filter: StatFilter,
  item: ParsedItem,
): { tier: number; text: string } | undefined {
  const bounds = tierBounds(filter, item);
  if (!bounds) return;
  return { tier: bounds.tier, text: `${bounds.low}–${bounds.high}` };
}
