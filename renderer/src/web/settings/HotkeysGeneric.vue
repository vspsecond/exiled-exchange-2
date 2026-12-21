<template>
  <SettingGroup
    v-for="(group, i) of hotkeys"
    :key="i"
    :title="group.translationKey && t(group.translationKey)"
    :hint="group.hintKey && t(group.hintKey)"
  >
    <SettingsHotkey
      v-for="item in group.items"
      :key="item.translationKey"
      :schema="item"
    />
    <slot v-if="i === hotkeys.length - 1" />
  </SettingGroup>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

import SettingGroup from "./SettingGroup.vue";
import SettingsHotkey, { HotkeySchema } from "../settings/SettingsHotkey.vue";

export interface HotkeyGroup {
  readonly translationKey?: string;
  readonly hintKey?: string;
  readonly items: HotkeySchema[];
}

/** One card for each group; the slot adds rows to the last one. */
defineProps<{
  hotkeys: readonly HotkeyGroup[];
}>();

const { t } = useI18n();
</script>
