import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { AppConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import { useLeagues } from "@/web/background/Leagues";
import { useNotices } from "@/web/background/notices";
import { defaultConfigMock } from "@specs/vitest.setup";

const shown = () =>
  useNotices().notices.value.map(({ code, params }) => [code, ...params]);

beforeEach(() => {
  vi.useFakeTimers();
  defaultConfigMock();
});
afterEach(() => {
  useNotices().setOnScreen(true);
  vi.advanceTimersByTime(60_000);
  expect(shown()).toEqual([]);
  vi.useRealTimers();
});

describe("the messages on the screen", () => {
  it("wait until the player sees the overlay", () => {
    const { notify, setOnScreen } = useNotices();
    setOnScreen(false);
    notify("no_item_text");
    vi.advanceTimersByTime(60_000);
    expect(shown()).toEqual([["no_item_text"]]);
    setOnScreen(true);
    vi.advanceTimersByTime(3_500);
    expect(shown()).toHaveLength(1);
    vi.advanceTimersByTime(1_000);
    expect(shown()).toEqual([]);
  });

  it("are shown once each, four at most", () => {
    const { notify } = useNotices();
    notify("hotkey_taken", "F5");
    notify("hotkey_taken", "F9");
    notify("hotkey_taken", "F5");
    expect(shown()).toEqual([
      ["hotkey_taken", "F9"],
      ["hotkey_taken", "F5"],
    ]);
    for (const key of ["F1", "F2", "F3"]) notify("hotkey_taken", key);
    expect(shown().map(([, key]) => key)).toEqual(["F5", "F1", "F2", "F3"]);
  });
});

describe("the league", () => {
  const leagues = (...ids: string[]) =>
    vi
      .mocked(Host.proxy)
      .mockImplementation(
        async () =>
          new Response(
            JSON.stringify({ result: ids.map((id) => ({ id, text: id })) }),
          ),
      );
  beforeAll(() => void leagues("New", "HC New", "Standard", "Hardcore"));

  it("is the challenge league on the first start, without a message", async () => {
    await useLeagues().load();
    expect(AppConfig().leagueId).toBe("New");
    expect(shown()).toEqual([]);
  });

  it("changes with a message when it ended", async () => {
    AppConfig().leagueId = "HC Old";
    await useLeagues().load();
    expect(AppConfig().leagueId).toBe("HC New");
    expect(shown()).toEqual([["league_changed", "HC Old", "HC New"]]);
  });

  it.each(["Standard", "Friends (PL12345)"])("stays %s", async (id) => {
    AppConfig().leagueId = id;
    await useLeagues().load();
    expect(AppConfig().leagueId).toBe(id);
    expect(useLeagues().error.value).toBe(null);
  });

  it("stays when the trade site is down", async () => {
    AppConfig().leagueId = "Old";
    vi.mocked(Host.proxy).mockImplementation(
      async () => new Response("<html>", { status: 503 }),
    );
    await useLeagues().load();
    expect(AppConfig().leagueId).toBe("Old");
    expect(useLeagues().error.value).toContain("503");
    expect(useLeagues().isLoading.value).toBe(false);
  });
});
