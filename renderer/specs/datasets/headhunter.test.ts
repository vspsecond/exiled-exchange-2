import { describe, expect, it } from "vitest";
import { Stat } from "@/assets/data";
import { appData, Language, loadGame, parse } from "./helper";

// A corrupted Headhunter names the monster modifier it changes where the data
// has a placeholder: "When stealing Hasted, instead gain a random Shrine buff".
const ITEM = {
  en: (line: string) => `Item Class: Belts
Rarity: Unique
Headhunter
Heavy Belt
--------
Item Level: 79
--------
{ Enhancement }
${line}
--------
Corrupted
`,
  ru: (line: string) => `Класс предмета: Пояса
Редкость: Уникальный
Охотник за головами
Тяжёлый ремень
--------
Уровень предмета: 79
--------
{ Улучшение }
${line}
--------
Осквернено
`,
};

describe.each<[Language, string]>([
  ["en", "Slow Resistant"],
  ["ru", "Сопротивление замедлению"],
])("Headhunter corruptions, in %s", (language, name) => {
  it("are recognised", async () => {
    await loadGame(language);
    const stats = appData<Stat>(language, "stats").filter((stat) =>
      stat.ref?.startsWith("When stealing #, instead "),
    );
    expect(stats).toHaveLength(5);
    for (const { ref, matchers } of stats) {
      const line = matchers[0].string.replace("#", name);
      const item = parse(ITEM[language](line));
      expect(item.unknownModifiers).toEqual([]);
      expect(item.statsByType.map(({ stat }) => stat.ref)).toEqual([ref]);
    }
  });
});
