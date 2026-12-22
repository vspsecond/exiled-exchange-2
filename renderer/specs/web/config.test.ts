import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HostConfig } from "@ipc/types";
import { Host } from "@/web/background/IPC";
import type { ItemCheckWidget } from "@/web/item-check/widget";
import type { PriceCheckWidget, Widget } from "@/web/overlay/widgets";
import type { StashSearchWidget } from "@/web/stash-search/widget";
// first, as in the app: the windows and the settings import each other
import "@/web/overlay/widget-registry";
import {
  AppConfig,
  initConfig,
  pushHostConfig,
  saveConfig,
} from "@/web/Config";

vi.unmock("@/web/Config");
vi.mock("vue3-apexcharts", () => ({ default: {} }));
vi.stubGlobal("document", {
  documentElement: { style: {}, classList: { toggle: vi.fn() } },
});

const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Starts the app with these saved settings; returns the ones it uses */
async function start(saved: string | null = null) {
  vi.mocked(Host.getConfig).mockResolvedValue(saved);
  await initConfig();
  vi.mocked(Host.sendEvent).mockClear();
  return plain(AppConfig());
}

function sentToHost() {
  return vi.mocked(Host.sendEvent).mock.calls.map(([event]) => event);
}

function hotkeys() {
  vi.mocked(Host.sendEvent).mockClear();
  pushHostConfig();
  return sentToHost()[0].payload as HostConfig;
}

describe("the saved settings", () => {
  let defaults: Awaited<ReturnType<typeof start>>;
  beforeEach(async () => {
    defaults = await start();
  });

  it("come back as they were", async () => {
    defaults.fontSize = 20;
    defaults.leagueId = "Standard";
    defaults.commands = [{ text: "/kingsmarch", hotkey: "F7", send: false }];
    const priceCheck = defaults.widgets.find((w) => w.wmType === "price-check");
    (priceCheck as PriceCheckWidget).searchStatRange = 25;

    const used = await start(JSON.stringify(defaults));
    expect(used.widgets.map((w) => w.wmType)[0]).toBe("settings");
    const byId = (a: Widget, b: Widget) => a.wmId - b.wmId;
    used.widgets.sort(byId);
    defaults.widgets.sort(byId);
    expect(used).toEqual(defaults);
  });

  it.each([
    ["damaged", '{"configVersion": 37, "wid'],
    ["of an old format", '{"configVersion": 12, "widgets": []}'],
    ["without a version", "{}"],
    ["not settings at all", "null"],
    ["with a widget that is none", '{"configVersion": 37, "widgets": [null]}'],
  ])("start from the defaults when they are %s", async (_, saved) => {
    expect(await start(saved)).toEqual(defaults);
  });

  it("get the widgets they lack and lose the unknown ones", async () => {
    const saved = plain(defaults);
    const removed = saved.widgets.splice(1, 3).map((w) => w.wmType);
    saved.widgets.push({ ...saved.widgets[0], wmId: 90, wmType: "timer" });

    const { widgets } = await start(JSON.stringify(saved));
    const types = widgets.map((w) => w.wmType);
    expect(types).toEqual(expect.arrayContaining(removed));
    expect(types).not.toContain("timer");
    expect(types[0]).toBe("settings");
    expect(new Set(widgets.map((w) => w.wmId)).size).toBe(widgets.length);
  });

  it.each([
    [0, 16],
    [3, 10],
    [500, 32],
    ["", 16],
  ])("with the text size %j use %i", async (fontSize, used) => {
    const saved = JSON.stringify({ ...defaults, fontSize });
    expect((await start(saved)).fontSize).toBe(used);
  });

  it("are written only when they changed, and not while a window is open", () => {
    saveConfig();
    vi.mocked(Host.sendEvent).mockClear();
    saveConfig();
    expect(Host.sendEvent).not.toHaveBeenCalled();

    const settings = AppConfig("settings")!;
    AppConfig().overlayKey = "F1";
    settings.wmWants = "show";
    saveConfig();
    expect(Host.sendEvent).not.toHaveBeenCalled();

    settings.wmWants = "hide";
    saveConfig();
    const [{ name, payload }] = sentToHost();
    expect(name).toBe("CLIENT->MAIN::save-config");
    const { contents } = payload as { contents: string };
    expect(JSON.parse(contents).overlayKey).toBe("F1");
  });
});

describe("the hotkeys sent to the app", () => {
  beforeEach(async () => {
    await start();
  });

  it("are all the keys that are set", () => {
    const keys = [..."ABCDEFGHIJKLM"].map((key) => `Ctrl + ${key}`);
    const free = keys.values();
    const next = () => free.next().value!;

    Object.assign(AppConfig<PriceCheckWidget>("price-check")!, {
      hotkeyHold: "Ctrl",
      hotkey: next().slice(-1),
      hotkeyLocked: next(),
    });
    AppConfig().overlayKey = next();
    Object.assign(AppConfig<ItemCheckWidget>("item-check")!, {
      wikiKey: next(),
      craftOfExileKey: next(),
      filterBladeKey: next(),
      poedbKey: next(),
      stashSearchKey: next(),
      samePricedKey: next(),
      hotkey: next(),
    });
    AppConfig().commands = [
      { text: "/hideout", hotkey: next(), send: true },
      { text: "@last ty", hotkey: null, send: true },
    ];
    const [first, second] = AppConfig().widgets.filter(
      (w): w is StashSearchWidget => w.wmType === "stash-search",
    );
    first.entries = [{ id: 1, name: "", text: '"Tier 15"', hotkey: next() }];
    second.entries = [{ id: 1, name: "", text: "Ring", hotkey: next() }];

    const { shortcuts } = hotkeys();
    expect(shortcuts.map((s) => s.shortcut)).toEqual(keys);
    expect(
      shortcuts.map(({ action }) =>
        "target" in action
          ? action.target
          : "text" in action
            ? action.text
            : action.type,
      ),
    ).toEqual([
      "price-check",
      "price-check",
      "toggle-overlay",
      "open-wiki",
      "open-craft-of-exile",
      "open-filterblade",
      "open-poedb",
      "search-similar",
      "search-same-priced",
      "item-check",
      "/hideout",
      '"Tier 15"',
      "Ring",
    ]);

    second.enableHotkeys = false;
    expect(hotkeys().shortcuts.map((s) => s.shortcut)).toEqual(
      keys.slice(0, -1),
    );
  });

  it("are different ones at the start", () => {
    const used = hotkeys().shortcuts.map((s) => s.shortcut);
    expect(used.length).toBeGreaterThan(3);
    expect(new Set(used).size).toBe(used.length);
  });
});

it("has the game's log read only after the map timer was turned on", async () => {
  const saved = await start();
  expect(hotkeys().mapTimer).toBe(false);
  Object.assign(saved.widgets.find((w) => w.wmType === "map-timer")!, {
    enabled: true,
  });
  await start(JSON.stringify(saved));
  expect(hotkeys().mapTimer).toBe(true);
});
