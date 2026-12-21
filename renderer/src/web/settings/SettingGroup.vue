<template>
  <section :class="$style.group">
    <button
      v-if="advanced"
      type="button"
      :class="[$style.title, $style.toggle]"
      :aria-expanded="open"
      @click="open = !open"
    >
      <i
        class="fas fa-fw"
        :class="open ? 'fa-chevron-down' : 'fa-chevron-right'"
        aria-hidden="true"
      />
      {{ title }}
    </button>
    <div v-else-if="title" :class="$style.title">
      {{ title }}
      <UiInfo v-if="hint" :text="hint" />
      <slot name="title" />
    </div>
    <div v-if="open" :class="$style.rows"><slot /></div>
  </section>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import UiInfo from "@/web/ui/UiInfo.vue";

/** A card of setting rows. `advanced`: closed until the player opens it. */
const props = defineProps<{
  title?: string;
  hint?: string;
  advanced?: boolean;
}>();

const open = shallowRef(!props.advanced);
</script>

<style lang="postcss" module>
.group + .group {
  margin-top: 1rem;
}

.title {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 1.5rem;
  margin: 0 0.25rem 0.25rem;
  color: var(--el-text-2);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.toggle {
  border-radius: var(--el-radius-chip);
}

.toggle:hover {
  color: var(--el-text);
}

.toggle > i {
  color: var(--el-text-3);
  font-size: 0.625rem;
}

.rows {
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-control);
  background: rgba(255, 255, 255, 0.025);
}

.rows > * + * {
  border-top: 1px solid var(--el-border);
}
</style>
