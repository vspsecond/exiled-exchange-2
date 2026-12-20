import type { MapRun } from "@ipc/types";

export const PERIODS = ["session", "today", "week", "month", "all"] as const;
export type Period = (typeof PERIODS)[number];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A run's times are the player's clock written as if it were UTC. */
export function localNow() {
  const now = new Date();
  return now.getTime() - now.getTimezoneOffset() * 60_000;
}

/** `runs` from the oldest to the newest, also in the result. */
export function runsOf(runs: MapRun[], period: Period, now: number): MapRun[] {
  if (period === "all") return runs;
  if (period === "session") {
    let first = runs.length - 1;
    while (first > 0) {
      const { end, rest, afk } = runs[first - 1];
      // a pause of an hour, outside the game
      if (runs[first].start - (end + rest + afk) > HOUR) break;
      first -= 1;
    }
    return runs.slice(Math.max(first, 0));
  }
  const today = Math.floor(now / DAY) * DAY;
  const days = { today: 1, week: 7, month: 30 }[period];
  return runs.filter((run) => run.start >= today - (days - 1) * DAY);
}

const sum = (runs: MapRun[], key: "ms" | "rest" | "afk" | "deaths" | "ups") =>
  runs.reduce((total, run) => total + run[key], 0);

export function summary(runs: MapRun[]) {
  const inMaps = sum(runs, "ms");
  const inHideout = sum(runs, "rest");
  return {
    count: runs.length,
    average: runs.length ? inMaps / runs.length : 0,
    perHour: inMaps ? runs.length / ((inMaps + inHideout) / HOUR) : 0,
    inMaps,
    inHideout,
    afk: sum(runs, "afk"),
    deaths: sum(runs, "deaths"),
    levelUps: sum(runs, "ups"),
    level: runs.findLast((run) => run.reached)?.reached ?? 0,
  };
}

/** The map played most comes first. */
export function byMap(runs: MapRun[]) {
  const groups = new Map<string, MapRun[]>();
  for (const run of runs) {
    const key = run.name || run.id;
    const group = groups.get(key);
    if (group) group.push(run);
    else groups.set(key, [run]);
  }
  return Array.from(groups.values(), (group) => ({
    run: group[group.length - 1],
    count: group.length,
    average: sum(group, "ms") / group.length,
    best: Math.min(...group.map((run) => run.ms)),
    total: sum(group, "ms"),
    deaths: sum(group, "deaths"),
  })).sort((a, b) => b.count - a.count || b.total - a.total);
}

/** 4:05, 1:04:05 */
export function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes}:${two(seconds % 60)}`
    : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`;
}
