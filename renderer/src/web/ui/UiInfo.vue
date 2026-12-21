<template>
  <button
    ref="target"
    type="button"
    :class="$style.info"
    :aria-label="text"
    @click.stop.prevent
  >
    <i class="fas fa-question" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import tippy, { type Instance } from "tippy.js";
import "tippy.js/dist/tippy.css";

/** The long explanation of a setting: shown on hover, focus and click. */
const props = defineProps<{ text: string }>();

const target = shallowRef<HTMLElement>(null!);
let instance: Instance | undefined;

onMounted(() => {
  instance = tippy(target.value, {
    content: props.text,
    theme: "exile-lens",
    trigger: "mouseenter focus click",
    hideOnClick: false,
    placement: "top",
    maxWidth: 300,
  });
});
watch(
  () => props.text,
  (text) => instance?.setContent(text),
);
onBeforeUnmount(() => instance?.destroy());
</script>

<style lang="postcss" module>
.info {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  border: 1px solid var(--el-border-strong);
  border-radius: 999px;
  color: var(--el-text-3);
  font-size: 0.5625rem;
  line-height: 1;
  cursor: help;
  transition:
    border-color var(--el-dur) var(--el-ease),
    color var(--el-dur) var(--el-ease);
}

.info:hover,
.info:focus-visible {
  border-color: var(--el-accent-line);
  color: var(--el-accent);
}
</style>

<style lang="postcss">
.tippy-box[data-theme~="exile-lens"] {
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-control);
  background: var(--el-bg-raised-solid);
  box-shadow: var(--el-shadow);
  color: var(--el-text);
  font-size: 0.75rem;
  line-height: 1.0625rem;
}

.tippy-box[data-theme~="exile-lens"] > .tippy-content {
  padding: 7px 10px;
}

.tippy-box[data-theme~="exile-lens"] > .tippy-arrow {
  color: var(--el-bg-raised-solid);
}
</style>
