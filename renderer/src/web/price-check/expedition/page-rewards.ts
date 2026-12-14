// Exile Lens: the rewards of a page the core read from the screen (the
// Expedition Runeshape Tome: "6x Blacksmith's Whetstone", "Exalted Orb"),
// priced with the poe.ninja data the price check already loads.
import {
  BaseType,
  GEM_NS_NAMES,
  ITEM_BY_REF,
  ITEM_BY_TRANSLATED,
  ITEM_NS_NAMES,
  UNIQUE_NS_NAMES,
} from "@/assets/data";
import type { BookReward, TomeBook } from "./tome-book";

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
  // the cursor hid the row's count: priced for one
  countHidden?: boolean;
  // the cursor hid too much of the row to tell what it gives
  unread?: boolean;
  line: TextLine;
}

// a row as read, with what tells it apart in the tome's lists
interface Row extends PageReward {
  // the count was read: as digits, or as letters that look like them
  counted?: boolean;
  // the letters seen of a row the cursor covered, to read it again
  hidden?: SeenText;
  // "Skill: " before a gem's name
  label?: string;
  // no count was read, and the name ends another item's name ("Storm Rune",
  // "Greater Storm Rune"): the row's start may be lost
  startLost?: boolean;
  // the letters of the line that belong to the row, the rest being the
  // tome's frame read as letters
  keep?: number;
  // the line as read, before the frame was cut off
  from?: TextLine;
}

interface Point {
  x: number;
  y: number;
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

function readRow(text: string): Omit<Row, "line"> | undefined {
  let row = readText(text);
  let keep: number | undefined;
  // the tome's frame right after the row read as letters: "Exalted Orb <",
  // "Chilling Flux} '"; the row ends before it
  for (let rest = text, i = 0; i < 4; i++) {
    const shorter = withoutEnd(rest.trimEnd());
    if (shorter === undefined || !/\p{L}/u.test(shorter)) break;
    rest = shorter;
    const cut = readText(rest);
    if (cut?.item && (!row?.item || cut.item.refName === row.item.refName)) {
      row = cut;
      keep = rest.trimEnd().length;
    }
  }
  return row && keep ? { ...row, keep } : row;
}

// the text without the marks at its end, or without its last word when that
// is a mark with a letter at most ("'f", "r.")
function withoutEnd(text: string): string | undefined {
  const marks = /[^\p{L}\p{N}\s)]+$/u.exec(text);
  if (marks && marks.index > 0) return text.slice(0, marks.index);
  const word = /\s+(\S{1,3})$/u.exec(text);
  if (
    word &&
    !/\p{N}/u.test(word[1]) &&
    (word[1].match(/\p{L}/gu)?.length ?? 0) <= 1
  ) {
    return text.slice(0, word.index);
  }
}

function readText(text: string): Omit<Row, "line"> | undefined {
  const row = parseRow(text);
  if (!row) return;
  const found = findNamedItem(row.name);
  if (found) {
    // a row of currency shows its count: none read, the row's start may
    // be lost with it
    const uncounted =
      !row.counted &&
      found.item.namespace === "ITEM" &&
      found.level == null &&
      !LEVEL_END.test(found.item.refName);
    return {
      count: row.count,
      counted: row.counted,
      ...found,
      countHidden: uncounted || undefined,
      startLost: (uncounted && endsAnotherName(found.item.name)) || undefined,
    };
  }
  if (row.counted) return { count: row.count, counted: true, name: row.name };
  // "nx Protective Alloy": a misread count only before an item's name
  const misread = COUNT_MISREAD.exec(normalizeName(text));
  const named = misread ? findNamedItem(misread[2]) : undefined;
  if (misread && named) {
    const counted = sureCount(misread[1]);
    return { count: misreadCount(misread[1]), counted, ...named };
  }
  // plain text that names no item is not a reward
}

// names that end longer names: "Storm Rune" ("Greater Storm Rune")
let nameEnds = new Set<string>();
let nameEndsSource: unknown;

function endsAnotherName(name: string): boolean {
  const index = fuzzyIndex();
  if (nameEndsSource !== index) {
    nameEndsSource = index;
    nameEnds = new Set();
    for (const { key } of index) {
      for (let at = key.indexOf(" "); at >= 0; at = key.indexOf(" ", at + 1)) {
        nameEnds.add(key.slice(at + 1));
      }
    }
  }
  return nameEnds.has(name.toLowerCase());
}

// "Skill: Grim Pillars", "Support: Scouring Flame": the item after a label
const LABEL = /^[^:]{2,20}:\s*(\S.*)$/u;

function findNamedItem(name: string) {
  const found = findRewardItem(name);
  if (found) return { name, ...found };
  const label = LABEL.exec(name);
  const named = label ? findRewardItem(label[1]) : undefined;
  if (label && named) {
    const prefix = name.slice(0, name.length - label[1].length);
    return { name: label[1], label: prefix, ...named };
  }
}

function misreadCount(token: string): number {
  // "II" or "IO" for "11" or "10"; any other letter stood for a "1"
  const digits = token.replace(/[Il|i!Іі]/gu, "1").replace(/[Oo]/gu, "0");
  return /^[1-9]\d?$/u.test(digits) ? Number(digits) : 1;
}

// the count was letters that look like digits ("IX" for "1x"), not a guess
function sureCount(token: string): boolean {
  return /^[Il|i!Іі][Il|i!ІіOo]?$/u.test(token);
}

// "6x Chaos Orb", "IX Chaos Orb": the text starts with a row's count
function startsWithCount(text: string): boolean {
  const clean = normalizeName(text);
  const misread = COUNT_MISREAD.exec(clean);
  return COUNT_FIRST.test(clean) || (misread != null && sureCount(misread[1]));
}

/**
 * The page's reward rows among all text read from the game window. The
 * rows of a page end at the same right edge (right-aligned) while other
 * text on screen (chat, labels) does not; the largest such column wins,
 * the one nearest to the cursor on a tie. Rows under the cursor are read
 * again (`readUnderCursor`), and with the tome's lists of rewards (`book`)
 * so are rows the cursor or the OCR spoiled (`useBook`).
 */
export function readPageRewards(
  lines: TextLine[],
  cursor?: Point,
  book?: TomeBook,
): PageReward[] {
  const known = new Map<string, Omit<Row, "line"> | undefined>();
  const read = (text: string) => {
    if (!known.has(text)) known.set(text, readRow(text));
    return known.get(text);
  };
  const rowsOf = (from: TextLine[]) =>
    from.flatMap((line): Row[] => {
      const row = read(line.text);
      if (!row) return [];
      // the frame after the row: as wide as its share of the letters
      const width = row.keep
        ? Math.round((line.width * row.keep) / line.text.length)
        : line.width;
      return [
        row.keep
          ? { ...row, line: { ...line, width }, from: line }
          : { ...row, line },
      ];
    });
  const height =
    median(rowsOf(lines).map((row) => row.line.height)) ??
    median(lines.map((line) => line.height)) ??
    20;
  const radius = CURSOR_RADIUS * height;
  // the disc, or the letters right next to it, which it may have cut short
  const nearCursor = (line: TextLine) =>
    cursor !== undefined && touches(line, cursor, radius + 2 * height);
  const joined = joinPieces(lines, nearCursor, read);
  const rows = rowsOf(joined);
  // the page is found by the rows the cursor leaves alone
  const clear = rows.filter((row) => !nearCursor(row.line));
  const page = toEdge(pickColumn(clear.length ? clear : rows, cursor));
  const result: Row[] = cursor
    ? readUnderCursor(joined, rows, page, cursor, height)
    : [...page];
  result.sort((a, b) => a.line.y - b.line.y);
  // a row that may have lost its start is taken only where the book says
  // no longer name can stand there
  if (!book) return result.filter((row) => !row.startLost);
  const taken = [...rows, ...result].map((row) => row.from ?? row.line);
  const texts = columnText(joined, taken, page, height).filter(
    (line) => !nearCursor(line),
  );
  // "Skill: ", "Support: ": the labels the page's gem rows show
  const labels = [
    ...new Set(
      page.flatMap((row) =>
        row.label ? [fold(row.label.replace(/\s+/gu, " "))] : [],
      ),
    ),
  ];
  return useBook(result, texts, book, labels)
    .filter((row) => !row.startLost)
    .sort((a, b) => a.line.y - b.line.y);
}

/**
 * The rewards of a page the core read several ways at once: the picture as
 * it is and changed a little (another tone, another size). Windows reads
 * each a bit differently, now and then one askew or not at all: a row read
 * in any of them counts, and where they disagree, most of them win.
 */
export function readPage(
  reads: TextLine[][],
  cursor?: Point,
  book?: TomeBook,
): PageReward[] {
  const pages = reads
    .map((lines) => readPageRewards(lines, cursor, book))
    .filter((page) => page.length);
  if (pages.length < 2) return pages[0] ?? [];
  // the page read best tells where the page is
  const clear = (page: PageReward[]) => page.filter(isClear).length;
  const main = pages.reduce((a, b) => (clear(b) > clear(a) ? b : a));
  const right = median(main.map((row) => row.line.x + row.line.width))!;
  const height = median(main.map((row) => row.line.height))!;
  const slots: Reading[][] = [];
  pages.forEach((page, read) => {
    for (const row of page) {
      // another column, which only this read took for the page
      const end = row.line.x + row.line.width;
      if (Math.abs(end - right) > Math.max(8, height)) continue;
      const slot = slots.find(
        (other) =>
          other.every((reading) => reading.read !== read) &&
          Math.abs(middle(other[0].row.line) - middle(row.line)) < height,
      );
      if (slot) slot.push({ row, read });
      else slots.push([{ row, read }]);
    }
  });
  return slots.flatMap(agree).sort((a, b) => a.line.y - b.line.y);
}

interface Reading {
  row: PageReward;
  // which read of the picture
  read: number;
}

const isClear = (row: PageReward) =>
  row.item != null && !row.unread && !row.countHidden;

// the reading of a row most reads give; none when as many give another item
function agree(slot: Reading[]): PageReward[] {
  const named = slot.filter(({ row }) => row.item && !row.unread);
  const clear = named.filter(({ row }) => isClear(row));
  const pool = clear.length ? clear : named;
  if (!pool.length) {
    // no read names an item: what the cursor hid, or a reward of no price
    return [(slot.find(({ row }) => row.unread) ?? slot[0]).row];
  }
  const votes = new Map<string, Reading[]>();
  for (const reading of pool) {
    const { item, count, level, countHidden } = reading.row;
    const key = [item!.refName, countHidden ? "" : count, level].join("|");
    votes.set(key, [...(votes.get(key) ?? []), reading]);
  }
  const [first, second] = [...votes.values()].sort(
    (a, b) => b.length - a.length || a[0].read - b[0].read,
  );
  if (!second || second.length < first.length) return [first[0].row];
  const row = first[0].row;
  const other = second[0].row;
  // the same item with another count: the price of one
  if (other.item!.refName === row.item!.refName && other.level === row.level) {
    return [{ ...row, countHidden: true }];
  }
  return [];
}

// the page's rows end at one edge: a row read with the frame after it ends
// there too
function toEdge(page: Row[]): Row[] {
  const right = median(
    page.filter((row) => !row.keep).map((row) => row.line.x + row.line.width),
  );
  if (right === undefined) return page;
  return page.map((row) =>
    row.keep && right > row.line.x
      ? { ...row, line: { ...row.line, width: right - row.line.x } }
      : row,
  );
}

function pickColumn(rows: Row[], cursor?: Point): Row[] {
  const columns: Row[][] = [];
  // the rows read without the frame after them set the edges; where a row
  // that had the frame cut off ends is a guess
  const ordered = [
    ...rows.filter((row) => !row.keep),
    ...rows.filter((row) => row.keep),
  ];
  for (const row of ordered) {
    const right = row.line.x + row.line.width;
    const column = columns.find((col) => {
      const first = col[0].line;
      // a letter more or less read at the end moves the edge
      const tolerance = Math.max(8, Math.min(first.height, row.line.height));
      const guess = row.keep && !col[0].keep ? 2 : 1;
      return Math.abs(first.x + first.width - right) <= guess * tolerance;
    });
    if (column) column.push(row);
    else columns.push([row]);
  }
  if (!columns.length) return [];

  const away = (col: Row[]) => {
    if (!cursor) return 0;
    return Math.min(...col.map((row) => distance2d(row.line, cursor)));
  };
  columns.sort((a, b) => b.length - a.length || away(a) - away(b));
  return columns[0];
}

function median(values: number[]): number | undefined {
  if (!values.length) return;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// from a point to the nearest point of a line's box
function distance2d(line: TextLine, point: Point): number {
  const dx = Math.max(line.x - point.x, 0, point.x - (line.x + line.width));
  const dy = Math.max(line.y - point.y, 0, point.y - (line.y + line.height));
  return Math.hypot(dx, dy);
}

const middle = (line: TextLine) => line.y + line.height / 2;

function joinLines(pieces: TextLine[]): TextLine {
  const first = pieces[0];
  const last = pieces[pieces.length - 1];
  const top = Math.min(...pieces.map((piece) => piece.y));
  return {
    text: pieces.map((piece) => piece.text).join(" "),
    x: first.x,
    y: top,
    width: last.x + last.width - first.x,
    height: Math.max(...pieces.map((piece) => piece.y + piece.height)) - top,
  };
}

/**
 * Windows splits a row at a wide space: "1x Greater Storm" and "Rune".
 * Pieces side by side on one line, as tall as each other and about a space
 * apart, are read as one row when together they name an item; other pieces
 * of such a line become one line of text. Pieces near the cursor are left
 * to `readUnderCursor`, which joins them its own way.
 */
function joinPieces(
  lines: TextLine[],
  skip: (line: TextLine) => boolean,
  read: (text: string) => Omit<Row, "line"> | undefined,
): TextLine[] {
  const next = new Map<TextLine, TextLine>();
  const joinedTo = new Set<TextLine>();
  for (const a of lines) {
    let best: TextLine | undefined;
    for (const b of lines) {
      const low = Math.min(a.height, b.height);
      const gap = b.x - (a.x + a.width);
      if (
        b.x > a.x + a.width / 2 &&
        low / Math.max(a.height, b.height) >= 0.7 &&
        Math.abs(middle(a) - middle(b)) < low / 2 &&
        gap >= -low / 4 &&
        gap <= 1.2 * low &&
        (!best || b.x < best.x)
      ) {
        best = b;
      }
    }
    if (best && !joinedTo.has(best)) {
      next.set(a, best);
      joinedTo.add(best);
    }
  }

  const result: TextLine[] = [];
  for (const start of lines) {
    if (joinedTo.has(start)) continue;
    const chain = [start];
    for (let piece = next.get(start); piece; piece = next.get(piece)) {
      chain.push(piece);
    }
    if (chain.length === 1 || chain.some(skip)) {
      result.push(...chain);
      continue;
    }
    // the longest pieces that name an item, from the left
    let text: TextLine[] = [];
    const flush = () => {
      if (text.length) result.push(joinLines(text));
      text = [];
    };
    for (let from = 0; from < chain.length;) {
      let to = chain.length - 1;
      let line: TextLine | undefined;
      for (; to >= from; to--) {
        const pieces = chain.slice(from, to + 1);
        const joined = pieces.length > 1 ? joinLines(pieces) : pieces[0];
        if (read(joined.text)?.item) {
          line = joined;
          break;
        }
      }
      if (line) {
        flush();
        result.push(line);
        from = to + 1;
      } else {
        text.push(chain[from]);
        from++;
      }
    }
    flush();
  }
  return result;
}

// The game's cursor is a disc about four text heights wide drawn over the
// page: the letters under it read badly or not at all, and Windows may split
// their row in pieces. A row it touches is read again from its pieces,
// forgiving what the disc hides, and taken only when one item clearly fits.
const CURSOR_RADIUS = 2; // in text heights
// a mistake on a letter read under the cursor costs this much
const UNDER_CURSOR = 0.3;
// the most a reading may cost, and by how much it must beat the next one
const MAX_COST = 1.5;
const MARGIN = 0.75;
// letters the cursor hid: any number of them
const HIDDEN = "\uE000";

// the disc, or the letters right next to it, which it may have cut short
function touches(line: TextLine, cursor: Point, reach: number): boolean {
  return distance2d(line, cursor) < reach;
}

// half the width of the cursor's disc at the height of a line
function halfChord(line: TextLine, cursor: Point, radius: number): number {
  const y = Math.min(Math.max(cursor.y, line.y), line.y + line.height);
  const dy = y - cursor.y;
  return dy * dy < radius * radius ? Math.sqrt(radius * radius - dy * dy) : 0;
}

function readUnderCursor(
  lines: TextLine[],
  rows: Row[],
  page: Row[],
  cursor: Point,
  height: number,
): Row[] {
  const radius = CURSOR_RADIUS * height;
  const right = median(page.map((row) => row.line.x + row.line.width));
  // the page's rows, also those under the cursor: where the page is
  const column =
    right === undefined
      ? []
      : rows.filter(
          (row) => Math.abs(row.line.x + row.line.width - right) <= height,
        );
  const widest = Math.max(0, ...column.map((row) => row.line.width));
  // the width of a letter on the page
  const pageStep = median(
    column.map((row) => row.line.width / Math.max(1, row.line.text.length)),
  );
  // a row's distance to the next, to know how far the page goes on
  const tops = column.map((row) => row.line.y).sort((a, b) => a - b);
  const spacing = median(tops.slice(1).map((y, i) => y - tops[i]));
  const reach = 1.2 * (spacing ?? 6 * height);
  const onPage = (line: TextLine) =>
    right === undefined ||
    (line.x + line.width <= right + height &&
      line.x >= right - widest - 2 * radius &&
      line.y >= tops[0] - reach &&
      line.y <= tops[tops.length - 1] + reach);
  // a count next to the disc may be lost with it: "4x" read as nothing
  const near = radius + 2 * height;
  let result = page.filter((row) => !touches(row.line, cursor, near));
  const seen = new Set<TextLine>();

  for (const line of lines) {
    if (seen.has(line) || !onPage(line) || !touches(line, cursor, near)) {
      continue;
    }
    // the text line's pieces, left to right, up to a gap no letters explain
    const level = lines
      .filter(
        (other) =>
          onPage(other) && Math.abs(middle(other) - middle(line)) < height / 2,
      )
      .sort((a, b) => a.x - b.x);
    const pieces = connected(level, line, 2 * radius + height);
    pieces.forEach((piece) => seen.add(piece));

    const first = pieces[0];
    const last = pieces[pieces.length - 1];
    const end = last.x + last.width;
    const firstHalf = halfChord(first, cursor, radius);
    const lastHalf = halfChord(last, cursor, radius);
    const letter = first.width / Math.max(1, first.text.length);
    // the disc covers where the row's text would begin or end (the OCR
    // also loses the letters just past it); a count read begins the row
    const startHidden =
      !startsWithCount(first.text) &&
      first.x > cursor.x - firstHalf - letter &&
      first.x <= cursor.x + firstHalf + 2 * height;
    const endHidden =
      right !== undefined
        ? end < right - height / 2 && cursor.x + lastHalf >= right - 2 * height
        : end >= cursor.x - lastHalf - letter && end < cursor.x + lastHalf;
    const text = normalizeName(pieces.map((piece) => piece.text).join(" "));
    // a row of the page ends at its right edge, unless the cursor hides the
    // end; with no page around, only a row that starts with a count is one
    const isRow =
      right !== undefined
        ? Math.abs(end - right) <= height || endHidden
        : COUNT_FIRST.test(text) || COUNT_MISREAD.test(text);
    if (!isRow) {
      const kept = page.filter(
        (row) => pieces.includes(row.from ?? row.line) && !result.includes(row),
      );
      result.push(...kept);
      continue;
    }
    result = result.filter((row) => !pieces.includes(row.from ?? row.line));

    const box: TextLine = {
      text,
      x: startHidden ? Math.min(first.x, cursor.x - firstHalf) : first.x,
      y: Math.min(...pieces.map((piece) => piece.y)),
      width: 0,
      height: 0,
    };
    box.width = Math.max(right ?? end, end) - box.x;
    box.height =
      Math.max(...pieces.map((piece) => piece.y + piece.height)) - box.y;

    // read whole despite the cursor: as read
    const whole = pieces.length === 1 ? readRow(first.text) : undefined;
    if (whole?.item && !endHidden && !startHidden) {
      result.push({ ...whole, line: first });
      continue;
    }
    const hidden = seenText(
      pieces,
      cursor,
      radius,
      startHidden,
      endHidden,
      right,
      pageStep,
    );
    const reading = hidden && readHidden(hidden);
    result.push(
      reading
        ? { ...reading, hidden, line: box }
        : { count: 1, name: text, unread: true, hidden, line: box },
    );
  }
  return result;
}

// the pieces in `level` that chain to `line` with gaps up to `maxGap`
function connected(
  level: TextLine[],
  line: TextLine,
  maxGap: number,
): TextLine[] {
  let from = level.indexOf(line);
  let to = from;
  const gap = (a: TextLine, b: TextLine) => b.x - (a.x + a.width);
  while (from > 0 && gap(level[from - 1], level[from]) <= maxGap) from--;
  while (to < level.length - 1 && gap(level[to], level[to + 1]) <= maxGap) {
    to++;
  }
  return level.slice(from, to + 1);
}

// letters compared the way the OCR confuses them
function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`´]/gu, "'")
    .replace(/[il1|!іi]/gu, "l")
    .replace(/0/gu, "o");
}

// the letters read of a row's name, and how sure each one is
interface SeenText {
  // folded letters; HIDDEN where the cursor hid some
  chars: string[];
  // what a mistake on each letter costs
  costs: number[];
  // how many letters the name may have
  shortest: number;
  longest: number;
  // letters read away from the cursor
  clear: number;
  count: number;
  // the count was read (digits, or "IX" for "1x"), or the cursor hid it
  counted: boolean;
  countHidden: boolean;
  level?: number;
}

/**
 * What can be told of a row the cursor covers from its pieces: each letter
 * under the disc costs little to get wrong, and where the disc hid letters
 * (a gap between pieces, the start or the end) any letters may stand.
 */
function seenText(
  pieces: TextLine[],
  cursor: Point,
  radius: number,
  startHidden: boolean,
  endHidden: boolean,
  right: number | undefined,
  pageStep: number | undefined,
): SeenText {
  // the width of a letter, to know how many letters a stretch holds
  const step =
    pageStep ??
    pieces.reduce((sum, p) => sum + p.width, 0) /
      Math.max(
        1,
        pieces.reduce((sum, p) => sum + p.text.length, 0),
      );
  let chars: string[] = [];
  let costs: number[] = [];
  // where each letter starts on screen; NaN for hidden letters
  let xs: number[] = [];
  // for a stretch of hidden letters: at most and at least how many; a
  // stretch that must hold letters (the row goes on to its right edge, or
  // carries on after a gap) is not empty
  let room: number[] = [];
  let need: number[] = [];
  const hide = (pixels: number, filled: boolean) => {
    const letters = Math.max(0, pixels) / step;
    const least = filled ? Math.max(0, letters - 1.5) : 0;
    if (chars[chars.length - 1] === HIDDEN) {
      room[room.length - 1] += letters + 1;
      need[need.length - 1] += least;
    } else {
      chars.push(HIDDEN);
      costs.push(0);
      xs.push(NaN);
      room.push(letters + 1);
      need.push(least);
    }
  };
  const first = pieces[0];
  const last = pieces[pieces.length - 1];
  if (startHidden) {
    hide(first.x - (cursor.x - halfChord(first, cursor, radius)), false);
  }
  pieces.forEach((piece, idx) => {
    const half = halfChord(piece, cursor, radius);
    const text = piece.text.replace(/\s+/gu, " ");
    const letter = piece.width / Math.max(1, text.length);
    if (idx > 0) {
      const prev = pieces[idx - 1];
      const gap = (prev.x + prev.width + piece.x) / 2;
      if (Math.abs(gap - cursor.x) <= half + letter) {
        hide(piece.x - (prev.x + prev.width), true);
      } else {
        chars.push(" ");
        costs.push(1);
        xs.push(prev.x + prev.width);
        room.push(0);
        need.push(0);
      }
    }
    for (let i = 0; i < text.length; i++) {
      const x = piece.x + (i + 0.5) * letter;
      chars.push(text[i]);
      costs.push(
        Math.abs(x - cursor.x) <= half + letter / 2 ? UNDER_CURSOR : 1,
      );
      xs.push(piece.x + i * letter);
      room.push(0);
      need.push(0);
    }
  });
  if (endHidden) {
    const end = last.x + last.width;
    hide(
      (right ?? cursor.x + halfChord(last, cursor, radius)) - end,
      right !== undefined,
    );
  }
  // no spaces next to hidden letters or at either end
  const keep = chars.map(
    (ch, i) =>
      ch !== " " ||
      (i > 0 &&
        i < chars.length - 1 &&
        chars[i - 1] !== HIDDEN &&
        chars[i + 1] !== HIDDEN &&
        chars[i - 1] !== " "),
  );
  chars = chars.filter((_, i) => keep[i]);
  costs = costs.filter((_, i) => keep[i]);
  xs = xs.filter((_, i) => keep[i]);
  room = room.filter((_, i) => keep[i]);
  need = need.filter((_, i) => keep[i]);
  const cut = (from: number, to: number) => {
    chars.splice(from, to - from);
    costs.splice(from, to - from);
    xs.splice(from, to - from);
    room.splice(from, to - from);
    need.splice(from, to - from);
  };
  // where the name ends: the page's edge, or the row's end when no letters
  // are hidden there
  let nameEnd = right ?? (endHidden ? NaN : last.x + last.width);

  // the count: digits read anywhere at the start (after a stray mark), a
  // misread "1" only where nothing is hidden, none when the cursor covers
  // the start
  let count = 1;
  let counted = false;
  let countHidden = startHidden;
  let match =
    /^\uE000?(?:[^\p{L}\p{N}\s\uE000]{1,2} ?)?(\d{1,4}) ?[xX×хХ] ?/u.exec(
      chars.join(""),
    );
  if (match) {
    count = Number(match[1]);
    counted = true;
    countHidden = false;
    cut(0, match[0].length);
  } else if (
    !startHidden &&
    (match = /^(\S{0,2}?) ?[xX×хХ] /u.exec(chars.join("")))
  ) {
    count = misreadCount(match[1]);
    counted = sureCount(match[1]);
    cut(0, match[0].length);
  } else if ((match = /^\uE000[xX×хХ] /u.exec(chars.join("")))) {
    // the "x" of a count whose number is hidden
    cut(0, match[0].length);
  }
  // "Skill: " and other labels
  match = /^\uE000?[^:\uE000]{0,20}: ?/u.exec(chars.join(""));
  if (match) cut(0, match[0].length);
  // "(Level 12)"
  let level: number | undefined;
  match = / ?\(\D*?(\d{1,2})\D*\)$/u.exec(chars.join(""));
  if (match) {
    level = Number(match[1]);
    nameEnd = xs[chars.length - match[0].length];
    cut(chars.length - match[0].length, chars.length);
  }
  const clear = chars.filter((ch, i) => costs[i] === 1 && ch !== " ").length;

  // how long the name is: from where its first letter starts to where the
  // row ends, when both are seen; else as many letters as were read, give
  // or take what the OCR adds or drops, plus what the hidden stretches hold
  let shortest: number;
  let longest: number;
  const span = (nameEnd - xs[0]) / step;
  if (Number.isFinite(span)) {
    const slack = Math.max(2, span * 0.15);
    shortest = span - slack;
    longest = span + slack;
  } else {
    const seen = chars.filter((ch) => ch !== HIDDEN).length;
    const slack = Math.max(2, Math.round(seen * 0.15));
    shortest = seen - slack + need.reduce((sum, n) => sum + n, 0);
    longest = seen + slack + room.reduce((sum, r) => sum + r, 0);
  }
  return {
    chars: chars.map((ch) => (ch === HIDDEN ? ch : fold(ch))),
    costs,
    shortest,
    longest,
    clear,
    count,
    counted,
    countHidden,
    level,
  };
}

/** The item a row the cursor covers names, when one clearly fits. */
function readHidden(seen: SeenText): Omit<Row, "line"> | undefined {
  // too little was read clearly to tell items apart
  if (seen.clear < 3) return;
  const best = bestName(seen, foldedIndex(), MAX_COST);
  const item = best && ITEM_BY_TRANSLATED(best.ns, best.name)?.[0];
  if (!best || !item) return;
  // a gem row has no count
  if (item.namespace === "GEM") {
    return { count: 1, name: best.name, item, level: seen.level };
  }
  const { count, counted, countHidden, level } = seen;
  return { count, counted, countHidden, name: best.name, item, level };
}

// the name that fits the letters read best, when it clearly beats the rest;
// names with the same key are ways to write one name
function bestName<T extends { key: string; folded: string }>(
  seen: SeenText,
  names: Iterable<T>,
  maxCost: number,
): T | undefined {
  let best: { cost: number; entry: T } | undefined;
  // the best of the other names
  let second = Infinity;
  for (const entry of names) {
    const length = entry.folded.length;
    if (length < seen.shortest || length > seen.longest) continue;
    const cost = hiddenCost(seen.chars, seen.costs, entry.folded, maxCost + 1);
    if (!best || cost < best.cost) {
      if (best && best.entry.key !== entry.key) {
        second = Math.min(second, best.cost);
      }
      best = { cost, entry };
    } else if (entry.key !== best.entry.key && cost < second) {
      second = cost;
    }
  }
  if (!best || best.cost > maxCost || second - best.cost < MARGIN) return;
  return best.entry;
}

let folded: Array<(typeof fuzzyNames)[number] & { folded: string }> = [];
let foldedSource: unknown;

function foldedIndex() {
  const index = fuzzyIndex();
  if (foldedSource !== index) {
    foldedSource = index;
    folded = index.map((entry) => ({ ...entry, folded: fold(entry.name) }));
  }
  return folded;
}

// edit distance between what was read and a name: `costs` per letter read,
// HIDDEN stands for any letters; gives up above `limit`
function hiddenCost(
  read: string[],
  costs: number[],
  name: string,
  limit: number,
): number {
  const n = read.length;
  const m = name.length;
  // putting a letter in next to one read under the cursor costs little
  const insert = (i: number) =>
    (i > 0 && costs[i - 1] < 1) || (i < n && costs[i] < 1) ? UNDER_CURSOR : 1;
  let prev: number[] = [0];
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + insert(0);
  for (let i = 1; i <= n; i++) {
    const curr: number[] = [];
    let rowMin: number;
    if (read[i - 1] === HIDDEN) {
      curr[0] = prev[0];
      for (let j = 1; j <= m; j++) curr[j] = Math.min(prev[j], curr[j - 1]);
      rowMin = Math.min(...curr);
    } else {
      const cost = costs[i - 1];
      const ins = insert(i);
      curr[0] = prev[0] + cost;
      rowMin = curr[0];
      for (let j = 1; j <= m; j++) {
        curr[j] = Math.min(
          prev[j] + cost,
          curr[j - 1] + ins,
          prev[j - 1] + (read[i - 1] === name[j - 1] ? 0 : cost),
        );
        rowMin = Math.min(rowMin, curr[j]);
      }
    }
    if (rowMin > limit) return limit + 1;
    prev = curr;
  }
  return prev[m];
}

// The tome's lists (tome-book.ts) tell which rewards can stand in a row:
// between the rows read clearly, a page holds only rewards of its list that
// come between theirs. A row the cursor or the OCR spoiled is read again
// against those few, so it costs more to get wrong.
const BOOK_MAX_COST = 2.5;

// a level after a name: "Uncut Skill Gem (Level 19)"
const LEVEL_END = /\s*\(\D*?(\d{1,2})\D*\)$/u;

// the reading names the book's reward; a reward of no set level ("Uncut
// Skill Gem") shows the level the player gets
function sameItem(item: BaseType, reward: BookReward): boolean {
  return (
    item.refName === reward.refName ||
    (!LEVEL_END.test(reward.refName) &&
      item.refName.replace(LEVEL_END, "") === reward.refName)
  );
}

// a row read clearly is its reward; any reward may stand in other rows, and
// a row that may have lost its start ends the reward's name
function fits(row: Row, reward: BookReward): boolean {
  if (!row.item || row.hidden) return true;
  if (row.startLost) {
    return (
      sameItem(row.item, reward) ||
      reward.refName.endsWith(` ${row.item.refName}`)
    );
  }
  return (
    sameItem(row.item, reward) && (!row.counted || row.count === reward.count)
  );
}

// a row read clearly, the rest fitting around it
const isAnchor = (row: Row) => row.item && !row.hidden && !row.startLost;

/**
 * Where the rows (top to bottom) may stand in a list, in its order: from
 * the first place a row fits after the rows above it to the last before the
 * rows below it; none when the list does not hold them.
 */
function place(rows: Row[], list: BookReward[]): Array<[number, number]> {
  const firsts: number[] = [];
  for (let i = 0, j = 0; i < rows.length; i++, j++) {
    while (j < list.length && !fits(rows[i], list[j])) j++;
    if (j >= list.length) return [];
    firsts.push(j);
  }
  const spans: Array<[number, number]> = [];
  for (let i = rows.length - 1, j = list.length - 1; i >= 0; i--, j--) {
    while (!fits(rows[i], list[j])) j--;
    spans[i] = [firsts[i], j];
  }
  return spans;
}

function bookItem(reward: BookReward): BaseType | undefined {
  const order: Namespace[] =
    reward.cat === "Gems"
      ? ["GEM", "ITEM"]
      : reward.cat === "Uniques"
        ? ["UNIQUE", "ITEM"]
        : NAMESPACES;
  for (const ns of order) {
    const found = ITEM_BY_REF(ns, reward.refName);
    if (found?.length) return found[0];
  }
}

function useBook(
  rows: Row[],
  texts: TextLine[],
  book: TomeBook,
  labels: string[],
): Row[] {
  const anchored = rows.some(isAnchor);
  const placed = anchored
    ? book.flatMap((list) => {
        const spans = list.length >= rows.length ? place(rows, list) : [];
        return spans.length ? [{ list, spans }] : [];
      })
    : [];
  if (!placed.length) return rows;

  const result = rows.map((row, i) => {
    const options = placed.flatMap(({ list, spans }) =>
      list
        .slice(spans[i][0], spans[i][1] + 1)
        .filter((reward) => fits(row, reward)),
    );
    return settle(row, options, labels);
  });
  // text in the page's column that named no item: a row the OCR spoiled
  for (const line of texts) {
    const below = rows.findIndex((row) => row.line.y > line.y);
    const above = (below < 0 ? rows.length : below) - 1;
    const options = placed.flatMap(({ list, spans }) =>
      list.slice(
        above >= 0 ? spans[above][0] + 1 : 0,
        below >= 0 ? spans[below][1] : list.length,
      ),
    );
    const seen = plainText(line.text);
    const reading =
      seen && readFromBook(seen, options, labels, plainMaxCost(seen));
    if (reading?.item && !reading.unread) result.push({ ...reading, line });
  }
  return result;
}

// a row read clearly keeps its reading, with the count its list gives when
// the OCR took the count for letters; others are read against the options
function settle(row: Row, options: BookReward[], labels: string[]): Row {
  if (row.item && !row.hidden) {
    if (row.startLost) return restart(row, options);
    if (row.counted || row.item.namespace === "GEM") return row;
    const count = onlyCount(
      options.filter((reward) => sameItem(row.item!, reward)),
    );
    return count != null ? { ...row, count, countHidden: undefined } : row;
  }
  const seen = row.hidden ?? plainText(row.line.text);
  if (!seen) return row;
  const max = row.hidden ? BOOK_MAX_COST : plainMaxCost(seen);
  const reading = readFromBook(seen, options, labels, max);
  // the new reading replaces what the row could not tell
  const reset = { unread: undefined, countHidden: undefined };
  return reading ? { ...row, ...reset, ...reading, line: row.line } : row;
}

// a row that may have lost its start ("Storm Rune"): the reward its list
// holds there, when only one can stand there ("Greater Storm Rune")
function restart(row: Row, options: BookReward[]): Row {
  const names = new Set(options.map((reward) => reward.refName));
  const item = names.size === 1 ? bookItem(options[0]) : undefined;
  if (!item) return row;
  const count = onlyCount(options);
  return {
    ...row,
    item,
    name: item.name,
    count: count ?? 1,
    countHidden: count == null || undefined,
    startLost: undefined,
  };
}

function onlyCount(rewards: BookReward[]): number | undefined {
  const counts = new Set(rewards.map((reward) => reward.count));
  return counts.size === 1 ? [...counts][0] : undefined;
}

// a row's text read away from the cursor: every letter as sure as another
function plainText(text: string): SeenText | undefined {
  let rest = normalizeName(text);
  let count = 1;
  let counted = false;
  let match = /^(\d{1,4}) ?[xX×хХ] ?/u.exec(rest);
  if (match) {
    count = Number(match[1]);
    counted = true;
    rest = rest.slice(match[0].length);
  } else if ((match = /^(\S{0,2}?) ?[xX×хХ] /u.exec(rest))) {
    count = misreadCount(match[1]);
    counted = sureCount(match[1]);
    rest = rest.slice(match[0].length);
  }
  match = /^[^:]{0,20}: ?/u.exec(rest);
  if (match) rest = rest.slice(match[0].length);
  let level: number | undefined;
  match = LEVEL_END.exec(rest);
  if (match) {
    level = Number(match[1]);
    rest = rest.slice(0, rest.length - match[0].length);
  }
  const chars = [...fold(rest)];
  if (chars.length < 3) return;
  const slack = Math.max(2, Math.round(chars.length * 0.15));
  return {
    chars,
    costs: chars.map(() => 1),
    shortest: chars.length - slack,
    longest: chars.length + slack,
    clear: chars.length,
    count,
    counted,
    countHidden: false,
    level,
  };
}

// a few letters of a name read wrong, as the OCR does on a bad day
function plainMaxCost(seen: SeenText): number {
  return Math.max(1.5, 0.2 * seen.chars.length);
}

/**
 * The reward among `options` that the letters read clearly name. A gem's
 * row may still show its label ("Skill: "): the cursor hid its colon, or the
 * OCR read a comma.
 */
function readFromBook(
  seen: SeenText,
  options: BookReward[],
  labels: string[],
  maxCost: number,
): Omit<Row, "line"> | undefined {
  if (seen.clear < 2) return;
  const rewards = new Map(options.map((reward) => [reward.refName, reward]));
  const names = [...rewards.values()].flatMap((reward) => {
    const item = bookItem(reward);
    const name = item?.name ?? reward.refName;
    const level = LEVEL_END.exec(name);
    // "Uncut Skill Gem (Level 19)" is not a row that shows level 20
    if (level && seen.level != null && Number(level[1]) !== seen.level) {
      return [];
    }
    const base = fold(level ? name.slice(0, level.index) : name);
    const written = reward.cat === "Gems" ? ["", ...labels] : [""];
    return written.map((label) => ({
      key: reward.refName,
      folded: label + base,
      reward,
      item,
    }));
  });
  const best = bestName(seen, names, maxCost);
  if (!best) return;
  const { reward, item } = best;
  // a gem row has no count
  if (item?.namespace === "GEM") {
    const { level } = seen;
    return { count: 1, name: item.name, item, level, countHidden: false };
  }
  let { count, countHidden } = seen;
  const listed = onlyCount(options.filter((r) => r.refName === reward.refName));
  if (!seen.counted && listed != null) {
    count = listed;
    countHidden = false;
  }
  // a reward of no set level is priced by the level the row shows
  const anyLevel =
    item != null &&
    !LEVEL_END.test(reward.refName) &&
    Boolean(
      ITEM_BY_REF(item.namespace, `${reward.refName} (Level 20)`)?.length,
    );
  return {
    count,
    counted: seen.counted,
    countHidden,
    name: item?.name ?? reward.refName,
    item,
    level: seen.level,
    unread: anyLevel && seen.level == null ? true : undefined,
  };
}

/** Lines of the page's column that no row took: text the OCR spoiled. */
function columnText(
  lines: TextLine[],
  taken: TextLine[],
  page: Row[],
  height: number,
): TextLine[] {
  const right = median(page.map((row) => row.line.x + row.line.width));
  if (right === undefined) return [];
  const widest = Math.max(...page.map((row) => row.line.width));
  const mids = page.map((row) => middle(row.line)).sort((a, b) => a - b);
  const gaps = mids.slice(1).map((y, i) => y - mids[i]);
  const reach = 3 * Math.max(6 * height, ...gaps);
  const read = new Set(taken);
  return lines.filter(
    (line) =>
      !read.has(line) &&
      Math.abs(line.x + line.width - right) <= height &&
      line.x >= right - widest - 4 * height &&
      middle(line) >= mids[0] - reach &&
      middle(line) <= mids[mids.length - 1] + reach &&
      /\p{L}.*\p{L}.*\p{L}/u.test(line.text),
  );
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
