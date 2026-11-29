<template>
  <button
    :class="[
      $style.btn,
      { [$style.active]: active != null ? active : !filter.disabled },
    ]"
    @click="toggle"
  >
    <img v-if="img" :src="img" class="w-5 h-5" />
    <span class="pl-1">{{ t(text) }}</span>
    <i
      v-if="collapse"
      class="pl-2 text-xs text-gray-600"
      :class="filter.disabled ? 'fas fa-chevron-down' : 'fas fa-chevron-up'"
    />
  </button>
</template>

<script setup lang="ts">
import { type PropType } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  filter: {
    type: Object as PropType<{ disabled: boolean }>, // will be mutated directly, instead of emit
    required: true,
  },
  text: { type: String, required: true },
  img: { type: String, default: undefined },
  readonly: { type: Boolean, default: undefined },
  active: { type: Boolean, default: undefined },
  collapse: { type: Boolean, default: undefined },
});

const { t } = useI18n();

function toggle() {
  const { filter, readonly } = props;
  if (!readonly) {
    filter.disabled = !filter.disabled;
  }
}
</script>

<style lang="postcss" module>
.btn {
  display: flex;
  align-items: center;
  min-height: 26px;
  padding-left: 4px;
  padding-right: 8px;
  border-radius: var(--el-radius-control);
  background: var(--el-bg-sunken);
  border: 1px solid var(--el-border);
  color: var(--el-text-2);
  line-height: 1.25rem;
  white-space: nowrap;
  transition:
    border-color var(--el-dur) var(--el-ease),
    color var(--el-dur) var(--el-ease),
    background-color var(--el-dur) var(--el-ease);

  &:hover {
    border-color: var(--el-border-strong);
  }

  &.active {
    color: var(--el-text);
    background: var(--el-accent-soft);
    border-color: var(--el-accent-line);
  }
}
</style>
