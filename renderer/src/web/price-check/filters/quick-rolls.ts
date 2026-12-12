import type { ParsedItem } from "@/parser";
import type { FilterPreset, StatFilter, StatFilterRoll } from "./interfaces";
import { tierBounds } from "./tier-detail";
import { percentRoll } from "./util";

// The numbers offered under a stat's MIN or MAX box, and the per-stat memory
// of which kind the player picked. Everything here takes the choices record
// as an argument; the caller owns where it is stored.

export type QuickKind = "exact" | "tier";
export type StatRollChoices = Record<string, QuickKind>;

export interface QuickChoice {
  kind: QuickKind;
  value: number;
  lit: boolean;
}

export const MAX_REMEMBERED_STATS = 200;

const KINDS: readonly string[] = ["exact", "tier"];

type Side = "min" | "max";

// What "Exact value" would put in the box: the item matches its own search.
// `rawValue` and `bounds` (the clamp of an advanced copy) are on the stat's
// own scale; a negated stat is flipped as the fill is.
export function quickOf(
  roll: Pick<StatFilterRoll, "min" | "dp">,
  rawValue: number,
  negate: boolean,
  bounds?: { min: number; max: number },
): NonNullable<StatFilterRoll["quick"]> {
  const low = Math.max(
    percentRoll(rawValue, -0, Math.floor, roll.dp),
    bounds?.min ?? -Infinity,
  );
  const high = Math.min(
    percentRoll(rawValue, +0, Math.ceil, roll.dp),
    bounds?.max ?? Infinity,
  );
  return typeof roll.min === "number"
    ? { side: "min", exact: negate ? -high : low }
    : { side: "max", exact: negate ? -low : high };
}

function own(choices: StatRollChoices): StatRollChoices {
  // a hand-edited config can hold anything here
  return choices && typeof choices === "object" && !Array.isArray(choices)
    ? choices
    : {};
}

export function recall(
  choices: StatRollChoices,
  statRef: string,
): QuickKind | undefined {
  const source = own(choices);
  if (!Object.hasOwn(source, statRef)) return;
  const kind = source[statRef];
  return KINDS.includes(kind) ? kind : undefined;
}

export function forget(
  choices: StatRollChoices,
  statRef: string,
): StatRollChoices {
  return Object.fromEntries(
    Object.entries(own(choices)).filter(([ref]) => ref !== statRef),
  );
}

// Oldest out first; a re-pick moves the ref to the end.
export function remember(
  choices: StatRollChoices,
  statRef: string,
  kind: QuickKind,
): StatRollChoices {
  const entries = Object.entries(forget(choices, statRef));
  entries.push([statRef, kind]);
  return Object.fromEntries(entries.slice(-MAX_REMEMBERED_STATS));
}

function candidates(filter: StatFilter, item: ParsedItem) {
  const quick = filter.roll?.quick;
  if (!quick) return;
  const out: Array<{ kind: QuickKind; value: number }> = [
    { kind: "exact", value: quick.exact },
  ];
  // the tier value exists exactly when the row prints a tier range
  const tier = tierBounds(filter, item);
  if (tier) {
    out.push({
      kind: "tier",
      value: quick.side === "min" ? tier.low : tier.high,
    });
  }
  return { side: quick.side, values: out };
}

// The values to show under the row, low to high. A value equal to the
// default fill, or to one already listed, is left out.
export function quickChoices(
  filter: StatFilter,
  item: ParsedItem,
  choices: StatRollChoices,
): QuickChoice[] {
  const found = candidates(filter, item);
  if (!found) return [];
  const roll = filter.roll!;
  const remembered = recall(choices, filter.statRef);
  const rememberedValue = found.values.find(
    (candidate) => candidate.kind === remembered,
  )?.value;
  const shown: QuickChoice[] = [];
  for (const { kind, value } of found.values) {
    if (value === roll.default[found.side]) continue;
    if (shown.some((choice) => choice.value === value)) continue;
    shown.push({
      kind,
      value,
      lit: value === rememberedValue && roll[found.side] === value,
    });
  }
  return shown.sort((a, b) => a.value - b.value);
}

// Puts the value in its box; a number on the other side that would reverse
// the range is emptied.
function fill(roll: StatFilterRoll, side: Side, value: number) {
  roll[side] = value;
  if (side === "min" && typeof roll.max === "number" && roll.max < value) {
    roll.max = "";
  } else if (
    side === "max" &&
    typeof roll.min === "number" &&
    roll.min > value
  ) {
    roll.min = "";
  }
}

// A click: an unlit value fills the box, checks the row and is remembered;
// the lit one goes back to the default fill and is forgotten. Nothing is searched.
export function pickChoice(
  filter: StatFilter,
  choice: QuickChoice,
  choices: StatRollChoices,
): StatRollChoices {
  const roll = filter.roll!;
  const { side } = roll.quick!;
  if (choice.lit) {
    roll[side] = roll.default[side];
    return forget(choices, filter.statRef);
  }
  fill(roll, side, choice.value);
  filter.disabled = false;
  return remember(choices, filter.statRef, choice.kind);
}

// Fills the remembered value into every row that offers its kind. The
// checkboxes stay as they are. An item that is searched at once gets none:
// nothing is sent that the player has not seen.
export function applyRemembered(
  presets: FilterPreset[],
  item: ParsedItem,
  choices: StatRollChoices,
  searchedAtOnce: boolean,
): void {
  if (searchedAtOnce) return;
  for (const preset of presets) {
    for (const filter of preset.stats) {
      const kind = recall(choices, filter.statRef);
      if (!kind) continue;
      const found = candidates(filter, item);
      const value = found?.values.find((candidate) => candidate.kind === kind);
      if (found && value) fill(filter.roll!, found.side, value.value);
    }
  }
}
