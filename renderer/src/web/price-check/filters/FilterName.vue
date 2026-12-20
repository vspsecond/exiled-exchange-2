<template>
  <div class="filter-name">
    <button
      class="filter-name-label"
      :class="[nameClass, { 'is-active': showAsActive }]"
      @click="toggleAccuracy"
    >
      {{ label }}
    </button>
    <button
      v-if="filters.corrupted"
      class="el-chip shrink-0"
      :class="{ 'el-chip-negative': filters.corrupted.value }"
      @click="toggleCorrupted"
    >
      <span v-if="!filters.corrupted.value" class="text-gray-600">{{
        t("item.not_corrupted")
      }}</span>
      <span v-else-if="filters.corrupted.twice">{{
        t("item.twice_corrupted")
      }}</span>
      <span v-else>{{ t("item.corrupted") }}</span>
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18n } from "vue-i18n";
import { ItemCategory, ItemRarity, type ParsedItem } from "@/parser";
import type { ItemFilters } from "./interfaces";
import { CATEGORY_TO_TRADE_ID } from "../trade/pathofexile-trade";

export default defineComponent({
  name: "FilterName",
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const { t } = useI18n();

    const label = computed(() => {
      const { filters } = props;
      const activeSearch =
        filters.searchRelaxed && !filters.searchRelaxed.disabled
          ? filters.searchRelaxed
          : filters.searchExact;

      if (activeSearch.name) {
        return activeSearch.name;
      }
      if (activeSearch.baseType) {
        return activeSearch.baseType;
      }
      if (activeSearch.category) {
        const tradeId = CATEGORY_TO_TRADE_ID.get(activeSearch.category)!;
        return t("item_category.prop", [
          t(`item_category.${tradeId.replace(".", "_")}`),
        ]);
      }

      return "??? Report if you see this text";
    });

    // presentation only: game text colour for the item name
    const nameClass = computed(() => {
      const { filters, item } = props;
      const activeSearch =
        filters.searchRelaxed && !filters.searchRelaxed.disabled
          ? filters.searchRelaxed
          : filters.searchExact;
      if (!activeSearch.name && !activeSearch.baseType) return "";

      switch (item.rarity) {
        case ItemRarity.Unique:
          return "font-poe-sc text-unique";
        case ItemRarity.Rare:
          return "font-poe-sc text-rare";
        case ItemRarity.Magic:
          return "font-poe-sc text-magic";
        case ItemRarity.Normal:
          return "font-poe-sc text-normal";
      }
      if (
        item.category === ItemCategory.Gem ||
        item.category === ItemCategory.UncutGem
      ) {
        return "font-poe-sc text-gem";
      }
      return "font-poe-sc text-currency";
    });

    const showAsActive = computed(() => {
      const { filters } = props;
      return filters.searchRelaxed?.disabled;
    });

    function toggleAccuracy() {
      const { filters } = props;
      if (filters.searchRelaxed) {
        filters.searchRelaxed.disabled = !filters.searchRelaxed.disabled;
      }
    }

    function toggleCorrupted() {
      const { filters } = props;
      if (filters.corrupted) {
        filters.corrupted.value = !filters.corrupted.value;
      }
    }

    return {
      t,
      label,
      nameClass,
      showAsActive,
      toggleAccuracy,
      toggleCorrupted,
    };
  },
});
</script>

<style lang="postcss">
.filter-name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  white-space: nowrap;
}

.filter-name-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 2px 8px;
  margin-left: -8px;
  border-radius: var(--el-radius-control);
  border: 1px solid transparent;
  color: var(--el-text);
  font-size: 1rem;
  line-height: 1.5rem;
  text-align: left;
  transition:
    background-color var(--el-dur) var(--el-ease),
    border-color var(--el-dur) var(--el-ease);

  &:hover {
    background: var(--el-bg-hover);
  }

  &.is-active {
    border-color: var(--el-accent-line);
  }
}
</style>
