import { reactive as deepReactive, shallowRef, toRaw } from "vue";
import isDeepEqual from "fast-deep-equal";
import { Host } from "@/web/background/IPC";
import { HostConfig, ShortcutAction } from "@ipc/types";
import type * as widget from "./overlay/widgets";
import type { StashSearchWidget } from "./stash-search/widget";
import type { ItemCheckWidget } from "./item-check/widget";
import { upgradeLook, type MapTimerWidget } from "./map-timer/widget";
import { registry as widgetRegistry } from "./overlay/widget-registry.js";
import { applyNewYearTheme } from "./ui/new-year";
import { translateReadyMade } from "./stash-search/ready-made";

const _config = shallowRef<Config | null>(null);
let _lastSavedConfig: Config | null = null;

export function AppConfig(): Config;
export function AppConfig<T extends widget.Widget>(type: string): T | undefined;
export function AppConfig(type?: string) {
  if (!type) {
    return _config.value!;
  } else {
    return _config.value!.widgets.find((w) => w.wmType === type);
  }
}

export function updateConfig(updates: Config) {
  _config.value = deepReactive(JSON.parse(JSON.stringify(updates)));
  _config.value!.fontSize = usableFontSize(_config.value!.fontSize);
  document.documentElement.style.fontSize = `${_config.value!.fontSize}px`;
  applyNewYearTheme(_config.value!.newYearTheme);
  for (const widget of _config.value!.widgets) {
    if (widget.wmType === "stash-search") {
      translateReadyMade(widget as StashSearchWidget, _config.value!.language);
    }
  }
}

// an empty or tiny size would leave no readable settings to change it back
function usableFontSize(size: unknown): number {
  return typeof size === "number" && size > 0
    ? Math.min(Math.max(size, 10), 32)
    : 16;
}

export function saveConfig(opts?: { isTemporary: boolean }) {
  const rawConfig = toRaw(_config.value!);
  if (
    rawConfig.widgets.some(
      (w) => w.wmZorder === "exclusive" && w.wmWants === "show",
    )
  ) {
    return;
  }

  if (!isDeepEqual(rawConfig, _lastSavedConfig)) {
    _lastSavedConfig = JSON.parse(JSON.stringify(rawConfig));
    Host.sendEvent({
      name: "CLIENT->MAIN::save-config",
      payload: {
        contents: JSON.stringify(AppConfig()),
        isTemporary: opts?.isTemporary ?? false,
      },
    });
  }
}

export function pushHostConfig() {
  Host.sendEvent({
    name: "CLIENT->MAIN::update-host-config",
    payload: getConfigForHost(),
  });
}

export async function initConfig() {
  Host.onEvent("MAIN->CLIENT::config-changed", (e) => {
    _lastSavedConfig = JSON.parse(e.contents); // should be a deep copy
    updateConfig(JSON.parse(e.contents));
  });

  const contents = await Host.getConfig();
  if (!contents) {
    updateConfig(defaultConfig());
    return;
  }

  let config: Config;
  try {
    config = JSON.parse(contents);
  } catch {
    updateConfig(defaultConfig());
    saveConfig({ isTemporary: true });
    return;

    // TODO
    // dialog.showErrorBox(
    //   'Exiled Exchange 2 - Incompatible configuration',
    //   // ----------------------
    //   'You are trying to use an older version of Exiled Exchange 2 with a newer incompatible configuration file.\n' +
    //   'You need to install the latest version to continue using it.'
    // )
  }

  try {
    updateConfig(upgradeConfig(config));
  } catch (e) {
    // Exile Lens: readable, but not settings; without any the overlay stays blank
    console.error(e);
    updateConfig(defaultConfig());
  }
}

export function poeWebApi() {
  const { realm, preferredTradeSite, language } = AppConfig();
  if (preferredTradeSite === "www") {
    return "www.pathofexile.com";
  }
  switch (language) {
    case "en":
      return "www.pathofexile.com";
    case "ru":
      return "ru.pathofexile.com";
    case "cmn-Hant":
      return realm === "pc-garena" ? "pathofexile.tw" : "www.pathofexile.com";
    case "ko":
      return "poe.kakaogames.com";
    case "ja":
      return "jp.pathofexile.com";
    case "de":
      return "de.pathofexile.com";
    case "es":
      return "es.pathofexile.com";
    case "pt":
      return "br.pathofexile.com";
    case "fr":
      return "fr.pathofexile.com";
    case "th":
      return "th.pathofexile.com";
  }
}

export interface Config {
  configVersion: number;
  leagueId?: string;
  overlayKey: string;
  overlayBackground: string;
  overlayBackgroundClose: boolean;
  hideOverlayOnBlur: boolean;
  restoreClipboard: boolean;
  commands: Array<{
    text: string;
    hotkey: string | null;
    send: boolean;
  }>;
  gameConfig: string | null;
  windowTitle: string;
  accountName: string;
  stashScroll: boolean;
  language:
    "en" | "ru" | "cmn-Hant" | "ko" | "ja" | "de" | "es" | "pt" | "fr" | "th";
  preferredTradeSite: "default" | "www";
  realm: "pc-ggg" | "pc-garena";
  widgets: widget.Widget[];
  fontSize: number;
  showAttachNotification: boolean;
  overlayAlwaysClose: boolean;
  newYearTheme: boolean;
}

export const defaultConfig = (): Config => ({
  configVersion: 37,
  overlayKey: "Shift + Space",
  overlayBackground: "rgba(129, 139, 149, 0.15)",
  overlayBackgroundClose: true,
  overlayAlwaysClose: false,
  hideOverlayOnBlur: false,
  restoreClipboard: false,
  showAttachNotification: true,
  commands: [
    {
      text: "/hideout",
      hotkey: "F5",
      send: true,
    },
    {
      text: "/exit",
      hotkey: "F9",
      send: true,
    },
    {
      text: "@last ty",
      hotkey: null,
      send: true,
    },
    {
      text: "/invite @last",
      hotkey: null,
      send: true,
    },
    {
      text: "/tradewith @last",
      hotkey: null,
      send: true,
    },
    {
      text: "/hideout @last",
      hotkey: null,
      send: true,
    },
  ],
  gameConfig: null,
  windowTitle: "Path of Exile 2",
  accountName: "",
  stashScroll: true,
  language: "en",
  preferredTradeSite: "default",
  realm: "pc-ggg",
  fontSize: 16,
  newYearTheme: true,
  widgets: widgetRegistry.widgets.reduce<widget.Widget[]>(
    (widgets, { widget }) => {
      const res: widget.Widget[] = [];
      if (widget.instances === "single") {
        res.push(widget.initInstance!());
      } else if (
        widget.instances === "multi" &&
        widget.defaultInstances != null
      ) {
        res.push(...widget.defaultInstances());
      }
      for (const config of res) {
        config.wmId = widgets.length + 1;
        widgets.push(config);
      }
      return widgets;
    },
    [],
  ),
});

function upgradeConfig(_config: Config): Config {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const config = _config as Omit<Config, "widgets"> & {
    widgets: Array<Record<string, any>>;
  };

  // Older configs need migrations of widgets this build no longer ships,
  // so they start from defaults instead.
  if (!(config.configVersion >= 35) || !Array.isArray(config.widgets)) {
    return defaultConfig();
  }

  // Drop widgets of features removed from this build.
  config.widgets = config.widgets.filter(
    (w) => widgetRegistry.getWidgetComponent(w.wmType) != null,
  );
  // Restore any built-in widget that is missing.
  for (const def of defaultConfig().widgets) {
    if (!config.widgets.some((w) => w.wmType === def.wmType)) {
      config.widgets.push({
        ...def,
        wmId: Math.max(0, ...config.widgets.map((_) => _.wmId)) + 1,
      });
    }
  }
  // make sure icon for settings comes first in the widget menu
  config.widgets.sort((a, b) => {
    if (a.wmType === "settings") return -1;
    if (b.wmType === "settings") return 1;
    return 0;
  });

  const priceCheck = config.widgets.find(
    (w) => w.wmType === "price-check",
  ) as widget.PriceCheckWidget;
  if (priceCheck.listingType === undefined) {
    priceCheck.listingType = "securable";
  }
  if (priceCheck.defaultCurrency === undefined) {
    priceCheck.defaultCurrency = null;
  }
  if (priceCheck.expeditionKey === undefined) {
    priceCheck.expeditionKey = null;
  }
  if (priceCheck.showItemCheck === undefined) {
    priceCheck.showItemCheck = true;
  }
  if (config.newYearTheme === undefined) {
    config.newYearTheme = true;
  }

  for (const widget of config.widgets) {
    if (widget.wmType === "stash-search") {
      (widget as StashSearchWidget).enableHotkeys ??= true;
    }
    // Exile Lens: the timer's look, since 0.18
    if (widget.wmType === "map-timer") {
      upgradeLook(widget);
    }
  }
  /* eslint-enable */

  return config as unknown as Config;
}

function getConfigForHost(): HostConfig {
  const actions: ShortcutAction[] = [];

  const config = AppConfig();
  const priceCheck = AppConfig("price-check") as widget.PriceCheckWidget;
  if (priceCheck.hotkey) {
    actions.push({
      shortcut: `${priceCheck.hotkeyHold} + ${priceCheck.hotkey}`,
      action: { type: "copy-item", target: "price-check", focusOverlay: false },
      keepModKeys: true,
    });
  }
  if (priceCheck.hotkeyLocked) {
    actions.push({
      shortcut: priceCheck.hotkeyLocked,
      action: { type: "copy-item", target: "price-check", focusOverlay: true },
    });
  }
  if (priceCheck.expeditionKey && Host.isExileLens) {
    actions.push({
      shortcut: priceCheck.expeditionKey,
      action: { type: "ocr-text", target: "expedition" },
    });
  }
  actions.push({
    shortcut: config.overlayKey,
    action: { type: "toggle-overlay" },
  });
  const itemCheck = AppConfig("item-check") as ItemCheckWidget;
  if (itemCheck.wikiKey) {
    actions.push({
      shortcut: itemCheck.wikiKey,
      action: { type: "copy-item", target: "open-wiki" },
    });
  }
  if (itemCheck.craftOfExileKey) {
    actions.push({
      shortcut: itemCheck.craftOfExileKey,
      action: { type: "copy-item", target: "open-craft-of-exile" },
    });
  }
  if (itemCheck.filterBladeKey) {
    actions.push({
      shortcut: itemCheck.filterBladeKey,
      action: { type: "copy-item", target: "open-filterblade" },
    });
  }
  if (itemCheck.poedbKey) {
    actions.push({
      shortcut: itemCheck.poedbKey,
      action: { type: "copy-item", target: "open-poedb" },
    });
  }
  if (itemCheck.stashSearchKey) {
    actions.push({
      shortcut: itemCheck.stashSearchKey,
      action: { type: "copy-item", target: "search-similar" },
    });
  }
  if (itemCheck.samePricedKey) {
    actions.push({
      shortcut: itemCheck.samePricedKey,
      action: { type: "copy-item", target: "search-same-priced" },
    });
  }
  if (itemCheck.hotkey) {
    actions.push({
      shortcut: itemCheck.hotkey,
      action: { type: "copy-item", target: "item-check", focusOverlay: true },
    });
  }
  for (const command of config.commands) {
    if (command.hotkey) {
      actions.push({
        shortcut: command.hotkey,
        action: {
          type: "paste-in-chat",
          text: command.text,
          send: command.send,
        },
      });
    }
  }
  for (const widget of config.widgets) {
    if (widget.wmType === "stash-search") {
      const stashSearch = widget as StashSearchWidget;
      if (!stashSearch.enableHotkeys) continue;

      for (const entry of stashSearch.entries) {
        if (entry.hotkey) {
          actions.push({
            shortcut: entry.hotkey,
            action: { type: "stash-search", text: entry.text },
          });
        }
      }
    }
  }

  return {
    shortcuts: actions,
    restoreClipboard: config.restoreClipboard,
    gameConfig: config.gameConfig,
    stashScroll: config.stashScroll,
    overlayKey: config.overlayKey,
    windowTitle: config.windowTitle,
    language: config.language,
    initialDelay: priceCheck.initialDelay,
    hideOverlayOnBlur: config.hideOverlayOnBlur,
    mapTimer: AppConfig<MapTimerWidget>("map-timer")!.enabled,
  };
}
