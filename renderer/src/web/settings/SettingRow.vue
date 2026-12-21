<template>
  <div :class="[$style.row, { [$style.wide]: wide }]">
    <div :class="$style.label">
      <span
        ><slot name="label">{{ label }}</slot></span
      >
      <UiInfo v-if="hint" :text="hint" />
    </div>
    <div :class="$style.control"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import UiInfo from "@/web/ui/UiInfo.vue";

/** One setting: a short name on the left, its control on the right.
 * `wide`: the control gets a line of its own. */
defineProps<{
  label?: string;
  hint?: string;
  wide?: boolean;
}>();
</script>

<style lang="postcss" module>
.row {
  display: flex;
  align-items: center;
  gap: 0.25rem 1rem;
  min-height: 2.5rem;
  padding: 0.375rem 0.75rem;
}

.label {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  color: var(--el-text);
  line-height: 1.25rem;
}

.control {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  max-width: 68%;
}

.wide {
  flex-direction: column;
  align-items: stretch;
  padding-bottom: 0.625rem;
}

.wide > .control {
  justify-content: flex-start;
  max-width: none;
}
</style>
