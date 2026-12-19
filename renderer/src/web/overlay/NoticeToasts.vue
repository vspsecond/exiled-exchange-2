<template>
  <div :class="$style.list" role="status">
    <div
      v-for="notice of notices"
      :key="notice.id"
      class="widget-default-style"
      :class="$style.toast"
    >
      <i class="fas fa-exclamation-circle" :class="$style.icon" aria-hidden="true"></i>
      <span>{{ t(`notices.${notice.code}`, [...notice.params]) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useNotices } from "@/web/background/notices";

const { t } = useI18n();
const { notices } = useNotices();
</script>

<style lang="postcss" module>
.list {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: baseline;
  gap: 0.625rem;
  max-width: 34rem;
  padding: 0.625rem 1rem;
  line-height: 1.35;
}

.icon {
  flex-shrink: 0;
  color: var(--el-warning);
}
</style>
