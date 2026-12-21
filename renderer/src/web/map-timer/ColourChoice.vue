<template>
  <div ref="root" :class="$style.root">
    <button
      v-for="{ colour, name } in swatches"
      :key="colour"
      type="button"
      :class="[
        $style.swatch,
        { [$style.chosen]: colour === current, [$style.none]: !colour },
      ]"
      :style="{ background: colour || undefined }"
      :title="name"
      :aria-label="name"
      :aria-pressed="colour === current"
      @click="emit('update:modelValue', colour === own ? '' : colour)"
    />
    <button
      type="button"
      :class="[
        $style.swatch,
        $style.any,
        { [$style.chosen]: custom, [$style.filled]: custom },
      ]"
      :style="{ background: custom ? current : undefined }"
      :title="t(':colour_custom')"
      :aria-label="t(':colour_custom')"
      :aria-expanded="open"
      data-custom
      @click="toggle"
    />
    <div v-if="open" ref="picker" :class="$style.picker" data-picker>
      <div
        ref="square"
        :class="$style.square"
        :style="{ '--hue': `hsl(${hsv.h} 100% 50%)` }"
        role="slider"
        tabindex="0"
        :aria-label="t(':colour_custom')"
        :aria-valuetext="hex"
        @pointerdown="startPick"
        @keydown="nudge"
      >
        <i
          :class="$style.dot"
          :style="{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            background: hex,
          }"
        />
      </div>
      <input
        :value="hsv.h"
        type="range"
        min="0"
        max="359"
        :class="$style.hue"
        :aria-label="t(':colour_hue')"
        @input="pick({ h: Number(($event.target as HTMLInputElement).value) })"
      />
      <input
        :value="hex"
        class="el-input"
        :class="$style.hex"
        maxlength="7"
        spellcheck="false"
        :aria-label="t(':colour_code')"
        @input="type(($event.target as HTMLInputElement).value)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, shallowRef } from "vue";
import { useEventListener } from "@vueuse/core";
import { useI18nNs } from "@/web/i18n";
import { toHex, toHsv, type Hsv } from "./colour";
import { isColour } from "./widget";

/** Ready-made colours and any other. The browser's own colour window would
 * take the focus from the overlay, so the picker is part of the page. */
const props = defineProps<{
  /** empty: `own` */
  modelValue: string;
  /** the colour of the layout itself; empty for none */
  own: string;
  colours: Record<string, string>;
}>();
const emit = defineEmits<{ "update:modelValue": [colour: string] }>();

const { t } = useI18nNs("map_timer");

const current = computed(() => props.modelValue || props.own);

const swatches = computed(() => {
  const named = Object.entries(props.colours).map(([name, colour]) => ({
    colour,
    name: t(`:colour_${name}`),
  }));
  if (named.some(({ colour }) => colour === props.own)) return named;
  const name = props.own ? t(":colour_own") : t(":colour_none");
  return [{ colour: props.own, name }, ...named];
});
const custom = computed(
  () => !swatches.value.some(({ colour }) => colour === current.value),
);

const root = shallowRef<HTMLElement | null>(null);
const square = shallowRef<HTMLElement | null>(null);
const picker = shallowRef<HTMLElement | null>(null);
const open = shallowRef(false);
// kept while picking: black and white have no hue of their own
const hsv = shallowRef<Hsv>({ h: 0, s: 0, v: 0 });
const hex = computed(() => toHex(hsv.value));

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  hsv.value = toHsv(current.value || "#808895");
  await nextTick();
  picker.value?.scrollIntoView({ block: "nearest" });
}

useEventListener(document, "pointerdown", (e) => {
  if (!root.value?.contains(e.target as Node)) open.value = false;
});

function pick(change: Partial<Hsv>) {
  hsv.value = { ...hsv.value, ...change };
  emit("update:modelValue", hex.value);
}

function type(text: string) {
  const colour = text.trim().replace(/^#?/, "#").toLowerCase();
  if (!isColour(colour)) return;
  hsv.value = toHsv(colour);
  emit("update:modelValue", colour);
}

const share = (value: number) => Math.min(Math.max(value, 0), 1);

function startPick(e: PointerEvent) {
  if (e.button !== 0) return;
  const target = square.value!;
  target.setPointerCapture(e.pointerId);
  const { left, top, width, height } = target.getBoundingClientRect();
  const move = ({ clientX, clientY }: PointerEvent) => {
    pick({
      s: share((clientX - left) / width),
      v: 1 - share((clientY - top) / height),
    });
  };
  move(e);
  target.addEventListener("pointermove", move);
  target.addEventListener(
    "lostpointercapture",
    () => target.removeEventListener("pointermove", move),
    { once: true },
  );
}

function nudge(e: KeyboardEvent) {
  const { s, v } = hsv.value;
  if (e.key === "ArrowLeft") pick({ s: share(s - 0.02) });
  else if (e.key === "ArrowRight") pick({ s: share(s + 0.02) });
  else if (e.key === "ArrowUp") pick({ v: share(v + 0.02) });
  else if (e.key === "ArrowDown") pick({ v: share(v - 0.02) });
  else return;
  e.preventDefault();
}
</script>

<style lang="postcss" module>
.root {
  position: relative;
  display: flex;
  gap: 8px;
}

.swatch {
  width: 1.25rem;
  height: 1.25rem;
  border: 1px solid var(--el-border-strong);
  border-radius: 999px;
}

.none {
  background: linear-gradient(
    135deg,
    transparent 46%,
    var(--el-negative) 46% 54%,
    transparent 54%
  );
}

.any:not(.filled) {
  background: conic-gradient(
    #f87171,
    #fbbf24,
    #4ade80,
    #38bdf8,
    #818cf8,
    #e879f9,
    #f87171
  );
}

.chosen {
  box-shadow:
    0 0 0 2px var(--el-bg-solid),
    0 0 0 3px var(--el-accent);
}

.picker {
  position: absolute;
  z-index: 20;
  right: 0;
  top: calc(100% + 8px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 13rem;
  padding: 10px;
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-menu);
  background: var(--el-bg-raised-solid);
  box-shadow: var(--el-shadow);
}

.square {
  position: relative;
  height: 8rem;
  border-radius: 6px;
  background:
    linear-gradient(to top, #000, transparent),
    linear-gradient(to right, #fff, var(--hue));
  cursor: crosshair;
  touch-action: none;
}

.square:focus-visible {
  outline: none;
  box-shadow: var(--el-ring);
}

.dot {
  position: absolute;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border: 2px solid #fff;
  border-radius: 999px;
  box-shadow: 0 0 2px #000;
  pointer-events: none;
}

.hue {
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    #f00,
    #ff0 17%,
    #0f0 33%,
    #0ff 50%,
    #00f 67%,
    #f0f 83%,
    #f00
  );
  appearance: none;
  cursor: pointer;
}

.hue::-webkit-slider-thumb {
  width: 14px;
  height: 14px;
  border: 2px solid #fff;
  border-radius: 999px;
  background: transparent;
  box-shadow: 0 0 2px #000;
  appearance: none;
}

.hex {
  width: 100%;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
</style>
