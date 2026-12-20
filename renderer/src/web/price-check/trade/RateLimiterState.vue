<template>
  <button
    :class="[$style.button, { [$style.limited]: isLimited }]"
    @click="showRateLimitState = !showRateLimitState"
    v-bind="$attrs"
  >
    <i class="fas fa-tachometer-alt text-xs"></i>
    {{ t(":rate_limits") }}
  </button>
  <div
    v-if="showRateLimitState"
    class="el-panel p-3 text-gray-300 text-xs el-num absolute"
    style="bottom: 2.5rem"
    v-bind="$attrs"
  >
    <div v-for="limit in limits" :key="limit.policy">
      <div
        class="font-semibold text-gray-200"
        :class="{ 'text-warning': limit.hasQueue }"
      >
        {{ t(":rate_policy", [limit.policy]) }}
      </div>
      <div>
        <div v-for="(rule, idx) in limit.rules" :key="idx">
          <span>{{
            t(":rate_rule", [rule.active, rule.max, rule.window])
          }}</span>
          <span v-if="rule.queue" class="pl-1">{{
            t(":rate_queue", [rule.queue])
          }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { RATE_LIMIT_RULES } from "./common";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { AppConfig } from "@/web/Config";
import { useI18nNs } from "@/web/i18n";

export default defineComponent({
  inheritAttrs: false,
  setup() {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);

    const limits = computed(() => {
      const LIMITS = [
        {
          policy: "trade-search-request-limit",
          rules: RATE_LIMIT_RULES.SEARCH,
        },
        {
          policy: "trade-exchange-request-limit",
          rules: RATE_LIMIT_RULES.EXCHANGE,
        },
        { policy: "trade-fetch-request-limit", rules: RATE_LIMIT_RULES.FETCH },
        // {
        //   policy: "trade-whisper-request-limit",
        //   rules: RATE_LIMIT_RULES.WHISPER,
        // },
        // {
        //   policy: "trade-history-request-limit",
        //   rules: RATE_LIMIT_RULES.HISTORY,
        // },
      ];

      return LIMITS.map((limit) => ({
        policy: limit.policy,
        hasQueue: Array.from(limit.rules).some((rl) => rl.queue.value),
        rules: Array.from(limit.rules).map((rl) => ({
          max: rl.max,
          window: rl.window,
          active: rl.stack.length,
          queue: rl.queue.value,
        })),
      }));
    });

    const isLimited = computed(() =>
      limits.value.some((limit) => limit.hasQueue),
    );

    const showRateLimitState = computed<boolean>({
      get() {
        return widget.value.showRateLimitState;
      },
      set(value) {
        widget.value.showRateLimitState = value;
      },
    });

    const { t } = useI18nNs("trade_result");

    return {
      t,
      limits,
      showRateLimitState,
      isLimited,
    };
  },
});
</script>

<style lang="postcss" module>
.button {
  position: absolute;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 1.625rem;
  margin: 0 12px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--el-bg);
  border: 1px solid var(--el-border);
  box-shadow: var(--el-highlight), var(--el-shadow-sm);
  color: var(--el-text-3);
  font-size: 0.75rem;
  transition:
    color var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);

  &:hover {
    color: var(--el-text);
    border-color: var(--el-border-strong);
  }
}

.limited {
  color: var(--el-warning);
  border-color: rgba(251, 191, 36, 0.5);
  background: rgba(40, 30, 8, 0.92);

  /* Animate.css */
  :global {
    animation: shakeX;
    animation-duration: 1s;
  }
}
</style>
