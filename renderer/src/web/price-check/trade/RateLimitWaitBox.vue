<template>
  <div class="el-card flex flex-col gap-1.5 p-3" role="status">
    <div class="flex items-center gap-2">
      <i class="fas fa-hourglass-half text-accent"></i>
      <h4 class="font-semibold text-gray-100">{{ t(":wait_title") }}</h4>
    </div>
    <div class="pl-[22px]">
      <p class="text-gray-400">{{ t(":wait_reason") }}</p>
      <p class="tabular-nums">
        {{
          secondsLeft > 0
            ? t(":wait_countdown", [secondsLeft])
            : t(":wait_ready")
        }}
      </p>
    </div>
    <div class="flex justify-end gap-1.5 pt-0.5">
      <button
        class="btn btn-primary min-w-[4rem]"
        :disabled="secondsLeft > 0"
        @click="$emit('retry')"
      >
        {{ t("Retry") }}
      </button>
      <button class="btn min-w-[4rem]" @click="$emit('open-browser')">
        {{ t("Browser") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { toRef } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { RateLimitWaitError } from "./RateLimitWaitError";
import { useRateLimitCountdown } from "./rate-limit-countdown";

const props = defineProps<{ wait: RateLimitWaitError }>();
defineEmits<{ "retry": []; "open-browser": [] }>();

const { t } = useI18nNs("trade_result");
// the countdown only changes this text: nothing is searched when it ends
const secondsLeft = useRateLimitCountdown(toRef(props, "wait"));
</script>
