import { readonly, shallowRef } from "vue";
import { createGlobalState } from "@vueuse/core";
import { Host } from "./IPC";

/** A short message: its text is `notices.<code>` in app_i18n.json. */
export interface Notice {
  id: number;
  code: string;
  params: string[];
  leftMs: number;
}

// "try again" messages go away quickly, the others ask for a change
const SHORT_CODES = ["no_item_text", "clipboard_busy", "stash_search_skipped"];
const SHORT_MS = 4000;
const LONG_MS = 12000;
const TICK_MS = 500;
const MAX_SHOWN = 4;

export const useNotices = createGlobalState(() => {
  const notices = shallowRef<Notice[]>([]);
  // time runs only while the player can see the overlay: a message from the
  // start of the app is still there when the game comes to the front
  let onScreen = !Host.isElectron;
  let timer: ReturnType<typeof setInterval> | undefined;
  let nextId = 0;

  function tick() {
    if (!onScreen) return;
    for (const notice of notices.value) {
      notice.leftMs -= TICK_MS;
    }
    if (notices.value.some((notice) => notice.leftMs <= 0)) {
      notices.value = notices.value.filter((notice) => notice.leftMs > 0);
    }
    if (!notices.value.length) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function notify(code: string, ...params: string[]) {
    const key = JSON.stringify([code, params]);
    notices.value = [
      ...notices.value.filter(
        (notice) => JSON.stringify([notice.code, notice.params]) !== key,
      ),
      {
        id: nextId++,
        code,
        params,
        leftMs: SHORT_CODES.includes(code) ? SHORT_MS : LONG_MS,
      },
    ].slice(-MAX_SHOWN);
    timer ??= setInterval(tick, TICK_MS);
  }

  Host.onEvent("MAIN->CLIENT::notice", ({ code, detail }) => {
    notify(code, ...(detail ? [detail] : []));
  });

  return {
    notices: readonly(notices),
    notify,
    setOnScreen(value: boolean) {
      onScreen = value;
    },
  };
});
