// @ts-check

import fnv1a from "@sindresorhus/fnv1a";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function makeIndexFiles() {
  const LANGUAGES = [
    "en",
    "ru",
    "cmn-Hant",
    "ko",
    "ja",
    "de",
    "es",
    "pt",
    "fr",
    "th",
  ];

  for (const lang of LANGUAGES) {
    const lineStarts = {
      /** @type{Array<{ hash: number, start: number }>} */
      statsByRef: [],
      /** @type{Array<{ hash: number, start: number }>} */
      matchers: [],
    };

    {
      const ndjson = fs.readFileSync(
        path.join(__dirname, `../../public/data/${lang}/stats.ndjson`),
        { encoding: "utf-8" },
      );
      let start = 0;
      while (start !== ndjson.length) {
        const end = ndjson.indexOf("\n", start);
        /** @type {import('./data/interfaces').StatOrGroup} */
        const statOrGroup = JSON.parse(ndjson.slice(start, end));
        const stats =
          "stats" in statOrGroup ? statOrGroup.stats : [statOrGroup];
        for (const stat of stats) {
          lineStarts.statsByRef.push({
            start,
            hash: Number(fnv1a(stat.ref, { size: 32 })),
          });
          for (const matcher of stat.matchers) {
            // the plain copy and OCR give `string`, the advanced copy `advanced`
            for (const text of [matcher.string, matcher.advanced]) {
              if (!text) continue;
              lineStarts.matchers.push({
                start,
                hash: Number(fnv1a(text, { size: 32 })),
              });
            }
          }
        }
        start = end + 1;
      }
    }

    {
      const indexData = new Uint32Array(lineStarts.statsByRef.length * 2);
      lineStarts.statsByRef.sort((a, b) => a.hash - b.hash);
      for (let i = 0; i < lineStarts.statsByRef.length; i += 1) {
        indexData[i * 2 + 0] = lineStarts.statsByRef[i].hash;
        indexData[i * 2 + 1] = lineStarts.statsByRef[i].start;
      }
      fs.writeFileSync(
        path.join(__dirname, "../../public/data", lang, "stats-ref.index.bin"),
        indexData,
      );
    }

    {
      const indexData = new Uint32Array(lineStarts.matchers.length * 2);
      lineStarts.matchers.sort((a, b) => a.hash - b.hash);
      for (let i = 0; i < lineStarts.matchers.length; i += 1) {
        indexData[i * 2 + 0] = lineStarts.matchers[i].hash;
        indexData[i * 2 + 1] = lineStarts.matchers[i].start;
      }
      fs.writeFileSync(
        path.join(
          __dirname,
          "../../public/data",
          lang,
          "stats-matcher.index.bin",
        ),
        indexData,
      );
    }
  }

  for (const lang of LANGUAGES) {
    /** @type{Array<{ hashName: number, hashRefName: number, start: number }>} */
    let lineStarts;
    // Exile Lens: an item can have two translated names (ru "Ascetic Garb"),
    // the name index needs both, the refName index only the first
    /** @type{typeof lineStarts} */
    let refLineStarts;
    {
      const ndjson = fs.readFileSync(
        path.join(__dirname, `../../public/data/${lang}/items.ndjson`),
        { encoding: "utf-8" },
      );
      let start = 0;
      /** @type{Map<string, typeof lineStarts[number]>} */
      const startsByName = new Map();
      /** @type{typeof startsByName} */
      const startsByRefName = new Map();
      while (start !== ndjson.length) {
        const end = ndjson.indexOf("\n", start);
        /** @type {import('./data/interfaces').BaseType} */
        const item = JSON.parse(ndjson.slice(start, end));
        const refKey = `${item.namespace}::${item.refName}`;
        const key = `${refKey}::${item.name}`;
        if (!startsByName.has(key)) {
          const entry = {
            hashName: Number(
              fnv1a(`${item.namespace}::${item.name}`, { size: 32 }),
            ),
            hashRefName: Number(
              fnv1a(`${item.namespace}::${item.refName}`, { size: 32 }),
            ),
            start: start,
          };
          startsByName.set(key, entry);
          if (!startsByRefName.has(refKey)) startsByRefName.set(refKey, entry);
        }
        start = end + 1;
      }
      lineStarts = Array.from(startsByName.values());
      refLineStarts = Array.from(startsByRefName.values());
    }

    {
      const indexData = new Uint32Array(lineStarts.length * 2);
      lineStarts.sort((a, b) => a.hashName - b.hashName);
      for (let i = 0; i < lineStarts.length; i += 1) {
        indexData[i * 2 + 0] = lineStarts[i].hashName;
        indexData[i * 2 + 1] = lineStarts[i].start;
      }
      fs.writeFileSync(
        path.join(__dirname, "../../public/data", lang, "items-name.index.bin"),
        indexData,
      );
    }

    {
      const indexData = new Uint32Array(refLineStarts.length * 2);
      refLineStarts.sort((a, b) => a.hashRefName - b.hashRefName);
      for (let i = 0; i < refLineStarts.length; i += 1) {
        indexData[i * 2 + 0] = refLineStarts[i].hashRefName;
        indexData[i * 2 + 1] = refLineStarts[i].start;
      }
      fs.writeFileSync(
        path.join(__dirname, "../../public/data", lang, "items-ref.index.bin"),
        indexData,
      );
    }
  }
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  makeIndexFiles();
}
