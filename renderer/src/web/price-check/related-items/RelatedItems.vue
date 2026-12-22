<template>
  <div v-if="result" :class="[$style['wrapper'], $style[clickPosition]]">
    <div v-if="'error' in result" class="p-2">
      {{ result.error }}
    </div>
    <div v-if="'related' in result" class="flex-1 p-2 w-1/2">
      <div
        v-for="item in result.related"
        :key="item.name"
        :class="{ 'bg-el-raised ring-1 ring-accent/40': item.highlight }"
        class="rounded-el-control px-1.5 py-0.5"
      >
        <item-quick-price
          currency-text
          fraction
          class="text-base font-semibold el-num"
          :price="item.price"
          :item-img="item.icon"
        />
        <div
          class="text-left text-gray-400 text-xs font-poe mb-1 whitespace-nowrap overflow-hidden"
        >
          {{ item.name }}
        </div>
      </div>
    </div>
    <div
      v-if="'items' in result && result.items.length"
      class="flex-1 p-2 w-1/2"
    >
      <div v-for="item in result.items" :key="item.name">
        <item-quick-price
          currency-text
          fraction
          class="text-base font-semibold el-num"
          :price="item.price"
          :item-img="item.icon"
        />
        <div
          class="text-left text-gray-400 text-xs font-poe mb-1 whitespace-nowrap overflow-hidden"
        >
          {{ item.name }}
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from "vue";
import { BaseType, ITEM_BY_REF } from "@/assets/data";
import { usePoeninja, CurrencyValue } from "@/web/background/Prices";
import { getDetailsId } from "../trends/getDetailsId";
import { ParsedItem } from "@/parser";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";

const { findPriceByQuery, autoCurrency, ITEM_DROP } = usePoeninja();

function findItemByQueryId(queryId: string): BaseType | undefined {
  const [ns, encodedName] = queryId.split("::");
  const [name, variant] = encodedName.split(" // ");
  let found = ITEM_BY_REF(ns as unknown as BaseType["namespace"], name);
  if (found && ns === "UNIQUE") {
    const filtered = found.filter((unique) => unique.unique!.base === variant);
    if (filtered.length) found = filtered;
  }
  // return any first item
  if (found && found.length) return found[0];
}

function findPriceByQueryId(queryId: string) {
  const [ns, encodedName] = queryId.split("::");
  const [name, variant] = encodedName.split(" // ");
  const priceEntry = findPriceByQuery({ ns, name, variant });
  if (priceEntry) {
    return autoCurrency(priceEntry.primaryValue);
  }
}

function getItemPrices(queryId: string) {
  const dropEntry = ITEM_DROP.value.find((entry) =>
    entry.query.includes(queryId),
  );
  if (!dropEntry) return null;

  const out = {
    related: [] as Array<{
      name: string;
      icon: string;
      price?: CurrencyValue;
      highlight: boolean;
    }>,
    items: [] as Array<{ name: string; icon: string; price?: CurrencyValue }>,
  };
  for (const itemId of dropEntry.query) {
    const dbItem = findItemByQueryId(itemId);
    // Exile Lens: a name the item data lacks does not hide the others
    if (!dbItem) continue;

    out.related.push({
      icon: dbItem.icon,
      name: dbItem.name,
      price: findPriceByQueryId(itemId),
      highlight: itemId === queryId,
    });
  }
  for (const itemId of dropEntry.items) {
    const dbItem = findItemByQueryId(itemId);
    if (!dbItem) continue;

    out.items.push({
      icon: dbItem.icon,
      name: dbItem.name,
      price: findPriceByQueryId(itemId),
    });
  }

  return out;
}

export default defineComponent({
  components: { ItemQuickPrice },
  props: {
    item: {
      type: Object as PropType<ParsedItem | null>,
      default: null,
    },
    clickPosition: {
      type: String,
      required: true,
    },
  },
  setup(props) {
    const result = computed(() => {
      if (!props.item) return;

      const queryId = getDetailsId(props.item);
      if (!queryId) return;

      return getItemPrices(
        `${queryId.ns}::${queryId.name}${queryId.variant ? ` // ${queryId.variant}` : ""}`,
      );
    });

    return { result };
  },
});
</script>

<style lang="postcss" module>
.wrapper {
  display: flex;
  margin-top: 8px;
  max-width: min(100%, 24rem);
  background: var(--el-bg);
  border: 1px solid var(--el-border);
  box-shadow: var(--el-highlight), var(--el-shadow);
  color: var(--el-text-2);
}

.inventory {
  border-radius: var(--el-radius-panel) 0 0 var(--el-radius-panel);
  border-right: none;
}

.stash {
  border-radius: 0 var(--el-radius-panel) var(--el-radius-panel) 0;
  border-left: none;
}
</style>
