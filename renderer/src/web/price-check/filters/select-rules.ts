import type { FilterPreset, StatFilter } from "./interfaces";

// Exile Lens: the player's own rules for a stat's checkbox, keyed by the stat
// ref (English in every language). "on" always selects the stat, "off" never
// does; a stat without a rule keeps the app's choice. The caller owns where
// the record is stored.

export type SelectRule = "on" | "off";
export type SelectRules = Record<string, SelectRule>;

export const MAX_SELECT_RULES = 200;

function own(rules: SelectRules | undefined): SelectRules {
  // a hand-edited config can hold anything here
  return rules && typeof rules === "object" && !Array.isArray(rules)
    ? rules
    : {};
}

export function ruleOf(
  rules: SelectRules | undefined,
  statRef: string,
): SelectRule | undefined {
  const source = own(rules);
  if (!Object.hasOwn(source, statRef)) return;
  const rule = source[statRef];
  return rule === "on" || rule === "off" ? rule : undefined;
}

// A right-click: no rule -> always -> never -> no rule. The row follows the
// new rule at once; nothing is searched.
export function cycleRule(
  filter: StatFilter,
  rules: SelectRules | undefined,
): SelectRules {
  const current = ruleOf(rules, filter.statRef);
  const next: SelectRule | undefined =
    current === undefined ? "on" : current === "on" ? "off" : undefined;
  const entries = Object.entries(own(rules)).filter(
    ([ref]) => ref !== filter.statRef,
  );
  if (next) {
    entries.push([filter.statRef, next]);
    filter.disabled = next === "off";
  }
  return Object.fromEntries(entries.slice(-MAX_SELECT_RULES));
}

// Sets the checkbox of every stat that has a rule, before the first search.
export function applySelectRules(
  presets: FilterPreset[],
  rules: SelectRules | undefined,
): void {
  for (const preset of presets) {
    for (const filter of preset.stats) {
      const rule = ruleOf(rules, filter.statRef);
      if (rule) filter.disabled = rule === "off";
    }
  }
}
