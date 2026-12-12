import { onScopeDispose, ref, watch, type Ref } from "vue";
import type { RateLimitWaitError } from "./RateLimitWaitError";

/** Whole seconds left of a wait, counted down each second. Only the number changes. */
export function useRateLimitCountdown(wait: Ref<RateLimitWaitError | null>) {
  const secondsLeft = ref(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  function stop() {
    clearInterval(timer);
    timer = undefined;
  }

  watch(
    wait,
    (current) => {
      stop();
      if (!current) {
        secondsLeft.value = 0;
        return;
      }
      const end = Date.now() + current.seconds * 1000;
      const tick = () => {
        secondsLeft.value = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        if (secondsLeft.value === 0) stop();
      };
      tick();
      timer = setInterval(tick, 1000);
    },
    { immediate: true },
  );
  onScopeDispose(stop);

  return secondsLeft;
}
