import { describe, expect, it } from "vitest";
import { ITEM_BY_REF } from "@/assets/data";
import {
  PageReward,
  readPage,
  rewardPriceQuery,
  TextLine,
} from "@/web/price-check/expedition/page-rewards";
import {
  BookReward,
  ITEMLESS_NAMES,
  loadTomeBook,
} from "@/web/price-check/expedition/tome-book";
import { Language, loadGame } from "./helper";

// the Runes of Aldur page (Runeshape Tome), as Windows reads it from the screen
const RIGHT = 715;
const LETTER = 12;
const ROW = 63;
const TOP = 175;

type Point = { x: number; y: number };
type Read = (text: string, index: number) => string[];

/** The text as it is */
const clean: Read = (text) => [text];
/** The frame after a row, a "1" taken for a letter, a row split at a space */
const framed: Read = (text, i) => {
  if (i % 3 === 0) return [`${text} <`];
  if (i % 3 === 1) {
    return [
      text.replace(/^1x/, "IX").replace("(1)", "(I)").replace("(6)", "(б)"),
    ];
  }
  const space = text.lastIndexOf(" ");
  return [text.slice(0, space), text.slice(space + 1)];
};
/** One letter of every name misread */
const misread: Read = (text, i) => {
  const letters = Array.from(text.matchAll(/\p{L}{4,}/gu));
  const word = letters[i % letters.length];
  if (!word) return [text];
  const at = word.index + 1 + (i % (word[0].length - 2));
  return [
    text.slice(0, at) + (text[at] === "l" ? "I" : "l") + text.slice(at + 1),
  ];
};

function page(rows: string[], read: Read): TextLine[] {
  return rows.flatMap((text, i) => {
    const y = TOP + i * ROW;
    const left = RIGHT - text.length * LETTER;
    // the first part where the row begins, the second where it ends
    return read(text, i).flatMap((part, n): TextLine[] => {
      const width = part.length * LETTER;
      const x = n ? RIGHT - width : left;
      return part.trim() ? [{ text: part, x, y, width, height: 22 }] : [];
    });
  });
}

const itemOf = ({ refName }: BookReward) =>
  (["ITEM", "GEM", "UNIQUE"] as const)
    .map((ns) => ITEM_BY_REF(ns, refName)?.[0])
    .find(Boolean);

function write(reward: BookReward, language: Language): string | undefined {
  const name = itemOf(reward)?.name;
  // these rows show no count
  if (!name) {
    return language === "en"
      ? reward.refName
      : ITEMLESS_NAMES[reward.refName]?.[0];
  }
  return language === "en"
    ? `${reward.count}x ${name}`
    : `${name} (${reward.count})`;
}

/** Every row of every page: its name on the page, the right item and the row read */
async function readBook(
  language: Language,
  readRows: (rows: string[], list: number) => [TextLine[][], Point?],
) {
  await loadGame(language);
  const book = (await loadTomeBook())!;
  expect(book.length).toBeGreaterThan(80);
  const wrong: string[] = [];
  const missed: Array<{ list: number; row: number; page: string }> = [];
  let total = 0;

  for (const [n, list] of book.entries()) {
    const rewards = list.filter((reward) => write(reward, language));
    if (!rewards.length) continue;
    const rows = rewards.map((reward) => write(reward, language)!);
    const [reads, cursor] = readRows(rows, n);
    const found = new Map<number, PageReward>(
      readPage(reads, cursor, book).map((row) => [
        Math.round((row.line.y - TOP) / ROW),
        row,
      ]),
    );
    for (const [i, reward] of rewards.entries()) {
      total += 1;
      const row = found.get(i);
      const item = itemOf(reward);
      if (!row || row.unread) {
        missed.push({ list: n, row: i, page: rows.join(" | ") });
      } else if (
        rewardPriceQuery(row)?.name !== item?.refName ||
        (item && !row.countHidden && row.count !== reward.count)
      ) {
        wrong.push(
          `${rows.join(" | ")}: ${rows[i]} -> ${row.count}x ${row.item?.refName}`,
        );
      }
    }
  }
  return { wrong, missed, total };
}

describe.each<Language>(["en", "ru"])(
  "every Runes of Aldur page, in %s",
  (language) => {
    it.each([
      { how: "read well", reads: [clean], most: 0 },
      { how: "with the frame", reads: [framed], most: 0.03 },
      { how: "with misread letters", reads: [misread], most: 0.03 },
      { how: "read three ways", reads: [clean, framed, misread], most: 0 },
    ])("is priced right, $how", async ({ reads, most }) => {
      const { wrong, missed, total } = await readBook(language, (rows) => [
        reads.map((read) => page(rows, read)),
      ]);
      expect(wrong).toEqual([]);
      expect(missed.length / total).toBeLessThanOrEqual(most);
    });

    // the cursor hides the letters under it, on another row of every page
    it.each([0, 0.2, 0.5, 0.8, 1])(
      "has no wrong price with the cursor on a row, at %d of its name",
      async (place) => {
        const covered: number[] = [];
        const { wrong, missed, total } = await readBook(language, (rows, n) => {
          const at = n % rows.length;
          covered[n] = at;
          const from = Math.floor(rows[at].length * place);
          const hidden: Read = (text, i) =>
            i === at
              ? [text.slice(0, Math.max(0, from - 3)), text.slice(from + 3)]
              : [text];
          return [
            [page(rows, hidden)],
            {
              x: RIGHT - (rows[at].length - from) * LETTER,
              y: TOP + at * ROW + 11,
            },
          ];
        });
        expect(wrong).toEqual([]);
        // only the row under the cursor and those next to it may stay unread
        expect(
          missed.filter(({ list, row }) => Math.abs(row - covered[list]) > 1),
        ).toEqual([]);
        expect(missed.length / total).toBeLessThan(0.12);
      },
    );
  },
);
