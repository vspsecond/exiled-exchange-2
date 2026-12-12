<template>
  <div
    class="el-panel overflow-hidden"
    style="min-width: 20rem; max-width: min(100vw - var(--game-panel), 30rem)"
  >
    <div
      class="flex items-center gap-2 border-b border-el-border bg-el-raised px-3 py-2"
    >
      <div class="font-poe flex-1 truncate text-gray-100">{{ mapName }}</div>
      <div class="el-hint">{{ t("map_check.profile") }}</div>
      <div class="el-seg">
        <button
          v-for="profile in profiles"
          :key="profile.text"
          @click="profile.select"
          :class="{ 'is-active': profile.active }"
        >
          {{ profile.text }}
        </button>
      </div>
    </div>
    <FullscreenImage v-if="image" :src="image" style="height: auto" />
    <div v-if="!mapStats.length" class="el-hint px-3 py-3 text-center">
      {{ t("map_check.no_mods") }}
    </div>
    <div v-else class="flex flex-col gap-0.5 p-1.5">
      <MapStatButton
        v-for="stat in mapStats"
        :key="stat.matcher + stat.type"
        :stat="stat"
        :config="config"
      />
      <div
        v-for="stat of item.unknownModifiers"
        :key="stat.type + '/' + stat.text"
        class="px-2 py-1"
      >
        <span class="text-warning"
          >{{ t("Not recognized modifier") }} &mdash;</span
        >
        {{ stat.text }}
      </div>
    </div>
    <div
      v-if="hasOutdatedTranslation"
      class="el-hint border-t border-el-border px-3 py-2"
    >
      {{ t("map_check.has_outdated") }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { ItemRarity, ParsedItem } from "@/parser";
import { prepareMapStats } from "./prepare-map-stats";
import { type MapCheckConfig, isOutdated } from "./common.js";

import MapStatButton from "./MapStatButton.vue";
import FullscreenImage from "@/web/ui/FullscreenImage.vue";

const props = defineProps<{
  item: ParsedItem;
  config: MapCheckConfig;
}>();

const { t } = useI18n();

const hasOutdatedTranslation = computed<boolean>(() => {
  const { profile } = props.config;
  return props.config.selectedStats.some((entry) => isOutdated(profile, entry));
});

const mapName = computed(() => props.item.info.name);

const image = computed(() =>
  props.item.rarity === ItemRarity.Unique && props.item.isUnidentified
    ? undefined
    : props.item.info.map?.screenshot,
);

const mapStats = computed(() => prepareMapStats(props.item));

const profiles = computed(() => {
  const ROMAN_NUMERALS = ["I", "II", "III"];
  return ROMAN_NUMERALS.map((text, i) => ({
    text,
    active: props.config.profile === i + 1,
    select: () => {
      props.config.profile = i + 1;
    },
  }));
});
</script>
