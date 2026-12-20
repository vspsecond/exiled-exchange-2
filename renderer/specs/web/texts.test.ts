import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import en from "../../public/data/en/app_i18n.json";
import ru from "../../public/data/ru/app_i18n.json";

const SRC = path.resolve(__dirname, "../../src");
const SOURCES = fs
  .readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(vue|ts)$/.test(file))
  .map((file) => ({
    file,
    code: fs
      .readFileSync(path.join(SRC, file), "utf8")
      .replace(/<!--[\s\S]*?-->/g, ""),
  }));
// the name of a realm that only Taiwan has
const NAMES = ["Hotcool"];

type Texts = { [key: string]: string | Texts };
const find = (texts: Texts, key: string) =>
  texts[key] ??
  key
    .split(".")
    .reduce<string | Texts | undefined>(
      (at, part) => (typeof at === "object" ? at[part] : undefined),
      texts,
    );

// t("a.key"), and t(":key") in a file with useI18nNs("namespace")
const used = new Map<string, string>();
for (const { file, code } of SOURCES) {
  const namespace = /useI18nNs\(\s*["'](\w+)["']/.exec(code)?.[1];
  for (const [, key] of code.matchAll(
    /(?:\bt\(\s*|keypath=)["'`]([^"'`$]+)["'`]/g,
  )) {
    used.set(key.startsWith(":") ? `${namespace}.${key.slice(1)}` : key, file);
  }
}

// t(`a.group_${name}`), and keys chosen at run time: hidden = "a.key"
const allCode = SOURCES.map(({ code }) => code).join("\n");
const groups = Array.from(
  allCode.matchAll(/\bt\(\s*`(:?[a-z][\w.]*)\$\{/g),
  ([, group]) => group,
  // every text of an item, also the ones the app does not use
).filter((group) => group !== "item.");
const leaves = (texts: Texts, path = ""): string[] =>
  Object.entries(texts).flatMap(([key, text]) =>
    typeof text === "string" ? [path + key] : leaves(text, `${path}${key}.`),
  );

describe("the app's own texts", () => {
  it("exist in English and Russian", () => {
    expect(used.size).toBeGreaterThan(200);
    const missing = Array.from(used, ([key, file]) => {
      // an English text can be its own key: t("Add")
      const languages = [
        !find(en, key) && /^[\w.]+\.\w+$/.test(key) && "en",
        !find(ru, key) && !NAMES.includes(key) && "ru",
      ].filter(Boolean);
      return languages.length ? `${key} (${file}): ${languages}` : "";
    });
    expect(missing.filter(Boolean)).toEqual([]);
  });

  it("exist in Russian when the app picks them at run time", () => {
    expect(groups.length).toBeGreaterThan(5);
    const chosen = leaves(en).filter(
      (key) =>
        groups.some((group) =>
          group.startsWith(":")
            ? key.split(".").slice(1).join(".").startsWith(group.slice(1))
            : key.startsWith(group),
        ) || allCode.includes(`"${key}"`),
    );
    expect(chosen.length).toBeGreaterThan(100);
    expect(chosen.filter((key) => !find(ru, key))).toEqual([]);
  });
});
