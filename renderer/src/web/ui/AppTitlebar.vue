<template>
  <div class="el-titlebar" :class="$style.titlebar">
    <button
      @click="emit('click')"
      :class="$style.brand"
      :title="title || 'Exile Lens'"
    >
      <span class="el-lens" aria-hidden="true"></span>
      <span :class="$style.name">Exile Lens</span>
      <template v-if="title">
        <span :class="$style.sep" aria-hidden="true"></span>
        <span :class="$style.context">{{ title }}</span>
      </template>
    </button>
    <div :class="$style.actions">
      <slot />
      <button
        @click.stop="emit('close')"
        tabindex="-1"
        class="el-icon-btn is-danger"
        :title="t('Close')"
        :aria-label="t('Close')"
      >
        <i class="fas fa-times"></i>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();

defineProps<{
  title?: string;
}>();

const emit = defineEmits<{
  (e: "click" | "close"): void;
}>();
</script>

<style lang="postcss" module>
.titlebar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  height: 2.25rem;
  flex-shrink: 0;
  padding: 0 4px 0 12px;
  background: var(--el-bg-raised);
  border-bottom: 1px solid var(--el-border);
  box-shadow: var(--el-highlight);
  color: var(--el-text-2);
  font-size: 0.8125rem;
  user-select: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 1.75rem;
  padding-right: 6px;
  border-radius: var(--el-radius-control);
  text-align: left;
}

.name {
  color: var(--el-text-2);
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.sep {
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: var(--el-text-3);
  flex-shrink: 0;
}

.context {
  color: var(--el-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--el-dur) var(--el-ease);
}

.brand:hover .context {
  color: var(--el-accent);
}

.actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
</style>
