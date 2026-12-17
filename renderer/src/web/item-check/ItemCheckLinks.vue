<template>
  <div
    class="flex items-center gap-1"
    :class="{
      'p-2': native,
      'pt-2': !native,
    }"
  >
    <button class="btn btn-sm flex-1" @click="openWiki">wiki</button>
    <button class="btn btn-sm flex-1" @click="openPoedb">poedb</button>
    <button class="btn btn-sm flex-1" @click="openFilterBlade">filter</button>
    <button v-if="showCoE" class="btn btn-sm flex-1" @click="openCoE">
      CoE
    </button>
    <template v-if="native">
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
    </template>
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
  native: boolean;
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
</script>
