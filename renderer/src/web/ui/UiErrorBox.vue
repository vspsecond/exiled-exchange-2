<template>
  <div :class="$style.box" role="alert">
    <div :class="$style.head">
      <i class="fas fa-exclamation-circle" :class="$style.icon"></i>
      <h4 :class="$style.title">
        <slot name="name">Error comes here.</slot>
      </h4>
    </div>
    <div :class="$style.body">
      <slot />
    </div>
    <div v-if="$slots.actions" :class="$style.actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "UiErrorBox",
});
</script>

<style lang="postcss" module>
.box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border-radius: var(--el-radius-control);
  background: rgba(248, 113, 113, 0.07);
  border: 1px solid rgba(248, 113, 113, 0.28);
  color: var(--el-text-2);
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon {
  color: var(--el-negative);
}

.title {
  color: var(--el-text);
  font-weight: 600;
}

.body {
  padding-left: 22px;
  word-break: break-word;
}

.actions {
  display: flex;
  gap: 6px;
  justify-content: flex-end;
  padding-top: 2px;

  & button {
    min-width: 4rem;
  }
}
</style>
