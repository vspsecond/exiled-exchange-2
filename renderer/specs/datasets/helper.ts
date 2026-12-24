import fs from "fs";
import path from "path";
import { vi } from "vitest";
import {
  BaseType,
  CLIENT_STRINGS as _$,
  init,
  ITEM_BY_REF,
} from "@/assets/data";
import { ItemCategory, parseClipboard, ParsedItem } from "@/parser";
import { Host } from "@/web/background/IPC";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { apiToSatisfySearch } from "@/web/price-check/trade/common";
import { createTradeRequest as createBulkRequest } from "@/web/price-check/trade/pathofexile-bulk";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";

const read = (file: string) =>
  fs.readFileSync(path.resolve(__dirname, file), "utf8");
const readLines = <T>(file: string) =>
  read(file)
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as T);
/** A file of this folder, one JSON value per line */
export const testData = <T>(file: string) => readLines<T>(file);
/** The app's own data: items or stats */
export const appData = <T>(language: Language, file: string) =>
  readLines<T>(`../../public/data/${language}/${file}.ndjson`);

export type Language = "en" | "ru";

/**
 * Loads the app's data, without the trade site's lists it downloads later: they
 * hide the stats our data lacks, and only in English.
 */
export async function loadGame(language: Language) {
  setupTests({ language });
  vi.mocked(Host.proxy).mockImplementation(
    async () => new Response('{"result":[]}'),
  );
  await init(language);
}

export function parse(text: string): ParsedItem {
  return parseClipboard(text).match(
    (item) => item,
    (error) => {
      throw new Error(`${error}\n${text}`);
    },
  );
}

type Preset = ReturnType<typeof createPresets>["presets"][number];

/** The search of one tab of the price check, with the app's default settings */
export function searchOf(item: ParsedItem, preset: Preset, all = false) {
  const stats = all
    ? preset.stats.map((stat) => ({ ...stat, disabled: false }))
    : preset.stats;
  if (apiToSatisfySearch(item, stats, preset.filters) === "bulk") {
    const trade = { ...preset.filters.trade, listingType: "online" as const };
    const body = createBulkRequest({ ...preset.filters, trade }, item, [
      "divine",
      "exalted",
    ]);
    return { api: "bulk" as const, query: body.query };
  }
  const body = createTradeRequest(preset.filters, stats, item);
  return { api: "trade" as const, query: body.query };
}

export function presetsOf(item: ParsedItem) {
  return createPresets(item, {
    league: "Standard",
    currency: null,
    listingType: "securable",
    collapseListings: "app",
    activateStockFilter: false,
    searchStatRange: 10,
    useEn: true,
    defaultAllSelected: false,
  }).presets;
}

// ---- what the trade site knows (trade-site.json)

const SITE = JSON.parse(read("trade-site.json")) as {
  stats: Record<string, string[]>;
  reduced: Record<string, string>;
  types: string[];
  names: string[];
  bases: Record<string, string[]>;
  tags: string[];
  filters: Record<string, Record<string, Array<string | null> | null>>;
};
const STAT_IDS = new Set(
  Object.entries(SITE.stats).flatMap(([type, ids]) =>
    ids.map((id) => `${type}.${id}`),
  ),
);
/** Stats the site counts in the "reduced" direction, with their text */
export const REDUCED_WORDINGS = SITE.reduced;
export const TRADE_TYPES = new Set(SITE.types);
export const TRADE_NAMES = new Set(SITE.names);
/** Uniques with several bases */
export const TRADE_BASES = SITE.bases;
const TRADE_TAGS = new Set(SITE.tags);

/** Trade site stat, with or without a chosen option ("stat_1|3") */
const STAT_WITHOUT_OPTION = new Set(
  Array.from(STAT_IDS, (id) => id.split("|")[0]),
);
export const isOnTradeSite = (id: string) =>
  STAT_IDS.has(id) || STAT_WITHOUT_OPTION.has(id);

const named = (value: unknown) =>
  typeof value === "object" && value !== null && "option" in value
    ? (value as { option: string }).option
    : (value as string | undefined);

/** Everything in a search the trade site would not understand */
export function mistakes(search: ReturnType<typeof searchOf>): string[] {
  if (search.api === "bulk") {
    return [...search.query.want, ...search.query.have]
      .filter((tag) => !TRADE_TAGS.has(tag))
      .map((tag) => `currency ${tag}`);
  }
  const out: string[] = [];
  const { query } = search;
  for (const group of query.stats) {
    for (const { id } of group.filters) {
      if (!STAT_IDS.has(id)) out.push(`stat ${id}`);
    }
  }
  for (const [group, { filters }] of Object.entries(query.filters)) {
    for (const [name, value] of Object.entries(filters)) {
      const options = SITE.filters[group]?.[name];
      if (options === undefined) {
        out.push(`filter ${group}.${name}`);
      } else if (options && !options.includes(named(value) ?? null)) {
        out.push(`option ${group}.${name}=${named(value)}`);
      }
    }
  }
  const type = named(query.type);
  if (type && !TRADE_TYPES.has(type)) out.push(`type ${type}`);
  const name = named(query.name);
  if (name && !TRADE_NAMES.has(name)) out.push(`name ${name}`);
  return out;
}

/** Stats of the item that its own search excludes: it would never be found */
function excludesItself(
  item: ParsedItem,
  search: ReturnType<typeof searchOf>,
): string[] {
  if (search.api === "bulk") return [];
  const own = new Set(
    item.statsByType.flatMap(({ stat, type }) => stat.trade.ids?.[type] ?? []),
  );
  return search.query.stats
    .filter((group) => group.type === "not" && !group.disabled)
    .flatMap((group) => group.filters)
    .filter(({ id, disabled }) => !disabled && own.has(id))
    .map(({ id }) => `excludes its own ${id}`);
}

/** Mistakes of every tab of the price check, also with all stats chosen */
export function allMistakes(item: ParsedItem): string[] {
  return presetsOf(item).flatMap((preset) => [
    ...excludesItself(item, searchOf(item, preset)),
    ...mistakes(searchOf(item, preset)),
    ...mistakes(searchOf(item, preset, true)),
  ]);
}

// ---- item text as the game copies it

/** "+(5-8) to Strength" -> "+7(5-8) to Strength" */
export function roll(line: string): string {
  return line.replace(
    /([+-]?)\((-?[\d.]+)-(-?[\d.]+)\)/g,
    (_, sign: string, from: string, to: string) => {
      const digits = Math.max(
        ...[from, to].map((text) => text.split(".")[1]?.length ?? 0),
      );
      const [min, max] = [from, to].map((text) =>
        Number(`${sign === "-" ? "-" : ""}${text}`),
      );
      const value = Number(((min + max) / 2).toFixed(digits));
      const range = min === max ? "" : `(${min}-${max})`;
      return `${sign === "+" ? "+" : ""}${value}${range}`;
    },
  );
}

/** An item as it drops, with no modifiers */
export function plainItem(base: BaseType, rarity?: string): string {
  const { namespace, unique, craftable, disc } = base;
  let name = base.name;
  let itemClass = "?";
  if (namespace === "UNIQUE") {
    rarity = _$.RARITY_UNIQUE;
    name += `\n${knownBase(unique!.base)!.name}`;
  } else if (namespace === "GEM") {
    rarity = _$.RARITY_GEM;
    itemClass = disc?.sectionText?.slice(_$.ITEM_CLASS.length) ?? itemClass;
  } else {
    rarity ??=
      craftable!.category === ItemCategory.Currency
        ? _$.RARITY_CURRENCY
        : _$.RARITY_NORMAL;
  }
  return `${_$.ITEM_CLASS}${itemClass}
${_$.RARITY}${rarity}
${name}
--------
${_$.ITEM_LEVEL}84
`;
}

export const knownBase = (name: string) => ITEM_BY_REF("ITEM", name)?.[0];
