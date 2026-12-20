import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IpcEvent, MapRun } from "@ipc/types";
import { Host } from "@/web/background/IPC";
import { byMap, clock, runsOf, summary } from "@/web/map-timer/map-stats";
import { useMapTimer } from "@/web/map-timer/map-timer";
import { defaultAnchor } from "@/web/map-timer/widget";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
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
  run("2026-11-01T12:00", 5),
  run("2026-12-14T12:00", 4),
  run("2026-12-19T22:00", 3, MESA),
  // went on after midnight
  run("2026-12-19T23:58", 4, { rest: 50 * MINUTE }),
  run("2026-12-20T01:30", 2, { deaths: 2, ups: 1, reached: 93 }),
  run("2026-12-20T01:35", 6, { ...MESA, rest: 10 * MINUTE }),
  run("2026-12-20T09:00", 3, { afk: 5 * MINUTE, ups: 1, reached: 94 }),
];
const NOW = at("2026-12-20T09:30");

describe("the statistics", () => {
  it.each([
    ["today", NOW, 3],
    ["week", NOW, 6],
    ["month", NOW, 6],
    ["all", NOW, 7],
    // played since 23:58, with pauses shorter than an hour
    ["session", NOW, 1],
    ["today", at("2026-12-20T00:10"), 3],
  ] as const)("of %s hold the right maps", (period, now, count) => {
    expect(runsOf(PLAYED, period, now)).toHaveLength(count);
  });

  it("join maps into a session until an hour's break", () => {
    const before = PLAYED.slice(0, -1);
    expect(runsOf(before, "session", NOW)).toEqual(before.slice(3));
    expect(runsOf([], "session", NOW)).toEqual([]);
  });

  it("sum up what was played", () => {
    expect(summary(runsOf(PLAYED, "today", NOW))).toEqual({
      count: 3,
      average: (11 / 3) * MINUTE,
      // 11 minutes in maps, 10 in the hideout; AFK does not count
      perHour: 3 / (21 / 60),
      inMaps: 11 * MINUTE,
      inHideout: 10 * MINUTE,
      afk: 5 * MINUTE,
      deaths: 2,
      levelUps: 2,
      level: 94,
    });
    expect(summary([])).toMatchObject({ count: 0, average: 0, perHour: 0 });
  });

  it("group the maps, the most played first", () => {
    const list = byMap(PLAYED).map(({ run, ...rest }) => [run.name, rest]);
    expect(list).toEqual([
      [
        "Flotsam",
        {
          count: 5,
          average: 3.6 * MINUTE,
          best: 2 * MINUTE,
          total: 18 * MINUTE,
          deaths: 2,
        },
      ],
      [
        "Mesa",
        {
          count: 2,
          average: 4.5 * MINUTE,
          best: 3 * MINUTE,
          total: 9 * MINUTE,
          deaths: 0,
        },
      ],
    ]);
  });

  it.each([
    [0, "0:00"],
    [59_999, "0:59"],
    [245_000, "4:05"],
    [HOUR + 4 * MINUTE + 5000, "1:04:05"],
  ])("write %i ms as %s", (ms, text) => {
    expect(clock(ms)).toBe(text);
  });
});

describe("the timer", () => {
  const hostSends = <T extends IpcEvent>(name: T["name"], payload: unknown) => {
    for (const [event, listener] of vi.mocked(Host.onEvent).mock.calls) {
      if (event === name) (listener as (payload: unknown) => void)(payload);
    }
  };
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts the current map and stops when it is left", () => {
    const { current, finished, running, status, clear } = useMapTimer();
    const sent = vi.mocked(Host.sendEvent);
    expect(sent.mock.calls.map(([event]) => event.payload)).toEqual([
      { action: "get" },
    ]);

    const [first, second] = PLAYED.slice(-2);
    hostSends("MAIN->CLIENT::map-runs", { reset: true, runs: [first] });
    const state = { status: "on", run: second, running: true };
    hostSends("MAIN->CLIENT::map-timer", state);
    expect([status.value, running.value]).toEqual(["on", true]);
    expect(finished.value).toEqual([first]);
    vi.advanceTimersByTime(65_500);
    expect(clock(current.value!.ms)).toBe("4:05");

    // left: the host knows the exact time
    const left = { ...second, ms: second.ms + 66_000 };
    hostSends("MAIN->CLIENT::map-timer", {
      ...state,
      run: left,
      running: false,
    });
    hostSends("MAIN->CLIENT::map-runs", { reset: false, runs: [left] });
    vi.advanceTimersByTime(60_000);
    expect(clock(current.value!.ms)).toBe("4:06");
    expect(finished.value).toEqual([first, left]);

    clear();
    expect(sent.mock.lastCall![0].payload).toEqual({ action: "clear" });
    hostSends("MAIN->CLIENT::map-runs", { reset: true, runs: [] });
    hostSends("MAIN->CLIENT::map-timer", { ...state, run: null });
    expect(finished.value).toEqual([]);
    expect(current.value).toBeNull();
  });

  it.each([
    ["16:9", 2560, 1440, 81.7],
    ["21:9", 3440, 1440, 86.4],
    ["16:10", 1920, 1200, 79.6],
  ])("starts next to the mana globe on %s", (_, width, height, x) => {
    const anchor = defaultAnchor({ width, height });
    expect(anchor.pos).toBe("bc");
    expect(anchor.x).toBeCloseTo(x, 1);
  });
});
