<template>
  <div>
    <div :class="$style.window" class="layout-column el-panel">
      <AppTitleBar @close="wm.hide(config.wmId)" :title="t(':stats')" />
      <div class="flex items-center gap-3 px-3 pt-3">
        <div class="el-seg">
          <button
            v-for="name in TABS"
            :key="name"
            :class="{ 'is-active': tab === name }"
            @click="tab = name"
          >
            {{ t(`:tab_${name}`) }}
          </button>
        </div>
        <div v-if="tab !== 'options'" class="el-seg ml-auto">
          <button
            v-for="name in PERIODS"
            :key="name"
            :class="{ 'is-active': period === name }"
            @click="period = name"
          >
            {{ t(`:period_${name}`) }}
          </button>
        </div>
      </div>
      <div v-if="tab === 'options'" class="min-h-0 overflow-y-auto px-2 pb-2">
        <SettingsMapTimer :config="AppConfig()" stats />
      </div>
      <template v-else>
        <div :class="$style.tiles">
          <div v-for="tile in tiles" :key="tile.label" class="el-card p-2">
            <div class="el-num text-lg font-semibold leading-6">
              {{ tile.value }}
            </div>
            <div class="el-hint" :title="tile.hint">{{ tile.label }}</div>
          </div>
        </div>
        <p v-if="!shown.length" class="px-3 py-8 text-center text-gray-400">
          {{ timer.enabled ? t(":empty") : t(":off") }}
        </p>
        <div v-else class="min-h-0 overflow-y-auto px-3 pb-3">
          <table v-if="tab === 'maps'" class="el-table" :class="$style.table">
            <thead>
              <tr>
                <th>{{ t(":map") }}</th>
                <th>{{ t(":count") }}</th>
                <th>{{ t(":average") }}</th>
                <th>{{ t(":best") }}</th>
                <th>{{ t(":total") }}</th>
                <th>{{ t(":deaths") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="map in maps" :key="map.run.start">
                <td>{{ mapName(map.run) }}</td>
                <td>{{ map.count }}</td>
                <td class="font-semibold">{{ clock(map.average) }}</td>
                <td>{{ clock(map.best) }}</td>
                <td>{{ duration(map.total) }}</td>
                <td>{{ map.deaths || "" }}</td>
              </tr>
            </tbody>
          </table>
          <table v-else class="el-table" :class="$style.table">
            <thead>
              <tr>
                <th>{{ t(":map") }}</th>
                <th>{{ t(":started") }}</th>
                <th>{{ t(":area_level") }}</th>
                <th>{{ t(":time") }}</th>
                <th>{{ t(":hideout") }}</th>
                <th>{{ t(":deaths") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="run in latest" :key="run.start">
                <td>{{ mapName(run) }}</td>
                <td>{{ started(run) }}</td>
                <td>{{ run.level }}</td>
                <td class="font-semibold">{{ clock(run.ms) }}</td>
                <td>{{ clock(run.rest) }}</td>
                <td>{{ run.deaths || "" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import type { Widget, WidgetSpec } from "../overlay/interfaces.js";

export default {
  widget: {
    type: "map-stats",
    instances: "single",
    trNameKey: "map_timer.stats",
    initInstance: (): Widget => {
      return {
        wmId: 0,
        wmType: "map-stats",
        wmTitle: "{icon=fa-stopwatch}",
        wmWants: "hide",
        wmZorder: "exclusive",
        wmFlags: ["invisible-on-blur", "hide-on-blur"],
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, shallowRef, watch } from "vue";
import { DateTime } from "luxon";
import { AppConfig, pushHostConfig } from "@/web/Config";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces.js";
import type { MapRun } from "@ipc/types";
import {
  byMap,
  clock,
  localNow,
  PERIODS,
  runsOf,
  summary,
  type Period,
} from "./map-stats";
import { useMapName } from "./map-name";
import { useMapTimer } from "./map-timer";
import type { MapTimerWidget } from "./widget";

import AppTitleBar from "@/web/ui/AppTitlebar.vue";
import SettingsMapTimer from "./settings-map-timer.vue";

const props = defineProps<{ config: Widget }>();

const TABS = ["maps", "history", "options"] as const;
const MAX_ROWS = 300;

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("map_timer");
const mapName = useMapName();
const { finished } = useMapTimer();

const timer = computed(() => AppConfig<MapTimerWidget>("map-timer")!);
// the switch in this window; the settings window tells the host itself
watch(
  () => timer.value.enabled,
  () => {
    if (props.config.wmWants === "show") pushHostConfig();
  },
);

const tab = shallowRef<(typeof TABS)[number]>("maps");
const period = shallowRef<Period>("session");
watch(
  () => props.config.wmWants === "show",
  (open) => {
    if (open) {
      tab.value =
        timer.value.enabled || finished.value.length ? "maps" : "options";
    }
  },
  { immediate: true },
);

const shown = computed(() =>
  // nothing to compute while the window is closed
  props.config.wmWants === "show"
    ? runsOf(finished.value, period.value, localNow())
    : [],
);
const maps = computed(() => byMap(shown.value));
const latest = computed(() => shown.value.slice(-MAX_ROWS).reverse());

const tiles = computed(() => {
  const all = summary(shown.value);
  const party = t(":party_hint");
  return [
    { label: t(":maps"), value: all.count },
    { label: t(":average_map"), value: clock(all.average) },
    { label: t(":per_hour"), value: Math.round(all.perHour * 10) / 10 },
    { label: t(":deaths"), value: all.deaths, hint: party },
    { label: t(":in_maps"), value: duration(all.inMaps) },
    { label: t(":in_hideout"), value: duration(all.inHideout) },
    { label: t(":afk"), value: duration(all.afk) },
    {
      label: all.level ? t(":level_ups_to", [all.level]) : t(":level_ups"),
      value: all.levelUps,
      hint: party,
    },
  ];
});

function duration(ms: number) {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60
    ? t(":minutes", [minutes])
    : t(":hours", [Math.floor(minutes / 60), minutes % 60]);
}

function started(run: MapRun) {
  return DateTime.fromMillis(run.start, { zone: "utc" }).toLocaleString({
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
</script>

<style lang="postcss" module>
.window {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  margin: 12px auto 0;
  max-width: 52rem;
  max-height: 38rem;
  overflow: hidden;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 12px;
}

.table {
  width: 100%;

  & th {
    position: sticky;
    top: 0;
    padding: 4px 8px;
    background: var(--el-bg-solid);
    color: var(--el-text-3);
    font-size: 0.75rem;
    font-weight: 600;
    text-align: right;
    white-space: nowrap;
  }

  & td {
    padding: 2px 8px;
    text-align: right;
    white-space: nowrap;
  }

  & th:first-child,
  & td:first-child {
    width: 100%;
    text-align: left;
  }
}
</style>
