<template>
  <div v-if="priceData" :class="$style.summary">
    <div
      v-if="priceData.volume && volumeSetting !== 'none'"
      @click="openNinja"
      :class="$style.side"
      class="el-num"
    >
      <!-- Currency per hour -->
      <div
        v-if="volumeSetting === 'value' || volumeSetting === 'both'"
        class="flex flex-row items-center"
      >
        {{ priceData.volume.primaryVolumePerHour }}
        <div class="w-6 h-6 flex items-center justify-center shrink-0">
          <core-currency-img :currency="priceData.volume.currency" />
        </div>
        <div class="text-xs text-gray-600">{{ t(":per_hour") }}</div>
      </div>
      <!-- Items per hour -->
      <div
        v-if="volumeSetting === 'item' || volumeSetting === 'both'"
        class="flex flex-row items-center"
      >
        {{ priceData.volume.itemsPerHour }}
        <div class="w-6 h-6 flex items-center justify-center shrink-0">
          <ui-item-img :icon="itemImg" overflow-hidden />
        </div>
        <div class="text-xs text-gray-600">{{ t(":per_hour") }}</div>
      </div>
    </div>
    <item-quick-price
      class="flex-1 justify-center el-num"
      :class="$style.price"
      :price="priceData.price"
      :fraction="filters.stackSize != null"
      :item-img="itemImg"
      :item-base="item.info"
    >
      <template #item v-if="isValuableBasetype">
        <span class="text-gray-400 text-sm font-normal">{{
          t(":base_item")
        }}</span>
      </template>
    </item-quick-price>
    <div
      v-if="priceData.change || priceData.volume"
      class="flex flex-col items-end gap-y-1"
    >
      <div
        v-if="priceData.change"
        @click="openNinja"
        :class="$style['trend-btn']"
      >
        <div class="flex flex-col items-end gap-y-0.5">
          <span
            class="el-chip el-num"
            :class="{
              'el-chip-positive': priceData.change.forecast === 'up',
              'el-chip-negative': priceData.change.forecast === 'down',
            }"
          >
            <i
              v-if="priceData.change.forecast === 'down'"
              class="fas fa-arrow-down text-[0.625rem]"
            ></i>
            <i
              v-if="priceData.change.forecast === 'up'"
              class="fas fa-arrow-up text-[0.625rem]"
            ></i>
            <span v-if="priceData.change.forecast === 'const'">±</span>
            <span>{{ priceData.change.text }}</span>
          </span>
          <div class="text-xs text-gray-600 leading-none">
            {{ t(":graph_7d") }}
          </div>
        </div>
        <div v-if="priceData.change" class="w-12 h-8">
          <vue-apexcharts
            type="area"
            :options="{
              chart: {
                sparkline: { enabled: true },
                animations: { enabled: false },
              },
              stroke: {
                curve: 'smooth',
                width: 1.5,
                colors: [
                  priceData.change.forecast === 'up'
                    ? '#4ADE80' /* positive */
                    : priceData.change.forecast === 'down'
                      ? '#F87171' /* negative */
                      : '#A4ABB6' /* text-2 */,
                ],
              },
              fill: {
                colors: [
                  priceData.change.forecast === 'up'
                    ? '#4ADE80'
                    : priceData.change.forecast === 'down'
                      ? '#F87171'
                      : '#A4ABB6',
                ],
                type: 'solid',
                opacity: 0.14,
              },
              tooltip: { enabled: false },
              plotOptions: { area: { fillTo: 'end' } },
              yaxis: {
                show: false,
                min: priceData.change.graph.drawMin,
                max: priceData.change.graph.drawMax,
              },
            }"
            :series="[
              {
                data: priceData.change.graph.points,
              },
            ]"
          />
        </div>
      </div>
      <div v-if="priceData.volume" class="flex flex-row items-center pr-1">
        <div class="text-xs text-gray-600">{{ t(":highest_volume") }}</div>

        <div class="w-6 h-6 flex items-center justify-center shrink-0">
          <core-currency-img
            :currency="priceData.volume.highestVolumeCurrency"
          />
        </div>
      </div>
    </div>
  </div>
  <div v-else-if="!item.info.craftable" :class="$style.summary">
    <item-quick-price
      class="flex-1 justify-center el-num"
      :class="$style.price"
      currency-text
      :item-img="itemImg"
      :item-base="item.info"
    />
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import {
  CurrencyValue,
  displayRounding,
  usePoeninja,
} from "@/web/background/Prices";
import { isValuableBasetype, getDetailsId } from "./getDetailsId";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import VueApexcharts from "vue3-apexcharts";
import { ParsedItem } from "@/parser";
import { ItemFilters } from "../filters/interfaces";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import UiItemImg from "@/web/ui/UiItemImg.vue";
import CoreCurrencyImg from "@/web/ui/CoreCurrencyImg.vue";
import { itemIcon } from "../trade/listing-icon";

export default defineComponent({
  components: {
    ItemQuickPrice,
    VueApexcharts,
    UiItemImg,
    CoreCurrencyImg,
  },
  props: {
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
  },
  setup(props) {
    const { t } = useI18nNs("trade_result");
    const { findPriceByQuery, autoCurrency } = usePoeninja();

    const itemImg = computed(() => itemIcon(props.item.info));

    const volumeSetting = computed(
      () => AppConfig<PriceCheckWidget>("price-check")!.currencyVolume,
    );

    const priceData = computed(() => {
      const detailsId = getDetailsId(props.item);
      const entry = detailsId && findPriceByQuery(detailsId);
      if (!entry) return;
      const price = autoCurrency(
        entry.primaryValue,
        props.item.info.refName === "Divine Orb",
      );

      const data: {
        price: CurrencyValue;
        change?: {
          graph: { points: number[]; drawMin: number; drawMax: number };
          forecast: string;
          text: string;
        } | null;
        url: string;
        volume?: {
          currency: string;
          primaryVolumePerHour: string;
          itemsPerHour: string;
          highestVolumeCurrency: string;
        };
      } = {
        price,
        change: entry.sparkline.data
          ? deltaFromGraph(entry.sparkline.data)
          : undefined,
        url: entry.url,
      };

      if ("volumePrimaryValue" in entry) {
        const perHour = autoCurrency(entry.volumePrimaryValue);

        const itemsPerHour =
          perHour!.min /
          (perHour!.currency === "div" ? entry.primaryValue : price.min);

        data.volume = {
          currency: perHour!.currency,
          primaryVolumePerHour: displayRounding(perHour!.min),
          itemsPerHour: displayRounding(itemsPerHour!, false, true),
          highestVolumeCurrency: entry.maxVolumeCurrency,
        };
      }

      return data;
    });

    return {
      t,
      priceData,
      itemImg,
      openNinja() {
        window.open(priceData.value!.url);
      },
      isValuableBasetype: computed(() => {
        return isValuableBasetype(props.item);
      }),
      volumeSetting,
    };
  },
});

function deltaFromGraph(graphPoints: Array<number | null>) {
  const points = graphPoints.filter((p) => p != null) as number[];
  if (points.length < 2) return null;

  let forecast = "const";
  if (points.length === 7) {
    if (
      points.filter((p) => p > 0).length >= 4 ||
      points.slice(4).every((p) => p > 0)
    ) {
      forecast = "up";
    } else if (
      points.filter((p) => p < 0).length >= 4 ||
      points.slice(4).every((p) => p < 0)
    ) {
      forecast = "down";
    }
  }

  const mean = points.reduce((a, b) => a + b) / points.length;
  const changeVal = Math.sqrt(
    points.map((x) => Math.pow(x - mean, 2)).reduce((a, b) => a + b) /
      (points.length - 1),
  );

  return {
    graph: {
      points,
      drawMin: Math.min(...points) - (changeVal || 1),
      drawMax: Math.max(...points) + (changeVal || 1),
    },
    forecast,
    text: `${Math.round(changeVal * 2)}\u2009%`,
  };
}
</script>

<style lang="postcss" module>
.summary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 3.5rem;
  margin-bottom: 12px;
  padding: 6px 8px;
  border-radius: var(--el-radius-control);
  background: var(--el-bg-sunken);
  border: 1px solid var(--el-border);
}

.price {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--el-text);
}

.side {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 2px 6px;
  border-radius: var(--el-radius-control);
  color: var(--el-text-2);
  cursor: pointer;
  transition: background-color var(--el-dur) var(--el-ease);

  &:hover {
    background: var(--el-bg-hover);
  }
}

.trend-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  border-radius: var(--el-radius-control);
  padding: 2px 4px;
  transition: background-color var(--el-dur) var(--el-ease);

  &:hover {
    background: var(--el-bg-hover);
  }
}
</style>
