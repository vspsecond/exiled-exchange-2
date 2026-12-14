<template>
  <div class="layout-column min-h-0 overflow-y-auto px-3 pb-3 pt-2">
    <div class="mb-2 flex items-baseline gap-2">
      <span class="font-semibold text-gray-100">{{ t(":title") }}</span>
      <span class="text-xs text-gray-500">{{ t(":source") }}</span>
    </div>
    <ui-error-box v-if="page.error">
      <template #name>{{ t(":read_failed") }}</template>
      <p>{{ t(`:error_${page.error.replace("-", "_")}`) }}</p>
    </ui-error-box>
    <p v-else-if="!rows.length" class="text-gray-400">{{ t(":none") }}</p>
    <div
      v-for="(row, idx) of rows"
      :key="idx"
      class="flex items-center gap-x-2 rounded-el-control px-1.5 py-0.5"
      :class="{ 'bg-el-raised ring-1 ring-accent/40': row.best }"
    >
      <item-quick-price
        v-if="row.total"
        class="el-num w-36 shrink-0 text-base font-semibold"
        :price="row.total"
        :item-img="row.icon"
        fraction
      />
      <div v-else class="flex w-36 shrink-0 items-center gap-x-1">
        <div class="flex h-8 w-8 shrink-0 items-center justify-center">
          <ui-item-img v-if="row.icon" :icon="row.icon" />
        </div>
        <span class="px-1 text-gray-600">{{ row.pending ? "…" : "—" }}</span>
      </div>
      <div class="font-poe min-w-0 flex-1 truncate text-gray-300">
        <span class="el-num text-gray-500">{{ row.count }}×</span>
        {{ row.name }}
      </div>
      <span v-if="row.best" class="el-chip el-chip-accent shrink-0">{{
        t(":best")
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
// Exile Lens: every reward of the Expedition Runeshape Tome page the core
// read from the screen, with its poe.ninja value; the most valuable marked
import { useI18nNs } from "@/web/i18n";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import UiItemImg from "@/web/ui/UiItemImg.vue";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { useRewardRows, type OcrPage } from "./reward-rows";

const props = defineProps<{
  page: OcrPage;
}>();

const { t } = useI18nNs("expedition");
const rows = useRewardRows(() => props.page);
</script>
