<template>
  <div>
    <h3 class="el-section-title mb-3">{{ t(":look") }}</h3>
    <div :class="$style.preview">
      <span :class="$style.previewLabel">{{ t(":preview") }}</span>
      <MapTimerView :look="widget" :values="sample" :share="0.87" />
    </div>
    <div :class="$style.form">
      <span>{{ t(":layout") }}</span>
      <div class="el-seg w-max">
        <button
          v-for="layout in LAYOUTS"
          :key="layout"
          :class="{ 'is-active': widget.layout === layout }"
          @click="widget.layout = layout"
        >
          {{ t(`:layout_${layout}`) }}
        </button>
      </div>
      <span>{{ t(":lines") }}</span>
      <div class="el-seg w-max">
        <button
          v-for="count in [1, 2, 3]"
          :key="count"
          :class="{ 'is-active': widget.lines.length === count }"
          @click="widget.lines = arrange(widget.lines.flat(), count)"
        >
          {{ count }}
        </button>
      </div>
      <template v-for="(line, i) in widget.lines" :key="i">
        <span>{{ t(":line", [i + 1]) }}</span>
        <div
          :class="[$style.line, { [$style.target]: moving?.to?.line === i }]"
          :data-line="i"
        >
          <template v-for="(part, n) in line" :key="part">
            <i
              v-if="moving?.to?.line === i && moving.to.at === n"
              :class="$style.caret"
            />
            <span
              :class="[$style.chip, { [$style.moving]: moving?.part === part }]"
              data-part
            >
              <i
                class="fas fa-grip-vertical"
                :class="$style.grip"
                :title="t(':move_part')"
                @pointerdown="startMove($event, part)"
              />
              {{ t(`:part_${part}`) }}
              <button
                :class="$style.remove"
                :title="t(':remove')"
                @click="line.splice(n, 1)"
              >
                <i class="fas fa-times" />
              </button>
            </span>
          </template>
          <i
            v-if="moving?.to?.line === i && moving.to.at === line.length"
            :class="$style.caret"
          />
          <button
            v-if="unused.length"
            :class="$style.add"
            data-add
            @click="adding = adding === i ? null : i"
          >
            <i class="fas fa-plus" /> {{ t(":add") }}
          </button>
          <div v-if="adding === i" :class="$style.menu" data-menu>
            <button v-for="part in unused" :key="part" @click="add(i, part)">
              <span>{{ t(`:part_${part}`) }}</span>
              <em>{{ sample[part] }}</em>
            </button>
          </div>
        </div>
      </template>
      <span>{{ t(":size") }}</span>
      <label :class="$style.slider">
        <input
          v-model.number="widget.size"
          type="range"
          :min="SIZE.min"
          :max="SIZE.max"
          step="10"
        />
        {{ widget.size }}%
      </label>
      <template v-if="widget.layout !== 'plain'">
        <span>{{ t(":background") }}</span>
        <label :class="$style.slider">
          <input
            v-model.number="widget.background"
            type="range"
            min="0"
            max="100"
            step="5"
          />
          {{ widget.background }}%
        </label>
      </template>
      <span>{{ t(":time_colour") }}</span>
      <div class="flex gap-2.5">
        <button
          v-for="(colour, name) in TIME_COLOURS"
          :key="name"
          :class="[$style.swatch, { [$style.chosen]: colour === timeColour }]"
          :style="{ background: colour }"
          :title="t(`:colour_${name}`)"
          :aria-pressed="colour === timeColour"
          @click="widget.timeColour = colour"
        />
      </div>
      <span />
      <ui-checkbox v-model="widget.paceLine">{{ t(":pace_line") }}</ui-checkbox>
      <span />
      <button class="w-max text-accent underline" @click="reset">
        {{ t(":look_reset") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { useEventListener } from "@vueuse/core";
import { useI18nNs } from "@/web/i18n";
import { configProp, findWidget } from "../settings/utils";
import { SAMPLE, type Values } from "./map-parts";
import { useMapName } from "./map-name";
import { useMapTimer } from "./map-timer";
import {
  arrange,
  defaultLook,
  LAYOUTS,
  PARTS,
  SIZE,
  TIME_COLOURS,
  type MapTimerWidget,
  type Part,
} from "./widget";

import MapTimerView from "./MapTimerView.vue";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";

const props = defineProps(configProp());

const { t } = useI18nNs("map_timer");
const mapName = useMapName();
const { current, finished } = useMapTimer();

const widget = computed(() =>
  findWidget<MapTimerWidget>("map-timer", props.config)!,
);

// the player's own last map, in the language of the game
const sample = computed<Values>(() => {
  const run = current.value ?? finished.value[finished.value.length - 1];
  return { ...SAMPLE, name: run ? mapName(run) : t(":sample_map") };
});

const timeColour = computed(
  () =>
    widget.value.timeColour ||
    (widget.value.layout === "big" ? TIME_COLOURS.gold : TIME_COLOURS.white),
);

const unused = computed(() =>
  PARTS.filter((part) => !widget.value.lines.flat().includes(part)),
);

const adding = shallowRef<number | null>(null);
useEventListener(document, "pointerdown", (e) => {
  if (!(e.target as Element).closest?.("[data-menu], [data-add]")) {
    adding.value = null;
  }
});

function add(line: number, part: Part) {
  widget.value.lines[line].push(part);
  if (!unused.value.length) adding.value = null;
}

function reset() {
  Object.assign(widget.value, defaultLook());
}

interface Place {
  line: number;
  at: number;
}
const moving = shallowRef<{ part: Part; to?: Place } | null>(null);

/** The line under the pointer, and the part to go before. */
function placeAt(x: number, y: number): Place | undefined {
  const line = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-line]");
  if (!line) return;
  const chips = Array.from(line.querySelectorAll("[data-part]"), (chip) =>
    chip.getBoundingClientRect(),
  );
  const at = chips.findIndex(
    (r) => y < r.top || (y <= r.bottom && x < r.left + r.width / 2),
  );
  return { line: Number(line.dataset.line), at: at < 0 ? chips.length : at };
}

function startMove(e: PointerEvent, part: Part) {
  if (e.button !== 0) return;
  e.preventDefault();
  moving.value = { part };
  function move({ clientX, clientY }: PointerEvent) {
    moving.value = { part, to: placeAt(clientX, clientY) };
  }
  function drop() {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", drop);
    const to = moving.value?.to;
    moving.value = null;
    if (!to) return;
    const lines = widget.value.lines.map((line) => line.slice());
    const from = lines.findIndex((line) => line.includes(part));
    const index = lines[from].indexOf(part);
    lines[from].splice(index, 1);
    const at = from === to.line && index < to.at ? to.at - 1 : to.at;
    lines[to.line].splice(at, 0, part);
    widget.value.lines = lines;
  }
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", drop);
}
</script>

<style lang="postcss" module>
.preview {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 8rem;
  margin-bottom: 1rem;
  padding: 2rem 1rem 1.25rem;
  overflow: hidden;
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
  /* the colours of a map in the game */
  background:
    radial-gradient(
      ellipse at 30% 20%,
      rgba(150, 130, 90, 0.35),
      transparent 60%
    ),
    linear-gradient(160deg, #3a3427, #1c1a15 55%, #0f0e0c);
}

.previewLabel {
  position: absolute;
  left: 10px;
  top: 7px;
  padding: 1px 8px;
  border-radius: var(--el-radius-chip);
  background: rgba(12, 14, 18, 0.7);
  color: var(--el-text-2);
  font-size: 0.75rem;
}

.form {
  display: grid;
  grid-template-columns: 9rem minmax(0, 1fr);
  gap: 0.75rem 1rem;
  align-items: center;
}

.form > span {
  color: var(--el-text-2);
}

.line {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  min-height: 2.5rem;
  padding: 6px 8px;
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
  background: var(--el-bg-sunken);
}

.target {
  border-color: var(--el-accent-line);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 4px 3px 9px;
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-chip);
  background: var(--el-bg-raised-solid);
  font-size: 0.8125rem;
  white-space: nowrap;
}

.moving {
  opacity: 0.45;
}

.grip {
  color: var(--el-text-3);
  font-size: 0.6875rem;
  cursor: grab;
  touch-action: none;
}

.remove {
  padding: 0 5px;
  color: var(--el-text-3);
  font-size: 0.625rem;
}

.remove:hover {
  color: var(--el-text);
}

.caret {
  align-self: stretch;
  width: 2px;
  margin: 0 -4px;
  border-radius: 1px;
  background: var(--el-accent);
}

.add {
  padding: 3px 8px;
  border: 1px dashed var(--el-accent-line);
  border-radius: var(--el-radius-chip);
  color: var(--el-accent);
  font-size: 0.8125rem;
}

.menu {
  position: absolute;
  z-index: 10;
  right: 0;
  top: calc(100% + 4px);
  width: 19rem;
  padding: 6px;
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-menu);
  background: var(--el-bg-raised-solid);
  box-shadow: var(--el-shadow);
}

.menu > button {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  padding: 5px 10px;
  border-radius: var(--el-radius-chip);
  font-size: 0.8125rem;
  text-align: left;
}

.menu > button:hover {
  background: var(--el-bg-hover);
}

.menu em {
  color: var(--el-text-3);
  font-style: normal;
  font-variant-numeric: tabular-nums;
}

.slider {
  display: flex;
  align-items: center;
  gap: 12px;
  font-variant-numeric: tabular-nums;
}

.slider > input {
  width: 15rem;
  accent-color: var(--el-accent);
}

.swatch {
  width: 24px;
  height: 24px;
  border: 1px solid var(--el-border-strong);
  border-radius: 999px;
}

.chosen {
  box-shadow:
    0 0 0 2px var(--el-bg-solid),
    0 0 0 4px var(--el-accent);
}
</style>
