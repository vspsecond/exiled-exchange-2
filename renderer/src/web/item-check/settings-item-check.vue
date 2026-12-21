<template>
  <div class="el-settings-page">
    <SettingGroup
      :title="t('settings.hotkeys')"
      :hint="t('settings.clear_hotkey')"
    >
      <SettingRow :label="t('item.open_on_wiki')">
        <hotkey-input v-model="wikiKey" class="w-48" />
      </SettingRow>
      <SettingRow :label="t('item.open_on_poedb')">
        <hotkey-input v-model="poedbKey" class="w-48" />
      </SettingRow>
      <SettingRow v-if="isEnglish" label="Open base on Craft of Exile">
        <hotkey-input v-model="craftOfExileKey" class="w-48" />
      </SettingRow>
      <SettingRow :label="t('item.find_in_stash')">
        <hotkey-input v-model="stashSearchKey" class="w-48" />
      </SettingRow>
      <SettingRow :label="t('item.find_same_price')">
        <select v-model="samePricedType" class="el-input w-32">
          <option value="price">{{ t("item.price") }}</option>
          <option value="both">{{ t("item.price_and_item") }}</option>
        </select>
        <hotkey-input v-model="samePricedKey" class="w-48" />
      </SettingRow>
      <SettingRow
        v-if="isEnglish"
        label="Open in FilterBlade"
        hint="With the startup filter you chose on FilterBlade.xyz"
      >
        <hotkey-input v-model="filterBladeKey" class="w-48" />
      </SettingRow>
    </SettingGroup>
  </div>
</template>

<script lang="ts">
export default {
  name: "item.info",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { configProp, configModelValue, findWidget } from "../settings/utils.js";
import type { ItemCheckWidget } from "./widget.js";

import HotkeyInput from "../settings/HotkeyInput.vue";
import SettingGroup from "../settings/SettingGroup.vue";
import SettingRow from "../settings/SettingRow.vue";

const props = defineProps(configProp());

const isEnglish = computed(() => props.config.language === "en");
const wikiKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "wikiKey",
);
const poedbKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "poedbKey",
);
const craftOfExileKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "craftOfExileKey",
);
const filterBladeKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "filterBladeKey",
);
const stashSearchKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "stashSearchKey",
);
const samePricedKey = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "samePricedKey",
);
const samePricedType = configModelValue(
  () => findWidget<ItemCheckWidget>("item-check", props.config)!,
  "samePricedType",
);

const { t } = useI18n();
</script>
