<template>
  <div>
    <Widget
      v-if="config.enabled && (current || wm.active.value)"
      :config="config"
      move-handles="none"
      :removable="false"
      readonly
    >
      <div
        ref="box"
        :class="[$style.box, { [$style.paused]: !running }]"
        @mousedown="startDrag"
      >
        <template v-if="current">
          <div :class="$style.name">{{ mapName(current) }}</div>
          <div :class="$style.time">
            <i v-if="!running" class="fas fa-pause" :class="$style.pause" />
            <span>{{ clock(current.ms) }}</span>
          </div>
          <div v-if="today.count" :class="$style.today">
            {{ t(":today_line", [today.count, clock(today.average)]) }}
          </div>
        </template>
        <div v-else :class="$style.name">{{ t(":waiting") }}</div>
      </div>
    </Widget>
  </div>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces.js";
import { defaultAnchor, type MapTimerWidget } from "./widget.js";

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
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, shallowRef, watch } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces.js";
import { clock, localNow, runsOf, summary } from "./map-stats";
import { useMapTimer } from "./map-timer";
import { useMapName } from "./map-name";

import Widget from "../overlay/Widget.vue";

const props = defineProps<{ config: MapTimerWidget }>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("map_timer");
const mapName = useMapName();
const { current, finished, running } = useMapTimer();

// also after midnight: a new map starts or ends
const today = computed(() =>
  summary(runsOf(finished.value, "today", localNow())),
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
  flex-direction: column;
  align-items: center;
  min-width: 8.5rem;
  max-width: 15rem;
  padding: 4px 12px 6px;
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
  background: rgba(12, 14, 18, 0.62);
  color: var(--el-text);
  text-align: center;
  white-space: nowrap;
  cursor: move;
  user-select: none;
}

.name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--el-text-2);
  font-size: 0.8125rem;
  line-height: 1.125rem;
}

.time {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.625rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.875rem;
}

.pause {
  font-size: 0.75rem;
}

.today {
  color: var(--el-text-2);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  line-height: 1rem;
}

.paused .time {
  color: var(--el-text-3);
}
</style>
