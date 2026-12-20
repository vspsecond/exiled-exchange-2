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

  let timer: ReturnType<typeof setTimeout> | undefined;
  function tick() {
    now.value = Date.now();
    clearTimeout(timer);
    if (state.value.running && current.value) {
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
    const all = new Map(
      reset ? [] : stored.value.map((run) => [run.start, run]),
    );
    for (const run of runs) all.set(run.start, run);
    stored.value = Array.from(all.values()).sort((a, b) => a.start - b.start);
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
