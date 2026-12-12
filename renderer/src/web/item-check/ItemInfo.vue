<template>
  <div
    class="el-panel flex flex-col overflow-hidden"
    style="min-width: 20rem; max-width: min(100vw - var(--game-panel), 30rem)"
  >
    <div
      class="font-poe truncate border-b border-el-border bg-el-raised px-3 py-2 text-center text-gray-100"
    >
      {{ itemName }}
    </div>
    <div class="flex items-center gap-1 p-2">
      <button class="btn btn-sm flex-1" @click="openWiki">wiki</button>
      <button class="btn btn-sm flex-1" @click="openPoedb">poedb</button>
      <button class="btn btn-sm flex-1" @click="openFilterBlade">filter</button>
      <button v-if="showCoE" class="btn btn-sm flex-1" @click="openCoE">
        CoE
      </button>
      <i class="fa-solid fa-ellipsis-vertical px-0.5 text-gray-600"></i>
      <button class="btn btn-sm flex-1 whitespace-nowrap" @click="stashSearch">
        {{ t("item.find_in_stash") }}
      </button>
      <button
        v-if="showPrice"
        class="btn btn-sm flex-1 whitespace-nowrap"
        @click="findByPrice"
      >
        <i class="fas fa-dollar text-xs" />
      </button>
    </div>
    <div
      v-if="weaponDPS"
      class="el-num mx-auto mb-3 mt-1 grid gap-x-4"
      style="grid-template-columns: auto auto"
    >
      <div>{{ t("item.physical_dps") }}</div>
      <div class="text-right">{{ weaponDPS.phys }}</div>
      <div>{{ t("item.elemental_dps") }}</div>
      <div class="text-right">{{ weaponDPS.elem }}</div>
      <div>{{ t("item.total_dps") }}</div>
      <div class="text-right">{{ weaponDPS.total }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ParsedItem } from "@/parser";
import { itemIsModifiable } from "@/parser";
import * as actions from "./hotkeyable-actions";

const props = defineProps<{
  item: ParsedItem;
}>();

const { t } = useI18n();

function stashSearch() {
  actions.findSimilarItems(props.item);
}
function openWiki() {
  actions.openWiki(props.item);
}
function openPoedb() {
  actions.openPoedb(props.item);
}
function openCoE() {
  actions.openCoE(props.item);
}
function openFilterBlade() {
  actions.openFilterBlade(props.item);
}

function findByPrice() {
  actions.findSamePricedItems(props.item);
}

const showCoE = computed(() => {
  const { item } = props;
  return item.info.craftable && itemIsModifiable(item);
});

const showPrice = computed(() => props.item.note);

const weaponDPS = computed(() => {
  const { item } = props;
  if (!item.weaponAS) return undefined;
  const pdps = Math.round(item.weaponAS * (item.weaponPHYSICAL ?? 0));
  const edps = Math.round(item.weaponAS * (item.weaponELEMENTAL ?? 0));
  return { phys: pdps, elem: edps, total: pdps + edps };
});

const itemName = computed(() => props.item.info.name);
</script>
