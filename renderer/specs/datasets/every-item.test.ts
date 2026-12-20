import { describe, expect, it } from "vitest";
import { BaseType } from "@/assets/data";
import {
  allMistakes,
  appData,
  Language,
  loadGame,
  parse,
  plainItem,
  TRADE_NAMES,
  TRADE_TYPES,
} from "./helper";

describe.each<Language>(["en", "ru"])("every item, in %s", (language) => {
  it("is recognised and searched under its name on the trade site", async () => {
    await loadGame(language);
    const items = appData<BaseType>(language, "items").filter(
      (item) => item.name,
    );
    const problems: string[] = [];

    for (const base of items) {
      try {
        const item = parse(plainItem(base));
        // two Russian bases can share a name
        if (
          item.info.refName !== base.refName &&
          item.info.name !== base.name
        ) {
          problems.push(`${base.name}: taken for ${item.info.refName}`);
        }
        problems.push(
          ...allMistakes(item).map((mistake) => `${base.refName}: ${mistake}`),
        );
      } catch (error) {
        problems.push(`${base.refName}: ${String(error).split("\n")[0]}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("knows every item and unique of the trade site", async () => {
    const known = new Set(
      appData<BaseType>(language, "items").map((item) => item.refName),
    );
    const missing = [...TRADE_TYPES, ...TRADE_NAMES].filter(
      (name) => !known.has(name),
    );
    expect(missing).toEqual([]);
  });
});
