// Exile Lens: the rewards of a page the core read from the screen (the
// Expedition Runeshape Tome: "6x Blacksmith's Whetstone", "Exalted Orb"),
// priced with the poe.ninja data the price check already loads.
import {
  BaseType,
  GEM_NS_NAMES,
  ITEM_BY_TRANSLATED,
  ITEM_NS_NAMES,
  UNIQUE_NS_NAMES,
} from "@/assets/data";

export interface TextLine {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageReward {
  // how many the row gives
  count: number;
  // the row's text without the count
  name: string;
  // the item it names, when the data knows it
  item?: BaseType;
  // "Uncut Skill Gem (Level 12)": priced per level
  level?: number;
  line: TextLine;
}

type Namespace = "ITEM" | "GEM" | "UNIQUE";
const NAMESPACES: Namespace[] = ["ITEM", "GEM", "UNIQUE"];

// "6x Name", "6 x Name", "6× Name" (and a Cyrillic "х"), or "Name x6"
const COUNT_FIRST = /^(\d{1,4})\s*[xX×хХ]\s*(\S.*)$/u;
const COUNT_LAST = /^(\S.*?)\s*[xX×хХ]\s*(\d{1,4})$/u;
// the OCR misreads the "1" of "1x": "IX Crackling Flux", "nx Protective
// Alloy", or drops it: "x Chaos Orb"
const COUNT_MISREAD = /^(\S{0,2}?)\s*[xX×хХ]\s+(\S.*)$/u;
// a number in brackets at the end: "(Level 12)", "(Уровень 12)"
const LEVEL = /^(.*\S)\s*\(\D*?(\d{1,2})\D*\)$/u;

export function normalizeName(text: string): string {
  return text
    .replace(/[’‘`´]/gu, "'")
    .replace(/\s+/gu, " ")
    .replace(/^[\s.,:;_|-]+|[\s.,:;_|-]+$/gu, "");
}

export function parseRow(
  text: string,
): { count: number; name: string; counted: boolean } | undefined {
  const clean = normalizeName(text);
  let match = COUNT_FIRST.exec(clean);
  if (match) {
    return { count: Number(match[1]), name: match[2], counted: true };
  }
  match = COUNT_LAST.exec(clean);
  if (match) {
    return { count: Number(match[2]), name: match[1], counted: true };
  }
  if (!clean.length) return;
  return { count: 1, name: clean, counted: false };
}

function findExact(name: string): BaseType | undefined {
  for (const ns of NAMESPACES) {
    const found = ITEM_BY_TRANSLATED(ns, name);
    if (found?.length) return found[0];
  }
}

// names of every item for the OCR's small mistakes, built once per language
let fuzzyNames: Array<{ key: string; name: string; ns: Namespace }> = [];
let fuzzyNamesSource: unknown;

function fuzzyIndex() {
  if (fuzzyNamesSource !== ITEM_NS_NAMES) {
    fuzzyNamesSource = ITEM_NS_NAMES;
    fuzzyNames = [];
    const sources: Array<[Namespace, () => Generator<string>]> = [
      ["ITEM", ITEM_NS_NAMES],
      ["GEM", GEM_NS_NAMES],
      ["UNIQUE", UNIQUE_NS_NAMES],
    ];
    for (const [ns, names] of sources) {
      for (const name of names()) {
        fuzzyNames.push({ key: name.toLowerCase(), name, ns });
      }
    }
  }
  return fuzzyNames;
}

// edit distance, giving up above `max`
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      rowMin = Math.min(rowMin, curr[j]);
    }
    if (rowMin > max) return max + 1;
    prev = curr;
  }
  return prev[b.length];
}

function findFuzzy(name: string): BaseType | undefined {
  const key = name.toLowerCase();
  // chat and other long text is not an item name
  if (key.length < 4 || key.length > 60) return;
  const max = key.length <= 12 ? 1 : 2;
  let best: (typeof fuzzyNames)[number] | undefined;
  let bestDist = max + 1;
  let tie = false;
  for (const entry of fuzzyIndex()) {
    const dist = distance(key, entry.key, max);
    if (dist < bestDist) {
      best = entry;
      bestDist = dist;
      tie = false;
    } else if (dist === bestDist && best && entry.key !== best.key) {
      tie = true;
    }
  }
  if (!best || tie) return;
  return ITEM_BY_TRANSLATED(best.ns, best.name)?.[0];
}

export function findRewardItem(
  name: string,
): { item: BaseType; level?: number } | undefined {
  const item = findExact(name) ?? findFuzzy(name);
  if (item) return { item };
  // "Uncut Skill Gem (Level 12)": the item is "Uncut Skill Gem"
  const level = LEVEL.exec(name);
  if (level) {
    const base = findExact(level[1]) ?? findFuzzy(level[1]);
    if (base) return { item: base, level: Number(level[2]) };
  }
}

function readRow(text: string): Omit<PageReward, "line"> | undefined {
  const row = parseRow(text);
  if (!row) return;
  const found = findNamedItem(row.name);
  if (found) return { count: row.count, ...found };
  if (row.counted) return { count: row.count, name: row.name };
  // "nx Protective Alloy": a misread count only before an item's name
  const misread = COUNT_MISREAD.exec(normalizeName(text));
  const named = misread ? findNamedItem(misread[2]) : undefined;
  if (misread && named) return { count: misreadCount(misread[1]), ...named };
  // plain text that names no item is not a reward
}

// "Skill: Grim Pillars", "Support: Scouring Flame": the item after a label
const LABEL = /^[^:]{2,20}:\s*(\S.*)$/u;

function findNamedItem(name: string) {
  const found = findRewardItem(name);
  if (found) return { name, ...found };
  const label = LABEL.exec(name);
  const named = label ? findRewardItem(label[1]) : undefined;
  if (label && named) return { name: label[1], ...named };
}

function misreadCount(token: string): number {
  // "II" or "IO" for "11" or "10"; any other letter stood for a "1"
  const digits = token.replace(/[Il|i!Іі]/gu, "1").replace(/[Oo]/gu, "0");
  return /^[1-9]\d?$/u.test(digits) ? Number(digits) : 1;
}

/**
 * The page's reward rows among all text read from the game window. The
 * rows of a page end at the same right edge (right-aligned) while other
 * text on screen (chat, labels) does not; the largest such column wins,
 * the one nearest to the cursor on a tie.
 */
export function readPageRewards(
  lines: TextLine[],
  cursor?: { x: number; y: number },
): PageReward[] {
  const rows: PageReward[] = [];
  for (const line of lines) {
    const row = readRow(line.text);
    if (row) rows.push({ ...row, line });
  }

  const columns: PageReward[][] = [];
  for (const row of rows) {
    const right = row.line.x + row.line.width;
    const column = columns.find((col) => {
      const first = col[0].line;
      // a letter more or less read at the end moves the edge
      const tolerance = Math.max(8, Math.min(first.height, row.line.height));
      return Math.abs(first.x + first.width - right) <= tolerance;
    });
    if (column) column.push(row);
    else columns.push([row]);
  }
  if (!columns.length) return [];

  const away = (col: PageReward[]) => {
    if (!cursor) return 0;
    return Math.min(
      ...col.map((row) => {
        const { x, y, width, height } = row.line;
        const dx = Math.max(x - cursor.x, 0, cursor.x - (x + width));
        const dy = Math.max(y - cursor.y, 0, cursor.y - (y + height));
        return Math.hypot(dx, dy);
      }),
    );
  };
  columns.sort((a, b) => b.length - a.length || away(a) - away(b));
  return [...columns[0]].sort((a, b) => a.line.y - b.line.y);
}

/** The poe.ninja query of a reward (`findPriceByQuery`). */
export function rewardPriceQuery(
  reward: PageReward,
): { ns: string; name: string; variant?: string } | undefined {
  const { item, level } = reward;
  if (!item) return;
  let name = item.refName;
  if (level != null && !/\(\D*\d+\D*\)$/u.test(name)) {
    name = `${name} (Level ${level})`;
  }
  return {
    ns: item.namespace,
    name,
    variant: item.namespace === "UNIQUE" ? item.unique?.base : undefined,
  };
}
