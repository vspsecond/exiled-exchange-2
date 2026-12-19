import { StatBetter, type StatMatcher } from "@/assets/data";
import type { ParsedItem } from "@/parser";
import {
  EXPLICIT_MOD_TYPES,
  INTERNAL_AUGMENT_TYPES,
  ModifierType,
  statSourcesTotal,
} from "@/parser/modifiers";
import { betterRoll } from "../filters/create-stat-filters";
import type { DisplayItem, DisplayItemLine } from "./pathofexile-trade";

export interface LineDifference {
  /** how much more the listing has, on the stat's own scale */
  amount: number;
  /** undefined: equal, or a stat without a better direction */
  isBetter?: boolean;
}

// the item sums its explicit-like modifiers per stat, so they are one group
const GROUPS: Array<{
  blocks: Array<keyof DisplayItem>;
  has: (type: ModifierType) => boolean;
}> = [
  { blocks: ["enchantMods"], has: (type) => type === ModifierType.Enchant },
  { blocks: ["runeMods"], has: (type) => INTERNAL_AUGMENT_TYPES.has(type) },
  { blocks: ["implicitMods"], has: (type) => type === ModifierType.Implicit },
  {
    blocks: ["explicitMods", "fracturedMods", "desecratedMods", "mutatedMods"],
    has: (type) => EXPLICIT_MOD_TYPES.has(type),
  },
];

const PLACEHOLDER = "([+-]?\\d+(?:\\.\\d+)?)";

/** The value a listing line has in this wording of a stat, or null. */
function readLine(text: string, matcher: StatMatcher): number | null {
  const pattern = matcher.string
    .replace(/\s+/g, " ")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replaceAll("#", PLACEHOLDER);
  const match = new RegExp(`^${pattern}$`).exec(text.replace(/\s+/g, " "));
  if (!match) return null;
  if (matcher.value != null) return matcher.value;
  const numbers = match.slice(1).map(Number);
  if (!numbers.length) return null;
  // several numbers ("Adds # to #") count as their average, as in the parser
  const value = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
  return matcher.negate ? -value : value;
}

/**
 * How the modifiers of a listing differ from the same modifiers of the checked
 * item. A line the item has no match for, or that is not the only one of its
 * stat, is left out: no difference is better than a wrong one.
 */
export function compareWithItem(
  listing: DisplayItem,
  item: ParsedItem,
): Map<DisplayItemLine, LineDifference> {
  const out = new Map<DisplayItemLine, LineDifference>();
  for (const { blocks, has } of GROUPS) {
    const lines = blocks.flatMap(
      (block) => (listing[block] as DisplayItemLine[] | undefined) ?? [],
    );
    for (const calc of item.statsByType) {
      if (!has(calc.type) || calc.stat.trade.option) continue;
      const own = statSourcesTotal(calc.sources);
      if (!own) continue;

      const found = lines.flatMap((line) => {
        for (const matcher of calc.stat.matchers) {
          const value = readLine(line.text, matcher);
          if (value !== null) return [{ line, value }];
        }
        return [];
      });
      if (found.length !== 1) continue;

      const amount = Math.round((found[0].value - own.value) * 100) / 100;
      const better = betterRoll(calc.stat);
      out.set(found[0].line, {
        amount,
        isBetter:
          amount === 0 || better === StatBetter.NotComparable
            ? undefined
            : amount > 0 === (better === StatBetter.PositiveRoll),
      });
    }
  }
  return out;
}
