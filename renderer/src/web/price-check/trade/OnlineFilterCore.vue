<template>
  <template v-if="context === 'settings'">
    <SettingRow :label="t(':listing_type')">
      <SettingChoice
        v-model="filters.listingType"
        list
        :options="[
          ['available', t('Instant or Online')],
          ['securable', t('Instant')],
          ['online', t('Online')],
          ['any', t(':offline_toggle')],
        ]"
      />
    </SettingRow>
    <SettingRow :label="t(':listed')">
      <SettingChoice
        v-model="filters.listed"
        list
        :options="[
          [null, t(':any_time')],
          ['1day', t(':listed_1day')],
          ['3days', t(':listed_3days')],
          ['1week', t(':listed_1week')],
          ['2weeks', t(':listed_2weeks')],
          ['1month', t(':listed_1month')],
          ['2months', t(':listed_2months')],
        ]"
      />
    </SettingRow>
    <SettingRow :label="t('price_check.filter_currency')">
      <SettingChoice
        v-model="filters.currency"
        list
        :options="[
          [null, t(':currency_any')],
          ['exalted', t(':currency_only_exalted')],
          ['chaos', t(':currency_only_chaos')],
          ['divine', t(':currency_only_div')],
          ['exalted_divine', t(':currency_exalted_div')],
        ]"
      />
    </SettingRow>
  </template>
  <!-- the popover closes on mouseleave, without a blur of the field -->
  <div v-else class="flex gap-x-8" @mouseleave="applyMaxPrice">
    <div class="flex flex-col gap-y-1">
      <template v-if="api === 'trade'">
        <ui-radio v-model="filters.listingType" value="available">{{
          t("Instant or Online")
        }}</ui-radio>
        <ui-radio v-model="filters.listingType" value="securable">{{
          t("Instant")
        }}</ui-radio>
        <ui-radio v-model="filters.listingType" value="online">{{
          t("Online")
        }}</ui-radio>
        <ui-radio v-model="filters.listingType" value="any">{{
          t(":offline_toggle")
        }}</ui-radio>
      </template>
      <template v-else>
        <ui-radio v-model="filters.listingType" value="onlineleague">{{
          t(":in_league_toggle")
        }}</ui-radio>
        <ui-radio v-model="filters.listingType" value="online">{{
          t("Online")
        }}</ui-radio>
        <ui-radio v-model="filters.listingType" value="any">{{
          t(":offline_toggle")
        }}</ui-radio>
      </template>
      <template v-if="api === 'trade'">
        <ui-radio v-model="filters.listed" :value="null" class="mt-3">{{
          t(":listed_any_time")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="1day">{{
          t(":listed_1day")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="3days">{{
          t(":listed_3days")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="1week">{{
          t(":listed_1week")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="2weeks">{{
          t(":listed_2weeks")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="1month">{{
          t(":listed_1month")
        }}</ui-radio>
        <ui-radio v-model="filters.listed" value="2months">{{
          t(":listed_2months")
        }}</ui-radio>
      </template>
    </div>
    <div class="flex flex-col gap-y-1">
      <ui-radio
        v-for="league of tradeLeagues"
        :key="league.id"
        v-model="filters.league"
        :value="league.id"
        >{{ league.id }}</ui-radio
      >
      <template v-if="api === 'trade'">
        <ui-radio class="mt-3" v-model="filters.currency" :value="null">{{
          t(":currency_any")
        }}</ui-radio>
        <ui-radio v-model="filters.currency" value="exalted">{{
          t(":currency_only_exalted")
        }}</ui-radio>
        <ui-radio v-model="filters.currency" value="chaos">{{
          t(":currency_only_chaos")
        }}</ui-radio>
        <ui-radio v-model="filters.currency" value="divine">{{
          t(":currency_only_div")
        }}</ui-radio>
        <ui-radio v-model="filters.currency" value="exalted_divine">{{
          t(":currency_exalted_div")
        }}</ui-radio>
        <label
          class="mt-3 flex items-center gap-2"
          :title="t(':max_price_title')"
        >
          <span>{{ t(":max_price") }}</span>
          <input
            v-model="maxPrice"
            type="text"
            inputmode="decimal"
            class="el-input el-num w-16 text-right"
            @keydown.enter="applyMaxPrice"
            @blur="applyMaxPrice"
          />
          <span class="text-gray-400">{{
            maxPriceUnit(filters.currency)
          }}</span>
        </label>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, ref, watch } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { ItemFilters } from "../filters/interfaces";
import { useLeagues } from "@/web/background/Leagues";

import UiRadio from "@/web/ui/UiRadio.vue";
import SettingRow from "@/web/settings/SettingRow.vue";
import SettingChoice from "@/web/settings/SettingChoice.vue";
import { maxPriceUnit, parseMaxPrice } from "./max-price";

export default defineComponent({
  components: {
    UiRadio,
    SettingRow,
    SettingChoice,
  },
  props: {
    filters: {
      type: Object as PropType<ItemFilters["trade"]>,
      required: true,
    },
    api: {
      type: String as PropType<"trade" | "bulk">,
      required: true,
    },
    context: {
      type: String as PropType<"price-check" | "settings">,
      default: "price-check",
    },
  },
  setup(props) {
    const { list: tradeLeagues } = useLeagues();
    const { t } = useI18nNs("online_filter");

    // every change of the filters searches again, so typing only fills this
    const maxPrice = ref("");
    const showMaxPrice = () => {
      maxPrice.value = String(props.filters.maxPrice ?? "");
    };
    watch(() => props.filters.maxPrice, showMaxPrice, { immediate: true });

    return {
      maxPrice,
      maxPriceUnit,
      applyMaxPrice() {
        const price = parseMaxPrice(maxPrice.value);
        if (price !== (props.filters.maxPrice ?? null)) {
          props.filters.maxPrice = price;
        }
        showMaxPrice();
      },
      tradeLeagues,
      t,
    };
  },
});
</script>
