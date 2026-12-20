<template>
  <div class="el-settings-page">
    <h2 class="el-section-title mb-4">{{ t(":title") }}</h2>
    <ui-checkbox class="mb-1" v-model="enabled">{{ t(":enable") }}</ui-checkbox>
    <div class="el-hint mb-4 ml-[22px]">{{ t(":enable_hint") }}</div>
    <template v-if="enabled">
      <ui-checkbox class="mb-1" v-model="onScreen">{{
        t(":on_screen")
      }}</ui-checkbox>
      <div class="el-hint mb-4 ml-[22px]">
        {{ t(":move_hint", [config.overlayKey]) }}
        <button
          v-if="widget.moved"
          class="text-accent underline"
          @click="widget.moved = false"
        >
          {{ t(":move_back") }}
        </button>
      </div>
      <SettingsTimerLook v-if="onScreen" class="mb-4" :config="config" />
    </template>
    <div
      v-if="status === 'no-log'"
      class="el-card mb-4 px-3 py-2 text-warning"
      role="alert"
    >
      {{ t(":no_log") }}
    </div>
    <hr class="el-divider mb-4" />
    <div class="el-hint mb-4">{{ t(":stored_hint") }}</div>
    <button
      v-if="finished.length"
      class="btn"
      :class="{ 'text-negative': confirming }"
      @click="remove"
      @blur="confirming = false"
    >
      {{ confirming ? t(":clear_confirm") : t(":clear") }}
    </button>
  </div>
</template>

<script lang="ts">
export default {
  name: "map_timer.title",
};
</script>

<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { useI18nNs } from "@/web/i18n";
import { configProp, findWidget } from "../settings/utils";
import { useMapTimer } from "./map-timer";
import type { MapTimerWidget } from "./widget";

import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import SettingsTimerLook from "./settings-timer-look.vue";

const props = defineProps(configProp());

const { t } = useI18nNs("map_timer");
const { status, finished, clear } = useMapTimer();

const widget = computed(() =>
  findWidget<MapTimerWidget>("map-timer", props.config)!,
);

const enabled = computed({
  get: () => widget.value.enabled,
  set(on) {
    widget.value.enabled = on;
    widget.value.wmWants = on ? "show" : "hide";
  },
});

const onScreen = computed({
  get: () => widget.value.wmWants === "show",
  set(on) {
    widget.value.wmWants = on ? "show" : "hide";
  },
});

const confirming = shallowRef(false);
function remove() {
  if (confirming.value) clear();
  confirming.value = !confirming.value;
}
</script>
