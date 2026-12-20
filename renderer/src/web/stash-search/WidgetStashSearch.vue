<template>
  <Widget :config="config" move-handles="corners" :inline-edit="false">
    <div
      class="widget-default-style flex min-h-0 flex-col overflow-y-auto p-1"
      style="min-width: 5rem"
    >
      <div class="flex items-center justify-between gap-4 p-1 text-gray-100">
        <span class="truncate">{{ config.wmTitle || t("Untitled") }}</span>
        <ui-toggle v-if="hasHotkeys" v-model="config.enableHotkeys">{{
          t("stash_search.enable_keys")
        }}</ui-toggle>
      </div>
      <div class="flex min-h-0 flex-col gap-y-1 overflow-y-auto">
        <button
          v-for="entry in config.entries"
          :key="entry.id"
          @click="stashSearch(entry.text)"
          :class="$style.searchBtn"
        >
          <span>{{ entry.name || entry.text }}</span>
          <span
            v-if="entry.hotkey && config.enableHotkeys"
            class="el-kbd ml-1"
            >{{ entry.hotkey }}</span
          >
        </button>
      </div>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces.js";
import type { StashSearchWidget } from "./widget.js";

export default {
  widget: {
    type: "stash-search",
    instances: "multi",
    trNameKey: "stash_search.name",
    defaultInstances: (): StashSearchWidget[] => {
      return [
        {
          wmId: 0,
          wmType: "stash-search",
          wmTitle: "Map rolling",
          wmWants: "hide",
          wmZorder: null,
          wmFlags: ["invisible-on-blur"],
          anchor: {
            pos: "tl",
            x: 35,
            y: 46,
          },
          enableHotkeys: true,
          entries: [
            { id: 1, name: "", text: '"Increased Pack Size"', hotkey: null },
            { id: 2, name: "", text: '"Additional Packs"', hotkey: null },
            { id: 3, name: "", text: '"Ignited Ground"', hotkey: null },
            { id: 4, name: "", text: '"Less Recovery Rate"', hotkey: null },
          ],
        },
        {
          wmId: 0,
          wmType: "stash-search",
          wmTitle: "Dump sorting",
          wmWants: "hide",
          wmZorder: null,
          wmFlags: ["invisible-on-blur"],
          anchor: {
            pos: "tl",
            x: 34,
            y: 56,
          },
          enableHotkeys: true,
          entries: [
            { id: 1, name: "", text: "Currency", hotkey: null },
            { id: 2, name: "", text: '"Martial Weapon"', hotkey: null },
            { id: 3, name: "", text: "Jewel", hotkey: null },
            { id: 4, name: "", text: '"Waystone Tier"', hotkey: null },
            {
              id: 5,
              name: "",
              text: '"Rarity: Normal"',
              hotkey: null,
            },
            { id: 6, name: "", text: "Trials:", hotkey: null },
          ],
        },
      ];
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { inject, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { MainProcess } from "@/web/background/IPC";
import { AppConfig, pushHostConfig } from "@/web/Config";
import { translateReadyMade } from "./ready-made";
import type { WidgetManager } from "../overlay/interfaces.js";

import Widget from "../overlay/Widget.vue";
import UiToggle from "@/web/ui/UiToggle.vue";

const props = defineProps<{
  config: StashSearchWidget;
}>();

const wm = inject<WidgetManager>("wm")!;

if (props.config.wmFlags[0] === "uninitialized") {
  props.config.wmFlags = ["invisible-on-blur"];
  props.config.anchor = {
    pos: "tl",
    x: Math.random() * (40 - 20) + 20,
    y: Math.random() * (40 - 20) + 20,
  };
  props.config.enableHotkeys = true;
  props.config.entries = [
    {
      id: 1,
      text: "Currency",
      name: "",
      hotkey: null,
    },
  ];
  translateReadyMade(props.config, AppConfig().language);
  wm.show(props.config.wmId);
}

function stashSearch(text: string) {
  MainProcess.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "stash-search", text },
  });
}

const hasHotkeys = computed(() =>
  props.config.entries.some((entry) => entry.hotkey != null),
);

watch(
  () => props.config.enableHotkeys,
  () => {
    pushHostConfig();
  },
);

const { t } = useI18n();
</script>

<style lang="postcss" module>
/* Exile Lens: Dark glass (upstream: gray buttons, light hotkey badge) */
.searchBtn {
  flex-shrink: 0;
  @apply max-w-sm;
  padding: 6px 10px;
  line-height: 1rem;
  border-radius: var(--el-radius-control);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--el-border);
  color: var(--el-text);
  text-align: left;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  transition:
    background var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(226, 184, 102, 0.35);
  }
}
</style>
