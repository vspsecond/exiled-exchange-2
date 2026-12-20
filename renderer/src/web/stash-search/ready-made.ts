import type { StashSearchWidget } from "./widget";

// Exile Lens: the ready-made searches look for words of the game, so they
// follow its language. [English, Russian, older texts of the same search]
export const SEARCHES = [
  ['"Increased Pack Size"', '"увеличение размера групп монстров"'],
  ['"Additional Packs"', '"дополнительных групп"'],
  ['"Ignited Ground"', '"подожженной земли"', '"Burning Ground"'],
  ['"Less Recovery Rate"', '"Скорость восстановления здоровья"'],
  ["Currency", "Валюта"],
  ['"Martial Weapon"', '"Боевое оружие"'],
  ["Jewel", "Самоцвет"],
  ['"Waystone Tier"', '"Уровень путевого камня"'],
  ['"Rarity: Normal"', '"Редкость: Обычный"'],
  ["Trials:", "испытаний:"],
];

const TITLES = [
  ["Map rolling", "Путевые камни"],
  ["Dump sorting", "Разбор вкладки"],
];

export function translateReadyMade(
  widget: StashSearchWidget,
  language: string,
): void {
  const column = language === "ru" ? 1 : 0;
  const translate = (text: string, rows: string[][]) =>
    rows.find((row) => row.includes(text))?.[column] ?? text;

  widget.wmTitle = translate(widget.wmTitle, TITLES);
  for (const entry of widget.entries) {
    entry.text = translate(entry.text, SEARCHES);
  }
}
