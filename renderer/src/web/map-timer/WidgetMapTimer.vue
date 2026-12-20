<template>
  <div>
    <Widget
      v-if="config.enabled && (current || wm.active.value)"
      :config="config"
      move-handles="none"
      :removable="false"
      readonly
    >
      <div ref="box" :class="$style.box" @mousedown="startDrag">
        <MapTimerView
          :look="config"
          :values="shown.values"
          :share="shown.share"
          :paused="!running"
          :waiting="current ? undefined : t(':waiting')"
        />
      </div>
    </Widget>
  </div>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces.js";
import { defaultAnchor, defaultLook, type MapTimerWidget } from "./widget.js";

export default {
  widget: {
    type: "map-timer",
    instances: "single",
    trNameKey: "map_timer.title",
    initInstance: (): MapTimerWidget => {
      return {
        wmId: 0,
        wmType: "map-timer",
        wmTitle: "",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["menu::skip"],
        anchor: defaultAnchor({ width: 16, height: 9 }),
        enabled: false,
        moved: false,
        ...defaultLook(),
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, shallowRef, watch } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces.js";
import { localNow } from "./map-stats";
import { timerValues } from "./map-parts";
import { useMapTimer } from "./map-timer";
import { useMapName } from "./map-name";

import Widget from "../overlay/Widget.vue";
import MapTimerView from "./MapTimerView.vue";

const props = defineProps<{ config: MapTimerWidget }>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("map_timer");
const mapName = useMapName();
const { current, finished, running } = useMapTimer();

// "today" also after midnight: a new map starts or ends
const shown = computed(() =>
  current.value
    ? timerValues(
        current.value,
        running.value,
        finished.value,
        localNow(),
        mapName(current.value),
      )
    : { values: {} },
);

watch(
  () => [wm.size.value, props.config.moved] as const,
  ([size, moved]) => {
    if (!moved) props.config.anchor = defaultAnchor(size);
  },
  { immediate: true },
);

const box = shallowRef<HTMLElement | null>(null);

function startDrag(e: MouseEvent) {
  if (e.button !== 0) return;
  e.preventDefault();
  const { width, height, left, top } = box.value!.getBoundingClientRect();
  const { innerWidth, innerHeight } = window;
  const within = (value: number, max: number) =>
    Math.min(Math.max(value, 0), Math.max(max, 0));

  function drag({ clientX, clientY }: MouseEvent) {
    if (clientX === e.clientX && clientY === e.clientY) return;
    const x = within(left + clientX - e.clientX, innerWidth - width);
    const y = within(top + clientY - e.clientY, innerHeight - height);
    props.config.moved = true;
    props.config.anchor = {
      pos: "bc",
      x: ((x + width / 2) / innerWidth) * 100,
      y: ((y + height) / innerHeight) * 100,
    };
  }
  function drop() {
    document.removeEventListener("mousemove", drag);
    document.removeEventListener("mouseup", drop);
  }
  document.addEventListener("mousemove", drag);
  document.addEventListener("mouseup", drop);
}
</script>

<style lang="postcss" module>
.box {
  display: flex;
  cursor: move;
}
</style>
