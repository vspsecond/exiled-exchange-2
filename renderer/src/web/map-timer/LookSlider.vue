<template>
  <SettingRow :label="label">
    <input
      v-model.number="value"
      type="range"
      :class="$style.range"
      :min="min"
      :max="max"
      :step="step"
      :aria-label="label"
    />
    <span :class="$style.value">{{ modelValue }}{{ unit }}</span>
  </SettingRow>
</template>

<script setup lang="ts">
import { computed } from "vue";
import SettingRow from "../settings/SettingRow.vue";

const props = withDefaults(
  defineProps<{
    modelValue: number;
    label: string;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
  }>(),
  { min: 0, max: 100, step: 5, unit: "%" },
);
const emit = defineEmits<{ "update:modelValue": [value: number] }>();

const value = computed({
  get: () => props.modelValue,
  set: (chosen: number) => emit("update:modelValue", chosen),
});
</script>

<style lang="postcss" module>
.range {
  width: 11rem;
  accent-color: var(--el-accent);
}

.value {
  min-width: 3rem;
  color: var(--el-text-2);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
