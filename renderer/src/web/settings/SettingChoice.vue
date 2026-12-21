<template>
  <select v-if="list" v-model="value" class="el-input w-44">
    <option v-for="[key, name] of options" :key="String(key)" :value="key">
      {{ name }}
    </option>
  </select>
  <div v-else class="el-seg" role="radiogroup">
    <button
      v-for="[key, name] of options"
      :key="String(key)"
      type="button"
      role="radio"
      :aria-checked="key === modelValue"
      :class="{ 'is-active': key === modelValue }"
      @click="value = key"
    >
      {{ name }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="T">
import { computed } from "vue";

/** One of a few values: buttons side by side, or a drop-down (`list`). */
const props = defineProps<{
  modelValue: T;
  options: ReadonlyArray<readonly [value: T, name: string]>;
  list?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [value: T] }>();

const value = computed({
  get: () => props.modelValue,
  set: (chosen: T) => emit("update:modelValue", chosen),
});
</script>
