<template>
  <SettingRow :hint="schema.hintKey && t(schema.hintKey)">
    <template #label
      >{{ t(schema.translationKey) }}
      <span v-if="schema.required" :class="$style.required">*</span></template
    >
    <HotkeyInput
      v-if="'value' in schema.config"
      v-model="schema.config.value"
      class="w-48"
      :required="schema.required"
    />
    <div
      v-else
      :class="[
        $style.splitKey,
        { [$style.unset]: !schema.config.modKey.value },
      ]"
      class="w-48"
    >
      <button
        :class="{ [$style.active]: schema.config.modKey.value === 'Ctrl' }"
        @click="schema.config.modKey.value = 'Ctrl'"
      >
        Ctrl
      </button>
      <button
        :class="{ [$style.active]: schema.config.modKey.value === 'Alt' }"
        @click="schema.config.modKey.value = 'Alt'"
      >
        Alt
      </button>
      <span>+</span>
      <HotkeyInput
        v-model="schema.config.nonModKey.value"
        class="w-20"
        :required="schema.required"
        no-mod-keys
      />
    </div>
  </SettingRow>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import HotkeyInput from "../settings/HotkeyInput.vue";
import SettingRow from "./SettingRow.vue";

export interface HotkeySchema {
  readonly translationKey: string;
  readonly hintKey?: string;
  readonly config:
    | { value: string | null }
    | {
        readonly modKey: { value: string | null };
        readonly nonModKey: { value: string | null };
      };
  readonly required?: boolean;
}

defineProps<{
  schema: HotkeySchema;
}>();

const { t } = useI18n();
</script>

<style lang="postcss" module>
.required {
  font-size: theme("fontSize.lg");
  line-height: 1;
  color: var(--el-negative);
}

.splitKey {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--el-text);

  &.unset {
    color: var(--el-negative);
  }

  & > button {
    height: 1.75rem;
    padding: 0 8px;
    border-radius: var(--el-radius-control);
    background: var(--el-bg-sunken);
    border: 1px solid var(--el-border);
    color: var(--el-text-2);
    line-height: 1;
    transition:
      border-color var(--el-dur) var(--el-ease),
      color var(--el-dur) var(--el-ease);

    &:hover {
      border-color: var(--el-border-strong);
    }

    &.active {
      background: var(--el-accent-soft);
      border-color: var(--el-accent-line);
      color: var(--el-accent);
    }
  }

  & > span {
    flex: 1;
    text-align: center;
    color: var(--el-text-3);
  }
}
</style>
