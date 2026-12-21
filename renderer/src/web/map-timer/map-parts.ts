import type { MapRun } from "@ipc/types";
import { clock, runsOf, summary } from "./map-stats";
import type { Part, TimerLook } from "./widget";

/** What each part shows; none when there is nothing to show yet. */
export type Values = { [part in Part]?: string };

export interface Shown {
  part: Part;
  value: string;
}

/** The pace: -0:24 when faster than the average, +0:24 when slower. */
export function signed(ms: number): string {
  return (ms < 0 ? "-" : "+") + clock(Math.abs(ms));
}

/**
 * @param current the map the player is in or just left
 * @param finished from the oldest to the newest; with `current` when it is
 *   not `running`
 * @param now as `localNow()`
 * @returns the values and how much of the average time has passed
 */
export function timerValues(
  current: MapRun,
  running: boolean,
  finished: MapRun[],
  now: number,
  name: string,
): { values: Values; share?: number } {
  const before = finished.filter((run) => run.start !== current.start);
  const today = summary(runsOf(finished, "today", now));
  const session = runsOf([...before, current], "session", now);
  const done = summary(running ? session.slice(0, -1) : session);
  const all = summary(session);
  const key = (run: MapRun) => run.name || run.id;
  const same = before.filter((run) => key(run) === key(current));
  // a map played for the first time: today's average
  const average = same.length
    ? summary(same).average
    : summary(runsOf(before, "today", now)).average;

  const values: Values = {
    time: clock(current.ms),
    name,
    level: current.level ? String(current.level) : undefined,
    today: today.count ? String(today.count) : undefined,
    average: today.count ? clock(today.average) : undefined,
    pace: average ? signed(current.ms - average) : undefined,
    best: same.length
      ? clock(Math.min(...same.map((run) => run.ms)))
      : undefined,
    perHour: done.perHour
      ? String(Math.round(done.perHour * 10) / 10)
      : undefined,
    session: done.count ? String(done.count) : undefined,
    deaths: String(current.deaths),
    ups: String(all.levelUps),
    hideout: all.inHideout ? clock(all.inHideout) : undefined,
  };
  return { values, share: average ? current.ms / average : undefined };
}

/** What the settings show while no map is played. */
export const SAMPLE: Required<Omit<Values, "name">> = {
  time: "2:41",
  level: "81",
  today: "12",
  average: "3:05",
  pace: "-0:24",
  best: "1:58",
  perHour: "14",
  session: "5",
  deaths: "1",
  ups: "0",
  hideout: "0:41",
};

/** Drawn instead of the words. */
export const PART_ICONS: Record<Part, string> = {
  time: "fa-clock",
  name: "fa-map",
  level: "fa-layer-group",
  today: "fa-calendar-day",
  average: "fa-chart-simple",
  pace: "fa-bolt",
  best: "fa-trophy",
  perHour: "fa-gauge-high",
  session: "fa-flag-checkered",
  deaths: "fa-skull",
  ups: "fa-arrow-up",
  hideout: "fa-house",
};

/** The lines as they are drawn; "big" draws the time on their left. */
export function timerRows(
  look: Pick<TimerLook, "layout" | "lines">,
  values: Values,
): { aside?: Shown; lines: Shown[][] } {
  const shown = (part: Part) => ({ part, value: values[part]! });
  let lines = look.lines.map((line) =>
    line.filter((part) => values[part] != null).map(shown),
  );
  let aside: Shown | undefined;
  if (look.layout === "big") {
    aside = lines.flat().find(({ part }) => part === "time");
    lines = lines.map((line) => line.filter(({ part }) => part !== "time"));
  }
  lines = lines.filter((line) => line.length);
  // nothing chosen: at least the time
  if (!aside && !lines.length && values.time != null) {
    if (look.layout === "big") aside = shown("time");
    else lines = [[shown("time")]];
  }
  return { aside, lines };
}
