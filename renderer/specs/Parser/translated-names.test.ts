import fs from "fs";
import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { BaseType, init } from "@/assets/data";
import { parseClipboard } from "@/parser";

const IrradiatedTabletRu = `Класс предмета: Плитки
Редкость: Редкий
Тревожные странники
Заражённая плитка
--------
Уровень предмета: 80
--------
{ Собственное свойство }
Добавляет Заражение на карту
Осталось зарядов - 10
--------
{ Префикс "Плодящаяся" (Уровень: 1) }
7(5-7)% увеличение размера групп монстров на карте
{ Префикс "Заполонённая" (Уровень: 1) }
33(25-35)% увеличение количества редких монстров на карте
{ Суффикс "алтарей" (Уровень: 1) }
На карте с увеличенным на 90(70-100)% шансом можно встретить алтари
{ Суффикс "антиквара" (Уровень: 1) }
На карте можно встретить дополнительный ларец
--------
Можно использовать в личной Машине картоходца для добавления свойств на карту.
`;

describe("Russian item names", () => {
  beforeEach(async () => {
    setupTests();
    await init("ru");
  });

  it("keeps a base name that starts like a blighted map", () => {
    const item = parseClipboard(IrradiatedTabletRu)._unsafeUnwrap();
    expect(item.info.refName).toBe("Irradiated Tablet");
    expect(item.unknownModifiers).toEqual([]);
    expect(item.statsByType).toHaveLength(5);
  });

  it("finds every base by its name", () => {
    const bases = fs
      .readFileSync("public/data/ru/items.ndjson", "utf-8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as BaseType)
      .filter((i) => i.namespace === "ITEM" && i.craftable);
    const missed = bases.filter((base) => {
      const item = parseClipboard(
        `Класс предмета: X\nРедкость: Редкий\nИмя\n${base.name}\n--------\nУровень предмета: 80\n`,
      );
      // two bases can share a name, the trade search uses the name too
      return item.isErr() || item.value.info.name !== base.name;
    });
    expect(missed.map((i) => i.name)).toEqual([]);
  });
});
