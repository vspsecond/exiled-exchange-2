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
  // the cursor hid the row's count: priced for one
  countHidden?: boolean;
  // the cursor hid too much of the row to tell what it gives
  unread?: boolean;
  line: TextLine;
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
 * again (`readUnderCursor`).
 */
export function readPageRewards(
  lines: TextLine[],
  cursor?: Point,
): PageReward[] {
  const known = new Map<string, Omit<PageReward, "line"> | undefined>();
  const read = (text: string) => {
    if (!known.has(text)) known.set(text, readRow(text));
    return known.get(text);
  };
  const rowsOf = (from: TextLine[]) =>
    from.flatMap((line): PageReward[] => {
      const row = read(line.text);
      return row ? [{ ...row, line }] : [];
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
  const page = pickColumn(clear.length ? clear : rows, cursor);
  const result = cursor
    ? readUnderCursor(joined, rows, page, cursor, height)
    : [...page];
  return result.sort((a, b) => a.line.y - b.line.y);
}

function pickColumn(rows: PageReward[], cursor?: Point): PageReward[] {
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
  read: (text: string) => Omit<PageReward, "line"> | undefined,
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
  rows: PageReward[],
  page: PageReward[],
  cursor: Point,
  height: number,
): PageReward[] {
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
        (row) => pieces.includes(row.line) && !result.includes(row),
      );
      result.push(...kept);
      continue;
    }
    result = result.filter((row) => !pieces.includes(row.line));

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
    const reading = readHidden(
      pieces,
      cursor,
      radius,
      startHidden,
      endHidden,
      right,
      pageStep,
    );
    result.push(
      reading
        ? { ...reading, line: box }
        : { count: 1, name: text, unread: true, line: box },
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

/**
 * Reads a row the cursor covers from its pieces: each letter under the disc
 * costs little to get wrong, and where the disc hid letters (a gap between
 * pieces, the start or the end) any letters may stand. Taken when the best
 * item costs little and clearly less than any other.
 */
function readHidden(
  pieces: TextLine[],
  cursor: Point,
  radius: number,
  startHidden: boolean,
  endHidden: boolean,
  right: number | undefined,
  pageStep: number | undefined,
): Omit<PageReward, "line"> | undefined {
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
  let countHidden = startHidden;
  let match =
    /^\uE000?(?:[^\p{L}\p{N}\s\uE000]{1,2} ?)?(\d{1,4}) ?[xX×хХ] ?/u.exec(
      chars.join(""),
    );
  if (match) {
    count = Number(match[1]);
    countHidden = false;
    cut(0, match[0].length);
  } else if (
    !startHidden &&
    (match = /^(\S{0,2}?) ?[xX×хХ] /u.exec(chars.join("")))
  ) {
    count = misreadCount(match[1]);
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
  // too little was read clearly to tell items apart
  const clear = chars.filter((ch, i) => costs[i] === 1 && ch !== " ").length;
  if (clear < 3) return;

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

  const folded = chars.map((ch) => (ch === HIDDEN ? ch : fold(ch)));
  let best: { cost: number; entry: (typeof fuzzyNames)[number] } | undefined;
  let second = Infinity;
  for (const entry of foldedIndex()) {
    const length = entry.folded.length;
    if (length < shortest || length > longest) continue;
    if (best && entry.key === best.entry.key) continue;
    const cost = hiddenCost(folded, costs, entry.folded, MAX_COST + MARGIN);
    if (!best || cost < best.cost) {
      if (best) second = Math.min(second, best.cost);
      best = { cost, entry };
    } else if (cost < second) {
      second = cost;
    }
  }
  if (!best || best.cost > MAX_COST || second - best.cost < MARGIN) return;
  const item = ITEM_BY_TRANSLATED(best.entry.ns, best.entry.name)?.[0];
  if (!item) return;
  // a gem row has no count
  if (item.namespace === "GEM") {
    count = 1;
    countHidden = false;
  }
  return { count, name: best.entry.name, item, level, countHidden };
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
