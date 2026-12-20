export interface HostConfig {
  shortcuts: ShortcutAction[];
  restoreClipboard: boolean;
  gameConfig: string | null;
  stashScroll: boolean;
  overlayKey: string;
  windowTitle: string;
  language: string;
  initialDelay: number;
  hideOverlayOnBlur: boolean;
  // Exile Lens: read the log for the map timer
  mapTimer: boolean;
}

// Exile Lens: one map read from the game's log (map timer). Times are in ms.
// `start` and `end` are the player's clock written as if it were UTC.
export interface MapRun {
  start: number;
  end: number;
  id: string;
  name: string;
  level: number;
  ms: number;
  rest: number;
  afk: number;
  deaths: number;
  ups: number;
  reached: number;
}

export interface ShortcutAction {
  shortcut: string;
  keepModKeys?: true;
  action:
    | {
        type: "copy-item";
        focusOverlay?: boolean;
        target: string;
      }
    | {
        type: "ocr-text";
        target: "expedition";
      }
    | {
        type: "trigger-event";
        target: string;
      }
    | {
        type: "toggle-overlay";
      }
    | {
        type: "paste-in-chat";
        text: string;
        send: boolean;
      }
    | {
        type: "stash-search";
        text: string;
      }
    | {
        type: "test-only";
      };
}

export interface HostState {
  contents: string | null;
  version: string;
}

export type IpcEvent =
  // events that have meaning only in Overlay mode:
  | IpcOverlayAttached
  | IpcFocusChange
  | IpcVisibility
  | IpcFocusGame
  | IpcOverlayRenderState
  | IpcHideExclusiveWidget
  | IpcTrackArea
  // events used by any type of Client:
  | IpcSaveConfig
  | IpcClientIsActive
  | IpcLogEntry
  | IpcHostConfig
  | IpcWidgetAction
  | IpcItemText
  | IpcOcrText
  | IpcConfigChanged
  | IpcUserAction
  | IpcOpenBrowser
  | IpcNotice
  | IpcMapTimerAction
  | IpcMapTimer
  | IpcMapRuns;

export type IpcEventPayload<
  Name extends IpcEvent["name"],
  T extends IpcEvent = IpcEvent,
> = T extends { name: Name; payload: infer P } ? P : never;

type IpcOverlayAttached = Event<"MAIN->OVERLAY::overlay-attached">;

type IpcFocusChange = Event<
  "MAIN->OVERLAY::focus-change",
  {
    game: boolean;
    overlay: boolean;
    usingHotkey: boolean;
  }
>;

type IpcVisibility = Event<
  "MAIN->OVERLAY::visibility",
  {
    isVisible: boolean;
  }
>;

type IpcFocusGame = Event<"OVERLAY->MAIN::focus-game">;

type IpcOverlayRenderState = Event<
  "OVERLAY->MAIN::render-state",
  {
    shouldShow: boolean;
  }
>;

type IpcHideExclusiveWidget = Event<"MAIN->OVERLAY::hide-exclusive-widget">;

type IpcTrackArea = Event<
  "OVERLAY->MAIN::track-area",
  {
    holdKey: string;
    closeThreshold: number;
    from: { x: number; y: number };
    area: { x: number; y: number; width: number; height: number };
    dpr: number;
  }
>;

type IpcHostConfig = Event<"CLIENT->MAIN::update-host-config", HostConfig>;

type IpcClientIsActive = Event<
  "CLIENT->MAIN::used-recently",
  {
    isOverlay: boolean;
  }
>;

type IpcSaveConfig = Event<
  "CLIENT->MAIN::save-config",
  {
    contents: string;
    isTemporary: boolean;
  }
>;

type IpcConfigChanged = Event<
  "MAIN->CLIENT::config-changed",
  {
    contents: string;
  }
>;

type IpcLogEntry = Event<
  "MAIN->CLIENT::log-entry",
  {
    message: string;
  }
>;

type IpcWidgetAction = Event<
  "MAIN->CLIENT::widget-action",
  {
    target: string;
  }
>;

type IpcItemText = Event<
  "MAIN->CLIENT::item-text",
  {
    target: string;
    clipboard: string;
    item?: unknown;
    position: { x: number; y: number };
    focusOverlay: boolean;
  }
>;

// Exile Lens: the game window's text, read on the key press (upstream's
// event, plus where each line is and whether reading failed)
type IpcOcrText = Event<
  "MAIN->CLIENT::ocr-text",
  {
    target: string;
    pressTime: number;
    ocrTime: number;
    paragraphs: string[];
    lines?: Array<{
      text: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }>;
    // the same picture read again, changed a little (Exile Lens)
    otherReads?: Array<
      Array<{
        text: string;
        x: number;
        y: number;
        width: number;
        height: number;
      }>
    >;
    width?: number;
    height?: number;
    cursor?: { x: number; y: number };
    position?: { x: number; y: number };
    error?: "no-language" | "capture" | "recognize";
  }
>;

// Hotkeyable actions are defined in `ShortcutAction`.
// Actions below are triggered by user interaction with the UI.
type IpcUserAction = Event<
  "CLIENT->MAIN::user-action",
  | { action: "quit" }
  | {
      action: "stash-search";
      text: string;
    }
>;

// Exile Lens only: show a page in the built-in trade browser window.
type IpcOpenBrowser = Event<"CLIENT->MAIN::open-browser", { url: string }>;

// Exile Lens only: something failed or changed without the player seeing it.
// The text is `notices.<code>` in app_i18n.json, `detail` its {0}.
type IpcNotice = Event<
  "MAIN->CLIENT::notice",
  { code: string; detail: string | null }
>;

// Exile Lens only: the map timer. The host sends the state when it changes
// and the finished maps on "get" (reset) or when one changed.
type IpcMapTimerAction = Event<
  "CLIENT->MAIN::map-timer",
  { action: "get" | "clear" }
>;

type IpcMapTimer = Event<
  "MAIN->CLIENT::map-timer",
  {
    status: "off" | "no-game" | "no-log" | "on";
    run: MapRun | null;
    running: boolean;
  }
>;

type IpcMapRuns = Event<
  "MAIN->CLIENT::map-runs",
  { reset: boolean; runs: MapRun[] }
>;

interface Event<TName extends string, TPayload = undefined> {
  name: TName;
  payload: TPayload;
}
