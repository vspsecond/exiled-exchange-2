<template>
  <button
    @click="updateInput"
    :class="$style['checkbox']"
    role="checkbox"
    :aria-checked="modelValue === values[0]"
  >
    <span :class="[$style.box, { [$style.checked]: modelValue === values[0] }]">
      <i v-if="modelValue === values[0]" class="fas fa-check"></i>
    </span>
    <slot />
  </button>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "UiCheckbox",
  emits: ["update:modelValue"],
  props: {
    modelValue: {},
    values: {
      type: Array,
      default: [true, false],
    },
  },
  setup(props, ctx) {
    return {
      updateInput() {
        const [on, off] = props.values;
        ctx.emit("update:modelValue", props.modelValue === on ? off : on);
      },
    };
  },
});
</script>

<style lang="postcss" module>
.checkbox {
  display: flex;
  gap: 8px;
  align-items: baseline;
  text-align: left;

  &:focus-visible .box {
    box-shadow: var(--el-ring);
  }
}

.box {
  position: relative;
  top: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  border-radius: 4px;
  background: var(--el-bg-sunken);
  border: 1px solid rgba(255, 255, 255, 0.24);
  font-size: 0.5625rem;
  transition:
    background-color var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);
}

.checked {
  background: var(--el-accent);
  border-color: var(--el-accent);
  color: var(--el-accent-ink);
}
</style>
