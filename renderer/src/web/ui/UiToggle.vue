<template>
  <button
    @click="updateInput"
    :class="$style.toggle"
    role="switch"
    :aria-checked="modelValue"
  >
    <span :class="[$style.track, { [$style.on]: modelValue }]">
      <span :class="$style.knob" />
    </span>
    <slot />
  </button>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "UiToggle",
  emits: ["update:modelValue"],
  props: {
    modelValue: {
      type: Boolean,
      required: true,
    },
  },
  setup(props, ctx) {
    return {
      updateInput() {
        ctx.emit("update:modelValue", !props.modelValue);
      },
    };
  },
});
</script>

<style lang="postcss" module>
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 1.375rem;
  text-align: left;

  &:focus-visible .track {
    box-shadow: var(--el-ring);
  }

  &:disabled {
    color: var(--el-text-3);
    cursor: default;
  }
}

.track {
  position: relative;
  flex-shrink: 0;
  width: 28px;
  height: 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid var(--el-border-strong);
  transition:
    background-color var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);
}

.knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: var(--el-text-2);
  transition:
    transform var(--el-dur) var(--el-ease),
    background-color var(--el-dur) var(--el-ease);
}

.on {
  background: var(--el-accent);
  border-color: var(--el-accent);

  .knob {
    background: var(--el-accent-ink);
    transform: translateX(12px);
  }
}

.toggle:disabled .track {
  opacity: 0.45;
}
</style>
