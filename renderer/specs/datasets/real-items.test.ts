import { describe, expect, it } from "vitest";
import {
  allMistakes,
  Language,
  loadGame,
  parse,
  presetsOf,
  searchOf,
  testData,
} from "./helper";

// Items players copied in the game, and the searches they give. When a change
// of a search is meant: npx vitest run specs/datasets/real-items -u, then read
// the difference in searches.*.txt.
const ITEMS = testData<{ language: Language; text: string }>(
  "real-items.ndjson",
);

const range = (roll?: { min?: unknown; max?: unknown }) =>
  roll?.min || roll?.max ? ` ${roll.min ?? ""}..${roll.max ?? ""}` : "";

/** The price check of an item as text: every tab, its filters and its stats */
function describeSearches(text: string): string {
  const item = parse(text);
  const lines = [
    `== ${item.rarity ?? ""} ${item.category}: ${item.info.refName}`,
  ];
  for (const line of item.unknownModifiers) lines.push(`?? ${line.text}`);
  for (const preset of presetsOf(item)) {
    const search = searchOf(item, preset);
    if (search.api === "bulk") {
      lines.push(`${preset.id}: bulk ${JSON.stringify(search.query.want)}`);
      continue;
    }
    const { name, type, filters } = search.query;
    lines.push(`${preset.id}: ${JSON.stringify({ name, type, filters })}`);
    for (const stat of preset.stats) {
      if (stat.hidden) continue;
      lines.push(
        ` [${stat.disabled ? " " : "x"}] ${stat.text.replace(/\n/g, " / ")}${range(stat.roll)} (${stat.tradeId.join(", ")})`,
      );
    }
  }
  return lines.join("\n");
}

describe.each<Language>(["en", "ru"])(
  "items of real players, in %s",
  (language) => {
    it("give the same searches as before", async () => {
      await loadGame(language);
      const texts = ITEMS.filter((item) => item.language === language).map(
        (item) => item.text,
      );
      expect(texts.length).toBeGreaterThan(5);
      expect(texts.flatMap((text) => allMistakes(parse(text)))).toEqual([]);
      await expect(
        texts.map(describeSearches).join("\n\n") + "\n",
      ).toMatchFileSnapshot(`./searches.${language}.txt`);
    });
  },
);
