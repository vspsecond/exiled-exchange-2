<template>
  <SettingRow :hint="hint" :class="$style.switch" @click="toggle">
    <template #label
      ><slot>{{ label }}</slot></template
    >
    <UiToggle
      :model-value="modelValue"
      :aria-label="label"
      @click.stop
      @update:model-value="toggle"
    />
  </SettingRow>
</template>

<script setup lang="ts">
import UiToggle from "@/web/ui/UiToggle.vue";
import SettingRow from "./SettingRow.vue";

/** An on/off setting; a click anywhere in the row switches it. */
const props = defineProps<{
  modelValue: boolean;
  label?: string;
  hint?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

function toggle() {
  emit("update:modelValue", !props.modelValue);
}
</script>

<style lang="postcss" module>
.switch {
  cursor: pointer;
}

.switch:hover {
  background: var(--el-bg-hover);
}
</style>
