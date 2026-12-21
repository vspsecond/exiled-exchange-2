import { describe, expect, it } from "vitest";
import type { MapRun } from "@ipc/types";
import en from "../../public/data/en/app_i18n.json";
import ru from "../../public/data/ru/app_i18n.json";
import {
  SAMPLE,
  timerRows,
  timerValues,
  type Values,
} from "@/web/map-timer/map-parts";
import { toHex, toHsv } from "@/web/map-timer/colour";
import {
  ALIGNS,
  arrange,
  BACK_COLOURS,
  BORDERS,
  defaultLook,
  EDGES,
  FONTS,
  LABELS,
  LAYOUTS,
  ownLook,
  PADDINGS,
  PARTS,
  styleName,
  styleOf,
  STYLES,
  TEXT_COLOURS,
  TIME_COLOURS,
  upgradeLook,
  type Part,
  type TimerLook,
} from "@/web/map-timer/widget";

const MINUTE = 60_000;
const at = (text: string) => Date.parse(`${text}Z`);

function run(start: string, minutes: number, more: Partial<MapRun> = {}) {
  const ms = minutes * MINUTE;
  return {
    ...{ start: at(start), end: at(start) + ms, id: "MapFlotsam", ms },
    ...{ name: "Flotsam", level: 80, rest: 0, afk: 0, deaths: 0, ups: 0 },
    reached: 0,
    ...more,
  } satisfies MapRun;
}

const MESA = { id: "MapMesa", name: "Mesa" };
const PLAYED = [
  run("2026-12-19T22:00", 3, MESA),
  // the session starts after a night's break
  run("2026-12-20T08:00", 4, { rest: 2 * MINUTE }),
  run("2026-12-20T08:10", 6, { ...MESA, rest: MINUTE, deaths: 1 }),
  run("2026-12-20T08:20", 2, { ups: 1 }),
];
const NOW = at("2026-12-20T09:30");
const IN_FLOTSAM = run("2026-12-20T09:00", 2.5, { deaths: 1 });

// every part in every line: none, all in one, each alone, and spread
const PART_SETS: Part[][] = [
  [],
  [...PARTS],
  ...PARTS.map((part) => [part]),
  ["name", "time", "today", "average"],
  ["pace", "deaths", "time"],
];
const LOOKS = LAYOUTS.flatMap((layout) =>
  [1, 2, 3].flatMap((count) =>
    PART_SETS.map((parts) => ({ layout, lines: arrange(parts, count) })),
  ),
);

/** What 0.18.0 did not know: empty is the layout's own, as it drew it. */
const SINCE_0_19 = {
  textColour: "",
  backColour: "",
  paceColours: false,
  font: "",
  timeSize: 100,
  labels: "words",
  edge: "",
  align: "",
  border: "",
  borderColour: "",
  radius: null,
  padding: "normal",
  opacity: 100,
  paceLineColour: "",
  paceLineTop: false,
};

describe("the timer's look", () => {
  it("is the first version's for a config without one", () => {
    const old: Partial<TimerLook> = {};
    upgradeLook(old);
    expect(old).toEqual({
      layout: "box",
      lines: [["name"], ["time"], ["today", "average"]],
      size: 100,
      background: 62,
      timeColour: "",
      paceLine: false,
      ...SINCE_0_19,
    });
    expect(old).toEqual(defaultLook());
  });

  it("stays the same for a config of 0.18.0", () => {
    const saved = {
      layout: "plain",
      lines: [["time", "deaths"], ["name"]],
      size: 60,
      background: 100,
      timeColour: TIME_COLOURS.blue,
      paceLine: true,
    };
    const look = structuredClone(saved);
    upgradeLook(look);
    expect(look).toEqual({ ...saved, ...SINCE_0_19 });
  });

  it("keeps what the player chose", () => {
    const chosen: TimerLook = {
      layout: "big",
      lines: [["pace", "time"], []],
      size: 130,
      background: 0,
      timeColour: "#12ab9f",
      paceLine: true,
      textColour: TEXT_COLOURS.violet,
      backColour: BACK_COLOURS.dark_blue,
      paceColours: true,
      font: "mono",
      timeSize: 200,
      labels: "icons",
      edge: "outline",
      align: "right",
      border: "double",
      borderColour: "#8a6d3b",
      radius: 0,
      padding: "roomy",
      opacity: 20,
      paceLineColour: "#ffffff",
      paceLineTop: true,
    };
    const look = structuredClone(chosen);
    upgradeLook(look);
    expect(look).toEqual(chosen);
  });

  it.each([
    ["an unknown layout", { layout: "round" }, { layout: "box" }],
    [
      "unknown, repeated and too many lines",
      { lines: [["time", "gold"], ["time", "name"], ["level"], ["deaths"]] },
      { lines: [["time"], ["name"], ["level"]] },
    ],
    ["no lines", { lines: [] }, { lines: defaultLook().lines }],
    [
      "lines that are not lists",
      { lines: "time" },
      { lines: defaultLook().lines },
    ],
    ["a size out of range", { size: 500 }, { size: 100 }],
    ["a background out of range", { background: -5 }, { background: 62 }],
    ["an unknown colour", { timeColour: "red" }, { timeColour: "" }],
    [
      "a colour in capitals",
      { timeColour: "#FF00AA" },
      { timeColour: "#ff00aa" },
    ],
    [
      "colours that are none",
      { textColour: "#fff", backColour: 7, borderColour: "url(x)" },
      {},
    ],
    ["a colour of the pace line", { paceLineColour: "#12345g" }, {}],
    ["a pace line that is no yes or no", { paceLine: 1 }, { paceLine: false }],
    ["other yes or no fields", { paceColours: "yes", paceLineTop: null }, {}],
    ["numbers out of range", { timeSize: 10, radius: 99, opacity: 0 }, {}],
    ["no numbers", { timeSize: "100", radius: "8", opacity: NaN }, {}],
    [
      "unknown choices",
      { font: "Comic", labels: 1, edge: "glow", align: "top" },
      {},
    ],
    ["an unknown frame", { border: "dotted", padding: "huge" }, {}],
  ])("is repaired: %s", (_, broken, repaired) => {
    const look: Record<string, unknown> = { ...defaultLook(), ...broken };
    upgradeLook(look);
    expect(look).toEqual({ ...defaultLook(), ...repaired });
  });

  it.each(
    [1, 2, 3].flatMap((count) => PART_SETS.map((parts) => [count, parts])),
  )("puts the parts in %i lines: %j", (count, parts) => {
    const lines = arrange(parts as Part[], count as number);
    expect(lines).toHaveLength(count as number);
    expect(lines.flat().sort()).toEqual([...(parts as Part[])].sort());
  });

  it.each(LAYOUTS)("has an own value for what is empty: %s", (layout) => {
    expect(Object.keys(FONTS)).toContain(ownLook(layout, "font"));
    expect(EDGES).toContain(ownLook(layout, "edge"));
    expect(ALIGNS).toContain(ownLook(layout, "align"));
    expect(BORDERS).toContain(ownLook(layout, "border"));
  });

  it("gets back to the first version's lines", () => {
    let lines = defaultLook().lines;
    for (const count of [2, 1, 3, 1, 2, 3]) {
      lines = arrange(lines.flat(), count);
    }
    expect(lines).toEqual(defaultLook().lines);
    expect(arrange(lines.flat(), 2)).toEqual([
      ["time"],
      ["name", "today", "average"],
    ]);
    expect(arrange(lines.flat(), 1)).toEqual([
      ["name", "time", "today", "average"],
    ]);
  });
});

describe("the ready-made styles", () => {
  const names = Object.keys(STYLES);

  it("start with the first version's", () => {
    expect(names.length).toBeGreaterThanOrEqual(7);
    expect(defaultLook()).toMatchObject(styleOf(names[0]));
    expect(styleName(defaultLook())).toBe(names[0]);
  });

  it.each(names)("can be saved and recognised: %s", (name) => {
    const look = { ...defaultLook(), ...styleOf(name), size: 130 };
    const saved = structuredClone(look);
    upgradeLook(saved);
    expect(saved).toEqual(look);
    expect(styleName(look)).toBe(name);
    expect(styleName({ ...look, opacity: 45 })).toBeUndefined();
  });
});

describe("a colour", () => {
  it.each([
    ...Object.values(TEXT_COLOURS),
    ...Object.values(BACK_COLOURS),
    ...["#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#7f7f80"],
    ...["#ff00fe", "#00fffe", "#fffe00", "#010203"],
  ])("is the same after the picker: %s", (colour) => {
    expect(toHex(toHsv(colour))).toBe(colour);
  });
});

describe("the lines on the screen", () => {
  const ALL: Values = { ...SAMPLE, name: "Flotsam" };

  it.each(LOOKS)("show each part once: $layout, $lines", (look) => {
    const { aside, lines } = timerRows(look, ALL);
    const shown = [aside, ...lines.flat()].filter(Boolean).map((s) => s!.part);
    const chosen = look.lines.flat();
    expect(shown.sort()).toEqual(
      (chosen.length ? [...chosen] : ["time"]).sort(),
    );
    expect(lines.every((line) => line.length)).toBe(true);
    for (const s of [aside, ...lines.flat()]) {
      if (s) expect(s.value).toBe(ALL[s.part]);
    }
    // "big" draws the time on the left
    if (look.layout === "big" && shown.includes("time")) {
      expect(aside?.part).toBe("time");
    } else {
      expect(aside).toBeUndefined();
    }
  });

  it.each(LOOKS)("leave out what has no value: $layout, $lines", (look) => {
    const few: Values = { time: "0:12", name: "Mesa", deaths: "0" };
    const { aside, lines } = timerRows(look, few);
    const shown = [aside, ...lines.flat()].filter(Boolean).map((s) => s!.part);
    const expected = look.lines.flat().filter((part) => part in few);
    expect(shown.sort()).toEqual(
      (expected.length ? expected : ["time"]).sort(),
    );
  });
});

describe("the parts of the timer", () => {
  it("count the session, today and the same map", () => {
    const { values, share } = timerValues(
      IN_FLOTSAM,
      true,
      PLAYED,
      NOW,
      "Flotsam",
    );
    expect(values).toEqual({
      time: "2:30",
      name: "Flotsam",
      level: "80",
      today: "3",
      average: "4:00",
      // Flotsam took 4 and 2 minutes
      pace: "-0:30",
      best: "2:00",
      // 3 maps in 12 minutes, 3 in hideouts
      perHour: "12",
      session: "3",
      deaths: "1",
      ups: "1",
      hideout: "3:00",
    } satisfies Required<Values>);
    expect(share).toBeCloseTo(2.5 / 3);
  });

  it("compare a new map with today's average", () => {
    const strand = {
      ...IN_FLOTSAM,
      id: "MapStrand",
      name: "Strand",
      ms: 5 * MINUTE,
    };
    const { values, share } = timerValues(strand, true, PLAYED, NOW, "Strand");
    expect(values).toMatchObject({ pace: "+1:00", best: undefined });
    expect(share).toBe(5 / 4);
  });

  it("count the map the player just left", () => {
    const { values } = timerValues(
      IN_FLOTSAM,
      false,
      [...PLAYED, IN_FLOTSAM],
      NOW,
      "Flotsam",
    );
    expect(values).toMatchObject({
      today: "4",
      average: "3:37",
      pace: "-0:30",
      session: "4",
    });
  });

  it("show only the map at the first map", () => {
    const lab = { ...IN_FLOTSAM, id: "Labyrinth", name: "", level: 0 };
    const { values, share } = timerValues(lab, true, [], NOW, "Labyrinth");
    expect(
      Object.fromEntries(Object.entries(values).filter(([, v]) => v != null)),
    ).toEqual({
      time: "2:30",
      name: "Labyrinth",
      deaths: "1",
      ups: "0",
    });
    expect(share).toBeUndefined();
  });

  it("have a sample for the settings", () => {
    expect(Object.keys(SAMPLE).sort()).toEqual(
      PARTS.filter((part) => part !== "name").sort(),
    );
  });
});

describe("the timer's texts", () => {
  type Texts = Record<string, string>;
  const texts = { en: en.map_timer as Texts, ru: ru.map_timer as Texts };

  it.each(["en", "ru"] as const)("name every part in %s", (lang) => {
    const t = texts[lang];
    for (const part of PARTS) {
      expect(t[`part_${part}`], part).toBeTruthy();
      expect(t[`label_${part}`], part).toBeTruthy();
      expect(t[`phrase_${part}`], part).toContain("{0}");
    }
    const choices = {
      ...{ layout: LAYOUTS, font: Object.keys(FONTS), labels: LABELS },
      ...{ edge: EDGES, align: ALIGNS, border: BORDERS, padding: PADDINGS },
    };
    for (const [setting, values] of Object.entries(choices)) {
      for (const value of values) {
        expect(t[`choice_${setting}_${value}`], value).toBeTruthy();
      }
    }
    for (const colour of Object.keys({ ...TEXT_COLOURS, ...BACK_COLOURS })) {
      expect(t[`colour_${colour}`], colour).toBeTruthy();
    }
    for (const style of Object.keys(STYLES)) {
      expect(t[`style_${style}`], style).toBeTruthy();
    }
    // vue-i18n reads | as plural forms and @ as a link
    const used = Object.values(t).filter((text) => /[|@]/.test(text));
    expect(used).toEqual([]);
  });
});
