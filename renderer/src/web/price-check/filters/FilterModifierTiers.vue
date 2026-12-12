<template>
  <div
    v-if="tags.length || range"
    class="flex items-center text-xs leading-none gap-x-1"
  >
    <span v-for="tag of tags" :class="$style[tag.type]">{{
      t("filters.tier", [tag.tier])
    }}</span>
    <span v-if="range" class="el-num text-gray-500" :title="rangeTitle">{{
      range.text
    }}</span>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18n } from "vue-i18n";
import { ItemCategory, ParsedItem } from "@/parser";
import { FilterTag, StatFilter } from "./interfaces";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/widgets";
import { tierRange } from "./tier-detail";

export default defineComponent({
  props: {
    filter: {
      type: Object as PropType<StatFilter>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const alwaysShowTier = computed(
      () => AppConfig<PriceCheckWidget>("price-check")!.alwaysShowTier,
    );
    const tags = computed(() => {
      const { filter, item } = props;
      if (
        item.category === ItemCategory.Map ||
        item.category === ItemCategory.Tablet
      ) {
        return [];
      }
      const out: Array<{ type: string; tier: number }> = [];
      for (const source of filter.sources) {
        const tier = source.modifier.info.tier;
        if (!tier) continue;

        if (
          (filter.tag === FilterTag.Explicit ||
            filter.tag === FilterTag.Desecrated ||
            filter.tag === FilterTag.Fractured ||
            filter.tag === FilterTag.Crafted ||
            filter.tag === FilterTag.Pseudo ||
            filter.tag === FilterTag.Property) &&
          item.category !== ItemCategory.Jewel &&
          item.category !== ItemCategory.ClusterJewel &&
          item.category !== ItemCategory.MemoryLine
        ) {
          if (tier === 1) out.push({ type: "tier-1", tier });
          else if (tier === 2) out.push({ type: "tier-2", tier });
          else if (alwaysShowTier.value)
            out.push({ type: "tier-3-plus", tier });
        } else if (tier >= 2) {
          // fractured, explicit-* filters
          out.push({ type: "not-tier-1", tier });
        }
      }
      out.sort((a, b) => a.tier - b.tier);
      return out;
    });

    const range = computed(() => tierRange(props.filter, props.item));

    const { t } = useI18n();
    const rangeTitle = computed(() =>
      range.value ? t("filters.tier", [range.value.tier]) : "",
    );
    return { t, tags, range, rangeTitle };
  },
});
</script>

<style lang="postcss" module>
.tier-1,
.tier-2,
.not-tier-1,
.tier-3-plus {
  padding: 1px 5px;
  border-radius: var(--el-radius-chip);
  border: 1px solid transparent;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.tier-1 {
  background: var(--el-accent);
  color: var(--el-accent-ink);
  font-weight: 600;
}
.tier-2 {
  border-color: var(--el-accent-line);
  color: var(--el-accent);
}
.tier-3-plus {
  background: var(--el-bg-raised);
  border-color: var(--el-border);
  color: var(--el-text-2);
}
.not-tier-1 {
  background: var(--el-bg-raised);
  border-color: var(--el-border-strong);
  color: var(--el-text-2);
}
</style>
