import { beforeEach, describe, expect, it } from "vitest";
import { createTestModInfo } from "./mods";
import { parseModInfoLine, parseModType } from "@/parser/advanced-mod-desc";
import { setupTests } from "@specs/vitest.setup";
import { CLIENT_STRINGS as _$, init } from "@/assets/data";
import { ModifierType } from "@/parser/modifiers";
import { parseClipboard } from "@/parser";
import { AppConfig } from "@/web/Config";

describe("parseModType", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each(createTestModInfo())("%#. Parses mod type", (mod) => {
    const { modType } = parseModType(mod.rawText.split("\n"));

    const allowed: Partial<Record<ModifierType, ModifierType[]>> = {
      [ModifierType.Implicit]: [ModifierType.Explicit, ModifierType.Implicit],
      [ModifierType.Fractured]: [ModifierType.Explicit, ModifierType.Fractured],
      [ModifierType.Desecrated]: [
        ModifierType.Explicit,
        ModifierType.Desecrated,
      ],
      [ModifierType.Crafted]: [ModifierType.Explicit, ModifierType.Crafted],
    };

    const valid = allowed[mod.type];
    if (valid) expect(valid).toContain(modType);
    else expect(modType).toBe(mod.type);
  });
});

describe("parseModInfoLine", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each(createTestModInfo())("%#. Parses mod type %s", (mod) => {
    const { modType, lines } = parseModType(mod.rawText.split("\n"));
    const modInfo = parseModInfoLine(lines[0], modType);

    expect(modInfo.type).toBe(mod.type);
  });

  it.each(createTestModInfo())("%#. Parses generation %s", (mod) => {
    const { modType, lines } = parseModType(mod.rawText.split("\n"));
    const modInfo = parseModInfoLine(lines[0], modType);

    expect(modInfo.generation).toBe(mod.generation);
  });

  it.each(createTestModInfo())("%#. Parses name %s", (mod) => {
    const { modType, lines } = parseModType(mod.rawText.split("\n"));
    const modInfo = parseModInfoLine(lines[0], modType);

    expect(modInfo.name).toBe(mod.name);
  });

  it.each(createTestModInfo())("%#. Parses tags %s", (mod) => {
    const { modType, lines } = parseModType(mod.rawText.split("\n"));
    const modInfo = parseModInfoLine(lines[0], modType);

    expect(modInfo.tags).toEqual(mod.tags);
  });

  it.each(createTestModInfo())("%#. Parses tier %s", (mod) => {
    const { modType, lines } = parseModType(mod.rawText.split("\n"));
    const modInfo = parseModInfoLine(lines[0], modType);

    expect(modInfo.tier).toBe(mod.tier);
  });
});

describe("Fractured, desecrated and crafted in other languages", () => {
  const useLanguage = async (lang: string) => {
    setupTests();
    (AppConfig() as { language: string }).language = lang;
    await init(lang);
  };

  // the Thai game writes the word after the name
  const ThaiAmulet = `ชนิดไอเทม: สร้อย
ความหายาก: แรร์
Empyrean Idol
Stellar Amulet
--------
{ ม็อดพรีฟิกซ์ "Spectre's" แตกร้าว (อันดับ: 5) — การหลบหลีก }
เพิ่มอัตราการหลบหลีก 23(21-26)%
{ ม็อดพรีฟิกซ์ "Protective" (อันดับ: 7) — โล่พลังงาน }
เพิ่มโล่พลังงานสูงสุด 11(10-14)%
{ ม็อดซัฟฟิกซ์ "of Disaster" สามานย์ (อันดับ: 4) — คริติคอล }
เพิ่มโอกาสปะทะคริติคอล 24(20-24)%
--------
ไอเทมแตกร้าว
`;

  it("reads a Thai item", async () => {
    await useLanguage("th");
    const item = parseClipboard(ThaiAmulet)._unsafeUnwrap();
    expect(item.isFractured).toBe(true);
    expect(
      item.newMods.map(({ info }) => [info.type, info.name, info.tier]),
    ).toEqual([
      [ModifierType.Fractured, "Spectre's", 5],
      [ModifierType.Explicit, "Protective", 7],
      [ModifierType.Desecrated, "of Disaster", 4],
    ]);
  });

  it.each(["en", "ru", "cmn-Hant", "ko", "ja", "de", "es", "pt", "th"])(
    "%s: the word can stand before or after the name",
    async (lang) => {
      await useLanguage(lang);
      const words = {
        [_$.FRACTURED_MODIFIER]: ModifierType.Fractured,
        [_$.DESECRATED_MODIFIER]: ModifierType.Desecrated,
        [_$.CRAFTED_MODIFIER]: ModifierType.Crafted,
      };
      for (const [word, type] of Object.entries(words)) {
        for (const line of [
          `{ ${word} ${_$.SUFFIX_MODIFIER} "X" }`,
          `{ ${_$.SUFFIX_MODIFIER} "X" ${word} }`,
        ]) {
          expect(parseModInfoLine(line, ModifierType.Explicit)).toMatchObject({
            type,
            generation: "suffix",
            name: "X",
          });
        }
      }
    },
  );
});
