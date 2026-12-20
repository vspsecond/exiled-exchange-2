import { computed, shallowRef } from "vue";
import { createGlobalState } from "@vueuse/core";
import type { IpcEventPayload, MapRun } from "@ipc/types";
import { Host } from "@/web/background/IPC";

type State = IpcEventPayload<"MAIN->CLIENT::map-timer">;

/** The maps read from the game's log by the host. The host only tells what
 * changed; the seconds of the current map are counted here. */
export const useMapTimer = createGlobalState(() => {
  const state = shallowRef<State>({ status: "off", run: null, running: false });
  const stored = shallowRef<MapRun[]>([]);
  const receivedAt = shallowRef(Date.now());
  const now = shallowRef(Date.now());

  const current = computed<MapRun | null>(() => {
    const { run, running } = state.value;
    if (!run || !running) return run;
    const ms = run.ms + Math.max(0, now.value - receivedAt.value);
    return { ...run, ms };
  });

  /** without the map the player is in */
  const finished = computed(() => {
    const { run, running } = state.value;
    const others = run
      ? stored.value.filter((other) => other.start !== run.start)
      : stored.value;
    return run && !running
      ? [...others, run].sort((a, b) => a.start - b.start)
      : others;
  });

  // neither the game nor the overlay is in front: nobody sees the seconds
  let onScreen = true;
  Host.onEvent("MAIN->OVERLAY::focus-change", ({ overlay, game }) => {
    const was = onScreen;
    onScreen = overlay || game;
    if (onScreen !== was) tick();
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  function tick() {
    now.value = Date.now();
    clearTimeout(timer);
    if (onScreen && state.value.running && current.value) {
      // right after the next full second
      timer = setTimeout(tick, 1010 - (current.value.ms % 1000));
    }
  }

  Host.onEvent("MAIN->CLIENT::map-timer", (payload) => {
    receivedAt.value = Date.now();
    state.value = payload;
    tick();
  });
  Host.onEvent("MAIN->CLIENT::map-runs", ({ reset, runs }) => {
    const all = reset ? [] : stored.value.slice();
    for (const run of runs) {
      // nearly always the last one, or a new one after it
      let i = all.length;
      while (i > 0 && all[i - 1].start > run.start) i -= 1;
      const known = i > 0 && all[i - 1].start === run.start;
      if (known) all[i - 1] = run;
      else all.splice(i, 0, run);
    }
    stored.value = all;
  });

  const ask = (action: "get" | "clear") => {
    Host.sendEvent({ name: "CLIENT->MAIN::map-timer", payload: { action } });
  };
  ask("get");

  return {
    status: computed(() => state.value.status),
    running: computed(() => state.value.running),
    current,
    finished,
    clear: () => ask("clear"),
  };
});
