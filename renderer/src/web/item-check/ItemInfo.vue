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
    <ItemCheckLinks :item="item" :native="true" />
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
import ItemCheckLinks from "./ItemCheckLinks.vue";

const props = defineProps<{
  item: ParsedItem;
}>();

const { t } = useI18n();

const weaponDPS = computed(() => {
  const { item } = props;
  if (!item.weaponAS) return undefined;
  const pdps = Math.round(item.weaponAS * (item.weaponPHYSICAL ?? 0));
  const edps = Math.round(item.weaponAS * (item.weaponELEMENTAL ?? 0));
  return { phys: pdps, elem: edps, total: pdps + edps };
});

const itemName = computed(() => props.item.info.name);
</script>
