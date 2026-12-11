<template>
  <button
    @click="updateInput"
    :class="$style['radio']"
    role="radio"
    :aria-checked="isChecked"
  >
    <template v-if="!useBgSelection">
      <span :class="[$style.dot, { [$style.checked]: isChecked }]" />
      <slot />
    </template>
    <template v-else>
      <div :class="[$style.bgOption, { [$style.bgChecked]: isChecked }]">
        <slot />
      </div>
    </template>
  </button>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";

export default defineComponent({
  name: "UiRadio",
  emits: ["update:modelValue"],
  props: {
    value: {
      type: null,
      required: true,
    },
    modelValue: {
      type: null,
      required: true,
    },
    useBgSelection: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, ctx) {
    return {
      isChecked: computed(() => {
        return props.modelValue === props.value;
      }),
      updateInput() {
        ctx.emit("update:modelValue", props.value);
      },
    };
  },
});
</script>

<style lang="postcss" module>
.radio {
  display: flex;
  gap: 8px;
  align-items: baseline;
  text-align: left;

  &:focus-visible .dot {
    box-shadow: var(--el-ring);
  }

  &:disabled {
    color: var(--el-text-3);
    cursor: default;
  }
}

.dot {
  position: relative;
  top: 2px;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--el-bg-sunken);
  border: 1px solid rgba(255, 255, 255, 0.24);
  transition:
    border-color var(--el-dur) var(--el-ease),
    box-shadow var(--el-dur) var(--el-ease);
}

.checked {
  border-color: var(--el-accent);
  box-shadow: inset 0 0 0 3px var(--el-bg-raised-solid);
  background: var(--el-accent);
}

.bgOption {
  padding: 2px 6px;
  border-radius: var(--el-radius-control);
  border: 1px solid transparent;
  transition:
    background-color var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);

  &:hover {
    background: var(--el-bg-hover);
  }
}

.bgChecked {
  background: var(--el-accent-soft);
  border-color: var(--el-accent-line);
}

.radio:disabled .dot {
  opacity: 0.45;
}
</style>
