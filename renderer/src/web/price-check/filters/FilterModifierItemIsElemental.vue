<template>
  <div v-if="options" class="flex gap-x-1">
    <button
      v-for="option in options"
      :class="[
        $style.button,
        { [$style.selected]: option.isSelected },
        $style[`type-${option.tag}`],
      ]"
      @click="option.select"
      @contextmenu.prevent="option.context"
      type="button"
    >
      {{ t(option.text) }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  StatFilter,
  ItemIsElementalModifier,
  INTERNAL_TRADE_IDS,
} from "./interfaces";

export default defineComponent({
  props: {
    filter: {
      type: Object as PropType<StatFilter>,
      required: true,
    },
  },
  setup(props) {
    function select(value: ItemIsElementalModifier) {
      const { filter } = props;
      filter.option!.value = value;
      filter.disabled = false;
      if (!filter.additionalInfo?.elementalInfo) return;
      const selectedRoll =
        filter.additionalInfo.elementalInfo[INTERNAL_TRADE_IDS[12 + value]];
      filter.roll = selectedRoll;
    }
    function selectRightClick(value: ItemIsElementalModifier) {
      const { filter } = props;
      filter.option!.value = value;
      filter.disabled = false;
      if (!filter.additionalInfo?.elementalInfo) return;
      const selectedRoll =
        filter.additionalInfo.elementalInfo[INTERNAL_TRADE_IDS[12 + value]];
      // User is telling us they only want to block other elemental types
      selectedRoll.min = "";
      selectedRoll.max = "";
      filter.roll = selectedRoll;
    }

    const options = computed(() => {
      const { filter } = props;
      if (filter.tradeId[0] !== "item.elemental_dps") return null;

      return (
        [
          [ItemIsElementalModifier.Any, INTERNAL_TRADE_IDS[12], "any"],
          [ItemIsElementalModifier.Fire, INTERNAL_TRADE_IDS[13], "fire"],
          [ItemIsElementalModifier.Cold, INTERNAL_TRADE_IDS[14], "cold"],
          [
            ItemIsElementalModifier.Lightning,
            INTERNAL_TRADE_IDS[15],
            "lightning",
          ],
        ] as const
      )
        .filter(
          ([, text]) =>
            filter.additionalInfo?.elementalInfo &&
            text in filter.additionalInfo.elementalInfo,
        )
        .map(([value, text, tag]) => ({
          text,
          select: () => select(value),
          context: () => selectRightClick(value),
          isSelected: filter.option!.value === value,
          tag,
        }));
    });

    const { t } = useI18n();
    return { t, options };
  },
});
</script>

<style lang="postcss" module>
.button {
  padding: 0 8px;
  border-radius: var(--el-radius-chip);
  background: var(--el-bg-raised);
  border: 1px solid var(--el-border);
  color: var(--el-text-2);
  font-size: 0.75rem;
  line-height: 1.15rem;
  transition: border-color var(--el-dur) var(--el-ease);

  &:hover {
    border-color: var(--el-border-strong);
  }
}

.selected {
  color: var(--el-text);
  border-color: var(--el-accent-line);
}
.type-fire {
  @apply text-fire;
}
.type-fire.selected {
  @apply border-fire;
}
.type-cold {
  @apply text-cold;
}
.type-cold.selected {
  @apply border-cold;
}
.type-lightning {
  @apply text-lightning;
}
.type-lightning.selected {
  @apply border-lightning;
}
</style>
