import type { Anchor, Widget } from "../overlay/widgets.js";

export const LAYOUTS = ["box", "plain", "big"] as const;
export type Layout = (typeof LAYOUTS)[number];

/** What the timer can show, each at most once. */
export const PARTS = [
  "time",
  "name",
  "level",
  "today",
  "average",
  "pace",
  "best",
  "perHour",
  "session",
  "deaths",
  "ups",
  "hideout",
] as const;
export type Part = (typeof PARTS)[number];

export const TIME_COLOURS = {
  white: "#e8eaed",
  gold: "#e2b866",
  green: "#4ade80",
  blue: "#7dd3fc",
};
export const TEXT_COLOURS = {
  ...TIME_COLOURS,
  orange: "#fb923c",
  red: "#f87171",
  violet: "#c4b5fd",
  grey: "#a4abb6",
};
export const BACK_COLOURS = {
  black: "#0c0e12",
  brown: "#1c140a",
  dark_blue: "#0a1a2b",
  dark_green: "#0b1f17",
  dark_red: "#2a0d10",
  dark_violet: "#1a1030",
};

/** Only fonts of Windows, and Exo 2, which the app brings along. */
export const FONTS = {
  ui: "var(--el-font)",
  game: "Exo2, var(--el-font)",
  serif: '"Palatino Linotype", "Book Antiqua", Georgia, serif',
  narrow: 'Bahnschrift, "Arial Narrow", var(--el-font)',
  mono: '"Cascadia Mono", Consolas, monospace',
};
export type Font = keyof typeof FONTS;

export const EDGES = ["none", "shadow", "outline"] as const;
export const ALIGNS = ["justify", "left", "center", "right"] as const;
export const LABELS = ["words", "icons", "none"] as const;
export const BORDERS = ["none", "thin", "thick", "double"] as const;
export const PADDINGS = ["compact", "normal", "roomy"] as const;

export const SIZE = { min: 50, max: 200 };
export const TIME_SIZE = { min: 60, max: 200 };
export const RADIUS = { min: 0, max: 24 };
export const OPACITY = { min: 20, max: 100 };

/** Empty (`""`, `null`): the layout's own, see `ownLook`. */
export interface TimerLook {
  layout: Layout;
  /** one to three lines */
  lines: Part[][];
  /** in percent */
  size: number;
  /** how dark the box is, in percent */
  background: number;
  timeColour: string;
  /** a line that fills up until the average time */
  paceLine: boolean;
  textColour: string;
  /** plain text: empty for no box */
  backColour: string;
  /** the time is green while faster than the average, then red */
  paceColours: boolean;
  font: Font | "";
  /** of the time, next to the other text, in percent */
  timeSize: number;
  labels: (typeof LABELS)[number];
  edge: (typeof EDGES)[number] | "";
  /** "justify": plain text in two columns */
  align: (typeof ALIGNS)[number] | "";
  border: (typeof BORDERS)[number] | "";
  borderColour: string;
  /** of the corners, in pixels */
  radius: number | null;
  padding: (typeof PADDINGS)[number];
  /** of the whole timer, in percent */
  opacity: number;
  paceLineColour: string;
  paceLineTop: boolean;
}

/** What a layout looks like by itself. */
const OWN = {
  box: {
    ...{ font: "ui", edge: "none", align: "center", border: "thin" },
    ...{ radius: 8, timeColour: TEXT_COLOURS.white },
    ...{ textColour: TEXT_COLOURS.grey, backColour: BACK_COLOURS.black },
  },
  plain: {
    ...{ font: "game", edge: "shadow", align: "justify", border: "none" },
    ...{ radius: 8, timeColour: TEXT_COLOURS.white },
    ...{ textColour: "#f1ede4", backColour: "" },
  },
  big: {
    ...{ font: "ui", edge: "none", align: "left", border: "none" },
    ...{ radius: 6, timeColour: TEXT_COLOURS.gold },
    ...{ textColour: TEXT_COLOURS.grey, backColour: BACK_COLOURS.black },
  },
} satisfies Record<Layout, Partial<TimerLook>>;
export type OwnKey = keyof (typeof OWN)["box"];

/** What an empty field of the look stands for. */
export function ownLook<K extends OwnKey>(layout: Layout, key: K) {
  return OWN[layout][key] as Exclude<TimerLook[K], "" | null>;
}

export interface MapTimerWidget extends Widget, TimerLook {
  anchor: Anchor;
  /** reads the game's log file; the timer is on the screen with `wmWants` */
  enabled: boolean;
  /** the player dragged it somewhere else */
  moved: boolean;
}

/** Left of the mana globe, above the skills. The game scales its interface
 * with the height of the window only. */
export function defaultAnchor(size: { width: number; height: number }): Anchor {
  return {
    pos: "bc",
    x: Math.max(50, 100 - (32.6 * size.height) / size.width),
    y: 85.5,
  };
}

/** Where the parts go with each number of lines. */
const PLACES: Part[][][] = [
  [["name", "time", "today"]],
  [["time"], ["name", "today"]],
  [["name"], ["time"], ["today", "average"]],
];

/** The same parts in `count` lines, each in its usual place; the parts
 * without one go to the last line. */
export function arrange(parts: Part[], count: number): Part[][] {
  const lines = PLACES[count - 1].map((line) =>
    line.filter((part) => parts.includes(part)),
  );
  const placed = lines.flat();
  lines[count - 1].push(...parts.filter((part) => !placed.includes(part)));
  return lines;
}

/** Everything of a look but the size and what the lines show. */
export type TimerStyle = Omit<TimerLook, "size" | "lines">;

const FIRST_STYLE: TimerStyle = {
  layout: "box",
  background: 62,
  timeColour: "",
  paceLine: false,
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

/** Ready-made styles: what differs from the first one. */
export const STYLES: Record<string, Partial<TimerStyle>> = {
  classic: {},
  text: { layout: "plain", labels: "none", align: "center", timeSize: 130 },
  gold: {
    layout: "big",
    background: 80,
    backColour: "#17120a",
    textColour: "#cdbb94",
    font: "narrow",
    timeSize: 130,
  },
  game: {
    background: 88,
    backColour: "#14100a",
    timeColour: "#ecd9a8",
    textColour: "#a8926c",
    font: "serif",
    border: "double",
    borderColour: "#8a6d3b",
    radius: 2,
  },
  bar: {
    background: 75,
    timeSize: 90,
    labels: "icons",
    radius: 20,
    padding: "compact",
  },
  outline: {
    background: 0,
    textColour: TEXT_COLOURS.white,
    font: "narrow",
    timeSize: 140,
    edge: "outline",
    border: "none",
  },
  pace: {
    background: 72,
    font: "mono",
    paceColours: true,
    paceLine: true,
    paceLineTop: true,
    radius: 4,
  },
  ice: {
    layout: "big",
    background: 70,
    backColour: "#0a1a2b",
    timeColour: TEXT_COLOURS.blue,
    textColour: "#9fb6cc",
    font: "game",
    align: "center",
    border: "thin",
    borderColour: "#2f6d94",
    radius: 14,
  },
};

/** The number of lines a style needs to look right. */
export const STYLE_LINES: Record<string, number | undefined> = { bar: 1 };

export function styleOf(name: string): TimerStyle {
  return { ...FIRST_STYLE, ...STYLES[name] };
}

/** The ready-made style the timer has now. */
export function styleName(look: TimerLook): string | undefined {
  return Object.keys(STYLES).find((name) =>
    Object.entries(styleOf(name)).every(
      ([key, value]) => look[key as keyof TimerStyle] === value,
    ),
  );
}

/** How the timer looked before it could be changed. */
export function defaultLook(): TimerLook {
  return {
    ...FIRST_STYLE,
    lines: arrange(["name", "time", "today", "average"], 3),
    size: 100,
  };
}

/** Fills in what a config of an older version lacks, and repairs what was
 * changed by hand. */
export function upgradeLook(look: { [key in keyof TimerLook]?: unknown }) {
  const fallback = defaultLook();
  const number = (key: keyof TimerLook, { min = 0, max = 100 } = {}) => {
    const value = look[key];
    look[key] =
      typeof value === "number" && value >= min && value <= max
        ? Math.round(value)
        : fallback[key];
  };
  const oneOf = (key: keyof TimerLook, values: readonly unknown[]) => {
    if (!values.includes(look[key])) look[key] = fallback[key];
  };
  const colour = (key: keyof TimerLook) => {
    const value = look[key];
    look[key] =
      typeof value === "string" && isColour(value) ? value.toLowerCase() : "";
  };

  const seen = new Set<unknown>();
  const lines = (Array.isArray(look.lines) ? look.lines.slice(0, 3) : []).map(
    (line: unknown) =>
      (Array.isArray(line) ? line : []).filter(
        (part) =>
          (PARTS as readonly unknown[]).includes(part) &&
          !seen.has(part) &&
          Boolean(seen.add(part)),
      ),
  );
  // empty lines are kept: the timer then shows the time
  look.lines = lines.length ? lines : fallback.lines;

  number("size", SIZE);
  number("background");
  number("timeSize", TIME_SIZE);
  number("radius", RADIUS);
  number("opacity", OPACITY);
  oneOf("layout", LAYOUTS);
  oneOf("font", Object.keys(FONTS));
  oneOf("labels", LABELS);
  oneOf("edge", EDGES);
  oneOf("align", ALIGNS);
  oneOf("border", BORDERS);
  oneOf("padding", PADDINGS);
  colour("timeColour");
  colour("textColour");
  colour("backColour");
  colour("borderColour");
  colour("paceLineColour");
  look.paceLine = look.paceLine === true;
  look.paceColours = look.paceColours === true;
  look.paceLineTop = look.paceLineTop === true;
}

export function isColour(text: string) {
  return /^#[0-9a-f]{6}$/i.test(text);
}
