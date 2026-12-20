<template>
  <div
    :class="[
      $style.timer,
      $style[look.layout],
      { [$style.one]: one, [$style.paused]: paused },
    ]"
    :style="style"
  >
    <div v-if="waiting" :class="$style.waiting">{{ waiting }}</div>
    <template v-else-if="look.layout === 'plain'">
      <template v-if="one">
        <span
          v-for="s in rows.lines[0] ?? []"
          :key="s.part"
          :class="$style.pair"
        >
          <span
            v-if="s.part !== 'name' && s.part !== 'time'"
            :class="$style.label"
          >
            {{ t(`:label_${s.part}`) }}
          </span>
          <span :class="valueClass(s)"
            ><i
              v-if="s.part === 'time' && paused"
              class="fas fa-pause"
              :class="$style.pause"
            />{{ s.value }}</span
          >
        </span>
      </template>
      <template v-else>
        <template v-for="line in rows.lines" :key="line[0].part">
          <span :class="$style.label">{{ t(`:label_${line[0].part}`) }}</span>
          <span :class="$style.value">
            <span :class="valueClass(line[0])"
              ><i
                v-if="line[0].part === 'time' && paused"
                class="fas fa-pause"
                :class="$style.pause"
              />{{ line[0].value }}</span
            >
            <span
              v-for="s in line.slice(1)"
              :key="s.part"
              :class="valueClass(s)"
              >, {{ phrase(s) }}</span
            >
          </span>
        </template>
      </template>
    </template>
    <template v-else>
      <div v-if="rows.aside" :class="$style.time">
        <i v-if="paused" class="fas fa-pause" :class="$style.pause" />{{
          rows.aside.value
        }}
      </div>
      <div v-if="rows.lines.length" :class="$style.lines">
        <div
          v-for="(line, i) in one ? [rows.lines.flat()] : rows.lines"
          :key="i"
          :class="$style.line"
        >
          <template v-for="(s, n) in line" :key="s.part">
            <i v-if="n && one && look.layout === 'box'" :class="$style.sep" />
            <span v-else-if="n" :class="$style.dot">·</span>
            <span v-if="s.part === 'time'" :class="$style.time">
              <i v-if="paused" class="fas fa-pause" :class="$style.pause" />{{
                s.value
              }}
            </span>
            <span v-else :class="valueClass(s)">{{ phrase(s) }}</span>
          </template>
        </div>
      </div>
    </template>
    <div v-if="look.paceLine && share != null && !waiting" :class="$style.bar">
      <i
        :class="{ [$style.over]: share > 1 }"
        :style="{ width: `${Math.min(share, 1) * 100}%` }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useCssModule } from "vue";
import { useI18nNs } from "@/web/i18n";
import { timerRows, type Shown, type Values } from "./map-parts";
import type { TimerLook } from "./widget";

const props = defineProps<{
  look: TimerLook;
  values: Values;
  /** of the average time */
  share?: number;
  paused?: boolean;
  /** no map yet */
  waiting?: string;
}>();

const { t } = useI18nNs("map_timer");
const $style = useCssModule();

const rows = computed(() => timerRows(props.look, props.values));
const one = computed(() => props.look.lines.length === 1);

const style = computed(() => ({
  "zoom": props.look.size / 100,
  "--time":
    props.look.timeColour ||
    (props.look.layout === "big" ? "var(--el-accent)" : "var(--el-text)"),
  "--bg": props.look.background / 100,
}));

const phrase = (s: Shown) => t(`:phrase_${s.part}`, [s.value]);

function valueClass(s: Shown) {
  if (s.part === "time") return $style.timeValue;
  if (s.part === "name") return $style.name;
  if (s.part === "pace") {
    return s.value.startsWith("-") ? $style.faster : $style.slower;
  }
  return undefined;
}
</script>

<style lang="postcss" module>
.timer {
  position: relative;
  color: var(--el-text-2);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.time,
.timeValue {
  color: var(--time);
  font-weight: 600;
}

.paused .time,
.paused .timeValue {
  color: var(--el-text-3);
}

.pause {
  margin-right: 8px;
  font-size: 0.75rem;
  vertical-align: middle;
}

.dot {
  margin: 0 0.4em;
  color: var(--el-text-3);
}

.faster {
  color: var(--el-positive);
}

.slower {
  color: var(--el-negative);
}

.waiting {
  font-size: 0.8125rem;
  line-height: 1.125rem;
}

.lines {
  min-width: 0;
}

.line {
  display: flex;
  align-items: baseline;
  justify-content: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.12);
}

.bar > i {
  display: block;
  height: 100%;
  background: var(--el-accent);
}

.bar > i.over {
  background: var(--el-negative);
}

/* Box: the look of the first version */
.box {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 8.5rem;
  max-width: 15rem;
  padding: 4px 12px 6px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, calc(var(--bg) * 0.14));
  border-radius: var(--el-radius-control);
  background: rgba(12, 14, 18, var(--bg));
  font-size: 0.8125rem;
  line-height: 1.125rem;
  text-align: center;
}

.box .time {
  font-size: 1.625rem;
  line-height: 1.875rem;
}

.box.one {
  flex-direction: row;
  max-width: 28rem;
  padding: 3px 12px;
}

.box.one .line {
  align-items: center;
  gap: 12px;
}

.box.one .time {
  font-size: 1.25rem;
  line-height: 1.625rem;
}

.sep {
  width: 1px;
  height: 14px;
  background: var(--el-border-strong);
}

/* Plain text: no box, like the numbers of the game's globes */
.plain {
  display: grid;
  grid-template-columns: auto auto;
  column-gap: 18px;
  font-family: Exo2, var(--el-font);
  font-size: 1.125rem;
  line-height: 1.5625rem;
  text-shadow:
    0 0 1px #000,
    0 0 2px #000,
    0 1px 3px #000,
    0 0 8px #000,
    0 0 12px rgba(0, 0, 0, 0.8);
}

.plain .label {
  color: #c9c2b5;
}

.plain .value {
  max-width: 16rem;
  overflow: hidden;
  color: #f1ede4;
  font-weight: 500;
  text-align: right;
  text-overflow: ellipsis;
}

.plain .waiting {
  grid-column: 1 / -1;
}

.plain .name {
  color: #f1ede4;
}

.plain .timeValue {
  font-weight: 600;
}

.plain .bar {
  bottom: -5px;
  box-shadow: 0 0 3px #000;
}

.plain.one {
  display: flex;
  gap: 14px;
}

.plain.one .pair {
  display: flex;
  gap: 6px;
}

.plain.one .pair > :last-child {
  color: #f1ede4;
  font-weight: 500;
}

.plain.one .pair > .timeValue {
  color: var(--time);
  font-weight: 600;
}

.plain.paused .timeValue {
  color: var(--el-text-3);
}

/* Big time: the time large on the left, the rest next to it */
.big {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 26rem;
  padding: 5px 14px 8px 12px;
  overflow: hidden;
  border-radius: 6px;
  background: linear-gradient(
    90deg,
    rgba(12, 14, 18, calc(var(--bg) + 0.2)),
    rgba(12, 14, 18, calc(var(--bg) - 0.07))
  );
  font-size: 0.8125rem;
  line-height: 1.125rem;
}

.big > .time {
  font-size: 1.875rem;
  line-height: 2.25rem;
  letter-spacing: -0.01em;
}

.big > .time + .lines {
  padding-left: 12px;
  border-left: 1px solid var(--el-border-strong);
}

.big .line {
  justify-content: flex-start;
}

.big .name {
  color: var(--el-text);
  font-weight: 600;
}

.big.one {
  padding: 3px 12px 6px;
}

.big.one > .time {
  font-size: 1.25rem;
  line-height: 1.625rem;
}
</style>
