<template>
  <div
    :class="[
      $style.timer,
      $style[look.layout],
      $style[shown.align],
      $style[shown.edge],
      { [$style.one]: one, [$style.paused]: paused, [$style.framed]: framed },
      { [$style.bare]: look.labels === 'none' },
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
            v-if="
              s.part !== 'name' && s.part !== 'time' && look.labels !== 'none'
            "
            :class="$style.label"
            ><i v-if="icon(s)" class="fas" :class="icon(s)" /><template
              v-else
              >{{ t(`:label_${s.part}`) }}</template
            ></span
          >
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
          <span v-if="look.labels !== 'none'" :class="$style.label"
            ><i
              v-if="look.labels === 'icons'"
              class="fas"
              :class="PART_ICONS[line[0].part]"
            /><template v-else>{{
              t(`:label_${line[0].part}`)
            }}</template></span
          >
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
              ><template v-if="icon(s)"
                >, <i class="fas" :class="[icon(s), $style.icon]" />{{
                  s.value
                }}</template
              ><template v-else>, {{ phrase(s) }}</template></span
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
          :class="[$style.line, { [$style.named]: hasName(line) }]"
        >
          <template v-for="(s, n) in line" :key="s.part">
            <i v-if="n && one && look.layout === 'box'" :class="$style.sep" />
            <span v-else-if="n" :class="$style.dot">·</span>
            <span v-if="s.part === 'time'" :class="$style.time">
              <i v-if="paused" class="fas fa-pause" :class="$style.pause" />{{
                s.value
              }}
            </span>
            <span v-else :class="valueClass(s)"
              ><i
                v-if="icon(s)"
                class="fas"
                :class="[icon(s), $style.icon]"
              />{{ phrase(s) }}</span
            >
          </template>
        </div>
      </div>
    </template>
    <div
      v-if="look.paceLine && share != null && !waiting"
      :class="[$style.bar, { [$style.top]: look.paceLineTop }]"
    >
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
import { PART_ICONS, timerRows, type Shown, type Values } from "./map-parts";
import { FONTS, ownLook, type TimerLook } from "./widget";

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

const shown = computed(() => ({
  align: props.look.align || ownLook(props.look.layout, "align"),
  edge: props.look.edge || ownLook(props.look.layout, "edge"),
}));

const PADDING = { compact: 0.5, normal: 1, roomy: 1.7 };
const BORDER = {
  none: "0 none",
  thin: "1px solid",
  thick: "2px solid",
  double: "3px double",
};

/** Plain text only has a box when the player gives it one. */
const framed = computed(
  () =>
    props.look.layout === "plain" &&
    Boolean(props.look.backColour || (props.look.border || "none") !== "none"),
);

function border({ layout, border, borderColour }: TimerLook) {
  // the layout's own frame follows the background: see the styles
  if (!border && !borderColour) return undefined;
  const width = BORDER[border || ownLook(layout, "border")];
  return `${width} ${borderColour || "rgba(255, 255, 255, 0.24)"}`;
}

const rgb = (colour: string) =>
  [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)).join(", ");

function timeColour(look: TimerLook, share?: number) {
  if (look.paceColours && share != null) {
    return share > 1 ? "var(--el-negative)" : "var(--el-positive)";
  }
  if (look.timeColour) return look.timeColour;
  return look.layout === "big" ? "var(--el-accent)" : "var(--el-text)";
}

const style = computed(() => {
  const { look, share } = props;
  return {
    "zoom": look.size / 100,
    "opacity": look.opacity < 100 ? look.opacity / 100 : undefined,
    "border": border(look),
    "borderRadius": look.radius == null ? undefined : `${look.radius}px`,
    "fontFamily": look.font ? FONTS[look.font] : undefined,
    "fontStretch": look.font === "narrow" ? "75%" : undefined,
    "--time": timeColour(look, share),
    "--time-size": look.timeSize / 100,
    "--text": look.textColour || undefined,
    "--bg": look.background / 100,
    "--back": look.backColour ? rgb(look.backColour) : undefined,
    "--pad": PADDING[look.padding],
    "--pace": look.paceLineColour || undefined,
  };
});

const hasName = (line: Shown[]) => line.some(({ part }) => part === "name");

// the time and the map speak for themselves
const icon = (s: Shown) =>
  props.look.labels === "icons" && s.part !== "time" && s.part !== "name"
    ? PART_ICONS[s.part]
    : undefined;

const phrase = (s: Shown) =>
  props.look.labels === "words" ? t(`:phrase_${s.part}`, [s.value]) : s.value;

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
  color: var(--text, var(--el-text-2));
  white-space: nowrap;
  font-variant-numeric: lining-nums tabular-nums;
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

.icon {
  margin-right: 0.35em;
  font-size: 0.85em;
  opacity: 0.75;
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

.left .line {
  justify-content: flex-start;
}

.right .line {
  justify-content: flex-end;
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

.bar.top {
  top: 0;
  bottom: auto;
}

.bar > i {
  display: block;
  height: 100%;
  background: var(--pace, var(--el-accent));
}

.bar > i.over {
  background: var(--el-negative);
}

.shadow {
  text-shadow:
    0 0 1px #000,
    0 0 2px #000,
    0 1px 3px #000,
    0 0 8px #000,
    0 0 12px rgba(0, 0, 0, 0.8);
}

.outline {
  text-shadow:
    -1px -1px 0 #000,
    0 -1px 0 #000,
    1px -1px 0 #000,
    1px 0 0 #000,
    1px 1px 0 #000,
    0 1px 0 #000,
    -1px 1px 0 #000,
    -1px 0 0 #000,
    0 0 3px #000;
}

/* Box: the look of the first version */
.box {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: calc(8.5rem * min(var(--pad), 1));
  max-width: 36rem;
  padding: calc(4px * var(--pad)) calc(12px * var(--pad)) calc(6px * var(--pad));
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, calc(var(--bg) * 0.14));
  border-radius: var(--el-radius-control);
  background: rgba(var(--back, 12, 14, 18), var(--bg));
  font-size: 0.8125rem;
  line-height: 1.125rem;
  text-align: center;
}

/* a long name of a map gives way, everything else is shown in full */
.box:not(.one) .named {
  max-width: calc(13.375rem * max(var(--time-size), 1));
  margin: 0 auto;
}

.box.left:not(.one) .named {
  margin-left: 0;
}

.box.right:not(.one) .named {
  margin-right: 0;
}

.box.left {
  align-items: flex-start;
  text-align: left;
}

.box.right {
  align-items: flex-end;
  text-align: right;
}

.box .time {
  font-size: calc(1.625rem * var(--time-size));
  line-height: calc(1.875rem * var(--time-size));
}

.box.one {
  flex-direction: row;
  max-width: 28rem;
  padding: calc(3px * var(--pad)) calc(12px * max(var(--pad), 0.8));
}

.box.one .line {
  align-items: center;
  gap: 12px;
}

.box.one .time {
  font-size: calc(1.25rem * var(--time-size));
  line-height: calc(1.625rem * var(--time-size));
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
  align-items: baseline;
  column-gap: 18px;
  font-family: Exo2, var(--el-font);
  font-size: 1.125rem;
  line-height: 1.5625rem;
}

.plain.framed {
  padding: calc(5px * var(--pad)) calc(12px * var(--pad)) calc(7px * var(--pad));
  overflow: hidden;
  border-radius: var(--el-radius-control);
  background: rgba(var(--back, 0, 0, 0), var(--bg));
}

.plain .label > i {
  font-size: 0.85em;
}

.plain .label {
  color: var(--text, #c9c2b5);
}

.plain .value {
  max-width: 16rem;
  overflow: hidden;
  color: var(--text, #f1ede4);
  font-weight: 500;
  text-align: right;
  text-overflow: ellipsis;
}

.plain.left .value,
.plain.center .value {
  text-align: left;
}

.plain.center .label,
.plain.right .label {
  text-align: right;
}

.plain.bare {
  grid-template-columns: auto;
}

.plain.bare.center .value {
  text-align: center;
}

.plain .waiting {
  grid-column: 1 / -1;
}

.plain .name {
  color: var(--text, #f1ede4);
}

.plain .timeValue {
  font-size: calc(1em * var(--time-size));
  line-height: calc(1.5625rem * var(--time-size));
  font-weight: 600;
}

.plain:not(.framed) .bar {
  bottom: -5px;
  box-shadow: 0 0 3px #000;
}

.plain:not(.framed) .bar.top {
  top: -5px;
}

.plain.one {
  display: flex;
  gap: 14px;
}

.plain.one .pair {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.plain.one .pair > :last-child {
  color: var(--text, #f1ede4);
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
  --side: 90deg;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: calc(26rem * max(var(--time-size), 1));
  padding: calc(5px * var(--pad)) calc(14px * var(--pad)) calc(8px * var(--pad))
    calc(12px * var(--pad));
  overflow: hidden;
  border-radius: 6px;
  background: linear-gradient(
    var(--side),
    rgba(var(--back, 12, 14, 18), calc(var(--bg) + 0.2)),
    rgba(var(--back, 12, 14, 18), calc(var(--bg) - 0.07))
  );
  font-size: 0.8125rem;
  line-height: 1.125rem;
}

.big > .time {
  font-size: calc(1.875rem * var(--time-size));
  line-height: calc(2.25rem * var(--time-size));
  letter-spacing: -0.01em;
}

.big > .time + .lines {
  padding-left: 12px;
  border-left: 1px solid var(--el-border-strong);
}

.big .name {
  color: var(--text, var(--el-text));
  font-weight: 600;
}

.big.one {
  padding: calc(3px * var(--pad)) calc(12px * var(--pad)) calc(6px * var(--pad));
}

.big.one > .time {
  font-size: calc(1.25rem * var(--time-size));
  line-height: calc(1.625rem * var(--time-size));
}

/* the time on the right, for the right edge of the screen */
.big.right {
  --side: 270deg;
  flex-direction: row-reverse;
}

.big.right > .time + .lines {
  padding: 0 12px 0 0;
  border: 0;
  border-right: 1px solid var(--el-border-strong);
}

/* the time above the rest */
.big.center {
  --side: 180deg;
  flex-direction: column;
  gap: 0;
  text-align: center;
}

.big.center > .time + .lines {
  padding: 0;
  border: 0;
}
</style>
