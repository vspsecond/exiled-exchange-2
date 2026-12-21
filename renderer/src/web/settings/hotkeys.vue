<template>
  <div class="el-settings-page">
    <HotkeysGeneric :hotkeys="hotkeys">
      <SettingSwitch v-model="stashScroll">
        {{ t("settings.stash_scroll") }}
        <span class="el-kbd ml-1">Ctrl + MouseWheel</span>
      </SettingSwitch>
    </HotkeysGeneric>
  </div>
</template>

<script lang="ts">
export default {
  name: "settings.hotkeys",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  configProp,
  configModelValue,
  _configModelValue,
  findWidget,
} from "./utils";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { Host } from "@/web/background/IPC";
import { ItemCheckWidget } from "../item-check/widget.js";

import SettingSwitch from "./SettingSwitch.vue";
import HotkeysGeneric, { HotkeyGroup } from "../settings/HotkeysGeneric.vue";

const props = defineProps(configProp());

const hotkeys = computed<HotkeyGroup[]>(() => {
  const priceCheckWidget = findWidget<PriceCheckWidget>(
    "price-check",
    props.config,
  )!;
  const itemCheckWidget = findWidget<ItemCheckWidget>(
    "item-check",
    props.config,
  )!;
  return [
    {
      translationKey: "price_check.name",
      hintKey: "settings.clear_hotkey",
      items: [
        {
          translationKey: "price_check.hotkey",
          hintKey: "price_check.hotkey_hint",
          config: {
            modKey: _configModelValue(priceCheckWidget, "hotkeyHold"),
            nonModKey: _configModelValue(priceCheckWidget, "hotkey"),
          },
        },
        {
          translationKey: "price_check.hotkey_locked",
          hintKey: "price_check.hotkey_locked_hint",
          config: _configModelValue(priceCheckWidget, "hotkeyLocked"),
        },
        // Exile Lens: the core reads the Runeshape Tome from the screen
        ...(Host.isExileLens
          ? [
              {
                translationKey: "price_check.hotkey_expedition",
                config: _configModelValue(priceCheckWidget, "expeditionKey"),
              },
            ]
          : []),
      ],
    },
    {
      items: [
        {
          translationKey: "settings.overlay",
          config: _configModelValue(props.config, "overlayKey"),
          required: true,
        },
        {
          translationKey: "item.info",
          config: _configModelValue(itemCheckWidget, "hotkey"),
        },
      ],
    },
  ];
});

const stashScroll = configModelValue(() => props.config, "stashScroll");

const { t } = useI18n();
</script>
