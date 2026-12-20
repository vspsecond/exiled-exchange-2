import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import type { StashSearchWidget } from "@/web/stash-search/widget";
import { SEARCHES, translateReadyMade } from "@/web/stash-search/ready-made";

const gameData = (language: string) =>
  ["stats.ndjson", "items.ndjson", "client_strings.js"]
    .map((file) =>
      fs.readFileSync(
        path.resolve(__dirname, "../../public/data", language, file),
        "utf8",
      ),
    )
    .join("\n")
    .toLowerCase();

describe("the ready-made stash searches", () => {
  it.each([
    ["en", 0],
    ["ru", 1],
  ])("look for words the game uses (%s)", (language, column) => {
    const data = gameData(language);
    const missing = SEARCHES.map((row) =>
      // "Rarity: Normal" is two texts in the data
      row[column].replaceAll('"', "").split(": ").at(-1)!,
    ).filter((search) => !data.includes(search.toLowerCase()));
    // only on rune tooltips, which the data does not have
    expect(missing).toEqual([["Martial Weapon", "Боевое оружие"][column]]);
  });

  it("follow the language; the player's own searches stay", () => {
    const widget = {
      wmTitle: "Map rolling",
      entries: [...SEARCHES.map((row) => row[0]), "my own"].map((text) => ({
        text,
      })),
    } as StashSearchWidget;
    const texts = () => widget.entries.map((entry) => entry.text);

    translateReadyMade(widget, "ru");
    expect(widget.wmTitle).toBe("Путевые камни");
    expect(texts()).toEqual([...SEARCHES.map((row) => row[1]), "my own"]);

    translateReadyMade(widget, "en");
    expect(widget.wmTitle).toBe("Map rolling");
    expect(texts()).toEqual([...SEARCHES.map((row) => row[0]), "my own"]);
  });
});
