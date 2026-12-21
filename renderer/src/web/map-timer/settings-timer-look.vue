<template>
  <div :class="$style.look">
    <div :class="$style.stick">
      <div :class="$style.preview" data-preview>
        <MapTimerView :look="widget" :values="sample" :share="0.87" />
      </div>
    </div>

    <SettingGroup :title="t(':styles')">
      <div :class="$style.styles">
        <button
          v-for="(preview, name) in previews"
          :key="name"
          type="button"
          :class="[$style.tile, { [$style.chosen]: name === chosenStyle }]"
          :aria-pressed="name === chosenStyle"
          :data-style="name"
          @click="setStyle(String(name))"
        >
          <span :class="$style.sample">
            <MapTimerView :look="preview" :values="tileValues" :share="0.6" />
          </span>
          {{ t(`:style_${name}`) }}
        </button>
      </div>
      <LookSlider
        v-model="widget.size"
        :label="t(':size')"
        :min="SIZE.min"
        :max="SIZE.max"
        :step="10"
      />
    </SettingGroup>

    <SettingGroup :title="t(':shows')" :hint="t(':move_part')">
      <SettingRow :label="t(':lines')">
        <SettingChoice
          :model-value="widget.lines.length"
          :options="COUNTS"
          @update:model-value="setCount"
        />
      </SettingRow>
      <div
        v-for="(line, i) in widget.lines"
        :key="i"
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
            @pointerdown="startMove($event, part)"
          >
            <i class="fas fa-grip-vertical" :class="$style.grip" />
            {{ t(`:part_${part}`) }}
            <button
              type="button"
              :class="$style.remove"
              :title="t(':remove')"
              :aria-label="t(':remove')"
              @pointerdown.stop
              @click="remove(line, n)"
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
          type="button"
          :class="$style.add"
          :title="t(':add')"
          :aria-label="t(':add')"
          data-add
          @click="adding = adding === i ? null : i"
        >
          <i class="fas fa-plus" />
        </button>
        <div v-if="adding === i" :class="$style.menu" data-menu>
          <button
            v-for="part in unused"
            :key="part"
            type="button"
            @click="add(i, part)"
          >
            <span>{{ t(`:part_${part}`) }}</span>
            <em>{{ sample[part] }}</em>
          </button>
        </div>
      </div>
    </SettingGroup>

    <SettingGroup advanced :title="t(':colours')">
      <SettingSwitch
        v-model="widget.paceColours"
        :label="t(':pace_colours')"
        :hint="t(':pace_colours_hint')"
      />
      <SettingRow v-if="!widget.paceColours" :label="t(':time_colour')">
        <ColourChoice
          v-model="widget.timeColour"
          :own="ownLook(widget.layout, 'timeColour')"
          :colours="TEXT_COLOURS"
        />
      </SettingRow>
      <SettingRow :label="t(':text_colour')">
        <ColourChoice
          v-model="widget.textColour"
          :own="ownLook(widget.layout, 'textColour')"
          :colours="TEXT_COLOURS"
        />
      </SettingRow>
      <SettingRow :label="t(':background')">
        <ColourChoice
          v-model="widget.backColour"
          :own="ownLook(widget.layout, 'backColour')"
          :colours="BACK_COLOURS"
        />
      </SettingRow>
      <LookSlider
        v-if="widget.layout !== 'plain' || widget.backColour"
        v-model="widget.background"
        :label="t(':darkness')"
      />
    </SettingGroup>

    <SettingGroup advanced :title="t(':text')">
      <SettingRow :label="t(':font')">
        <SettingChoice
          v-model="font"
          list
          :options="choices('font', FONT_IDS)"
        />
      </SettingRow>
      <LookSlider
        v-model="widget.timeSize"
        :label="t(':time_size')"
        :min="TIME_SIZE.min"
        :max="TIME_SIZE.max"
        :step="10"
      />
      <SettingRow :label="t(':labels')">
        <SettingChoice
          v-model="widget.labels"
          :options="choices('labels', LABELS)"
        />
      </SettingRow>
      <SettingRow :label="t(':edge')">
        <SettingChoice v-model="edge" :options="choices('edge', EDGES)" />
      </SettingRow>
      <SettingRow :label="t(':align')">
        <SettingChoice v-model="align" :options="choices('align', aligns)" />
      </SettingRow>
    </SettingGroup>

    <SettingGroup advanced :title="t(':frame')">
      <SettingRow :label="t(':layout')">
        <SettingChoice
          v-model="widget.layout"
          :options="choices('layout', LAYOUTS)"
        />
      </SettingRow>
      <SettingRow :label="t(':border')">
        <SettingChoice v-model="border" :options="choices('border', BORDERS)" />
      </SettingRow>
      <SettingRow v-if="border !== 'none'" :label="t(':border_colour')">
        <ColourChoice
          v-model="widget.borderColour"
          own="#ffffff"
          :colours="BORDER_COLOURS"
        />
      </SettingRow>
      <template v-if="hasBox">
        <LookSlider
          v-model="radius"
          :label="t(':radius')"
          :min="RADIUS.min"
          :max="RADIUS.max"
          :step="1"
          unit=" px"
        />
        <SettingRow :label="t(':padding')">
          <SettingChoice
            v-model="widget.padding"
            :options="choices('padding', PADDINGS)"
          />
        </SettingRow>
      </template>
      <LookSlider
        v-model="widget.opacity"
        :label="t(':opacity')"
        :min="OPACITY.min"
        :max="OPACITY.max"
      />
      <SettingSwitch
        v-model="widget.paceLine"
        :label="t(':pace_line')"
        :hint="t(':pace_line_hint')"
      />
      <template v-if="widget.paceLine">
        <SettingRow :label="t(':pace_line_place')">
          <SettingChoice
            v-model="widget.paceLineTop"
            :options="[
              [true, t(':pace_line_top')],
              [false, t(':pace_line_bottom')],
            ]"
          />
        </SettingRow>
        <SettingRow :label="t(':pace_line_colour')">
          <ColourChoice
            v-model="widget.paceLineColour"
            :own="TEXT_COLOURS.gold"
            :colours="TEXT_COLOURS"
          />
        </SettingRow>
      </template>
    </SettingGroup>

    <button type="button" :class="$style.reset" @click="reset">
      {{ t(":look_reset") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { useI18nNs } from "@/web/i18n";
import { configProp, findWidget } from "../settings/utils";
import { SAMPLE, type Values } from "./map-parts";
import { useMapName } from "./map-name";
import { useMapTimer } from "./map-timer";
import {
  ALIGNS,
  arrange,
  BACK_COLOURS,
  BORDERS,
  defaultLook,
  EDGES,
  FONTS,
  LABELS,
  LAYOUTS,
  OPACITY,
  ownLook,
  PADDINGS,
  PARTS,
  RADIUS,
  SIZE,
  STYLE_LINES,
  styleName,
  styleOf,
  STYLES,
  TEXT_COLOURS,
  TIME_SIZE,
  type Font,
  type MapTimerWidget,
  type OwnKey,
  type Part,
  type TimerLook,
} from "./widget";

import SettingGroup from "../settings/SettingGroup.vue";
import SettingRow from "../settings/SettingRow.vue";
import SettingSwitch from "../settings/SettingSwitch.vue";
import SettingChoice from "../settings/SettingChoice.vue";
import ColourChoice from "./ColourChoice.vue";
import LookSlider from "./LookSlider.vue";
import MapTimerView from "./MapTimerView.vue";

const COUNTS = [1, 2, 3].map((count) => [count, String(count)] as const);
const FONT_IDS = Object.keys(FONTS) as Font[];
const { gold, orange, red, green, blue, violet, grey } = TEXT_COLOURS;
const BORDER_COLOURS = { gold, orange, red, green, blue, violet, grey };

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

const choices = <T extends string>(setting: string, values: readonly T[]) =>
  values.map((value) => [value, t(`:choice_${setting}_${value}`)] as const);

/** A field of the look; the layout's own value is saved as empty, so it
 * follows when the player changes the layout. */
function own<K extends OwnKey>(key: K, empty: TimerLook[K]) {
  type Value = Exclude<TimerLook[K], "" | null>;
  return computed<Value>({
    get: () =>
      (widget.value[key] === empty
        ? ownLook(widget.value.layout, key)
        : widget.value[key]) as Value,
    set(value) {
      (widget.value as TimerLook)[key] =
        value === ownLook(widget.value.layout, key) ? empty : value;
    },
  });
}
const font = own("font", "");
const edge = own("edge", "");
const align = own("align", "");
const border = own("border", "");
const radius = own("radius", null);

const hasBox = computed(
  () =>
    widget.value.layout !== "plain" ||
    Boolean(widget.value.backColour) ||
    border.value !== "none",
);
// two columns are for plain text only
const aligns = computed(() =>
  ALIGNS.filter(
    (value) => value !== "justify" || widget.value.layout === "plain",
  ),
);
watch(
  () => widget.value.layout,
  (layout) => {
    if (layout !== "plain" && widget.value.align === "justify") {
      widget.value.align = "";
    }
  },
);

const tileValues = computed<Values>(() => ({
  time: SAMPLE.time,
  name: t(":map"),
  deaths: SAMPLE.deaths,
}));
const previews: Record<string, TimerLook> = Object.fromEntries(
  Object.keys(STYLES).map((name) => [
    name,
    {
      ...styleOf(name),
      size: 70,
      lines:
        STYLE_LINES[name] === 1 ? [["time", "deaths"]] : [["name"], ["time"]],
    },
  ]),
);
const chosenStyle = computed(() => styleName(widget.value));

// the player's lines, while a style shows them in fewer
let usual: Part[][] | null = null;

function setStyle(name: string) {
  const { lines } = widget.value;
  const count = STYLE_LINES[name];
  Object.assign(widget.value, styleOf(name));
  if (count && count !== lines.length) {
    usual ??= lines;
    widget.value.lines = arrange(lines.flat(), count);
  } else if (!count && usual) {
    widget.value.lines = usual;
    usual = null;
  }
}

function setLines(lines: Part[][]) {
  usual = null;
  widget.value.lines = lines;
}

function setCount(count: number) {
  setLines(arrange(widget.value.lines.flat(), count));
}

function remove(line: Part[], n: number) {
  usual = null;
  line.splice(n, 1);
}

function reset() {
  usual = null;
  Object.assign(widget.value, defaultLook());
}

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
  usual = null;
  widget.value.lines[line].push(part);
  if (!unused.value.length) adding.value = null;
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
    setLines(lines);
  }
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", drop);
}
</script>

<style lang="postcss" module>
.look {
  margin-top: 1rem;
}

/* the preview stays in sight while its settings scroll */
.stick {
  position: sticky;
  z-index: 15;
  top: 0;
  margin-bottom: 0.75rem;
  padding: 0.375rem 0;
  background: var(--el-bg-solid);
}

/* the padding of the page above it */
.stick::before {
  position: absolute;
  right: 0;
  bottom: 100%;
  left: 0;
  height: 12px;
  background: inherit;
  content: "";
}

.preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 7.5rem;
  padding: 0.75rem 1rem;
  overflow: hidden;
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
}

/* the colours of a map in the game */
.preview,
.sample {
  background:
    radial-gradient(
      ellipse at 30% 20%,
      rgba(150, 130, 90, 0.35),
      transparent 60%
    ),
    linear-gradient(160deg, #3a3427, #1c1a15 55%, #0f0e0c);
}

.styles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.25rem;
  color: var(--el-text-2);
  font-size: 0.75rem;
  line-height: 1rem;
  text-align: center;
}

.sample {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 4rem;
  overflow: hidden;
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
  transition: border-color var(--el-dur) var(--el-ease);
}

.tile:hover .sample {
  border-color: var(--el-border-strong);
}

.tile.chosen {
  color: var(--el-accent);
}

.tile.chosen .sample {
  border-color: var(--el-accent);
}

.line {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  min-height: 2.5rem;
  padding: 6px 12px;
}

.target {
  background: var(--el-accent-soft);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 4px 3px 9px;
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-chip);
  background: var(--el-bg-raised-solid);
  font-size: 0.8125rem;
  white-space: nowrap;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.moving {
  opacity: 0.45;
}

.grip {
  color: var(--el-text-3);
  font-size: 0.6875rem;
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
  width: 1.75rem;
  height: 1.5rem;
  border: 1px dashed var(--el-accent-line);
  border-radius: var(--el-radius-chip);
  color: var(--el-accent);
  font-size: 0.6875rem;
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

.reset {
  margin-top: 1rem;
  color: var(--el-accent);
}

.reset:hover {
  text-decoration: underline;
}
</style>
