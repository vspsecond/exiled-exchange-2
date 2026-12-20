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
export const SIZE = { min: 60, max: 160 };

export interface TimerLook {
  layout: Layout;
  /** one to three lines */
  lines: Part[][];
  /** in percent */
  size: number;
  /** how dark the box is, in percent */
  background: number;
  /** empty: the layout's own colour */
  timeColour: string;
  /** a line that fills up until the average time */
  paceLine: boolean;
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

/** How the timer looked before it could be changed. */
export function defaultLook(): TimerLook {
  return {
    layout: "box",
    lines: arrange(["name", "time", "today", "average"], 3),
    size: 100,
    background: 62,
    timeColour: "",
    paceLine: false,
  };
}

/** Fills in what a config of an older version lacks, and repairs what was
 * changed by hand. */
export function upgradeLook(look: { [key in keyof TimerLook]?: unknown }) {
  const fallback = defaultLook();
  const number = (value: unknown, min: number, max: number, or: number) =>
    typeof value === "number" && value >= min && value <= max
      ? Math.round(value)
      : or;

  if (!LAYOUTS.includes(look.layout as Layout)) look.layout = fallback.layout;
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
  look.size = number(look.size, SIZE.min, SIZE.max, fallback.size);
  look.background = number(look.background, 0, 100, fallback.background);
  if (!Object.values(TIME_COLOURS).includes(look.timeColour as string)) {
    look.timeColour = "";
  }
  look.paceLine = look.paceLine === true;
}
