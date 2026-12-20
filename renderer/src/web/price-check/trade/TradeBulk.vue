<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto">
    <!-- @TODO: fix "Matched" text jumping (min-height: 22px) -->
    <div
      class="mb-2 flex justify-between items-center"
      style="min-height: 1.75rem"
    >
      <div class="flex items-center text-gray-400">
        <span class="mr-1.5">{{ t(":matched") }}</span>
        <span
          v-if="!result"
          class="el-spinner"
          style="width: 12px; height: 12px"
        />
        <div v-else class="flex items-center el-seg">
          <button
            class="flex items-center gap-1 el-num"
            :class="{ 'is-active': selectedCurr === 'xchgExalted' }"
            @click="selectedCurr = 'xchgExalted'"
          >
            <img src="/images/exa.png" class="trade-bulk-currency-icon" />
            <span>{{ result.xchgExalted.listed.value?.total ?? "?" }}</span>
          </button>
          <button
            class="flex items-center gap-1 el-num"
            :class="{ 'is-active': selectedCurr === 'xchgChaos' }"
            @click="selectedCurr = 'xchgChaos'"
          >
            <img src="/images/chaos.png" class="trade-bulk-currency-icon" />
            <span>{{ result.xchgChaos.listed.value?.total ?? "?" }}</span>
          </button>
          <button
            class="flex items-center gap-1 el-num"
            :class="{ 'is-active': selectedCurr === 'xchgStable' }"
            @click="selectedCurr = 'xchgStable'"
          >
            <img src="/images/divine.png" class="trade-bulk-currency-icon" />
            <span>{{ result.xchgStable.listed.value?.total ?? "?" }}</span>
          </button>
        </div>
        <span v-if="result" class="ml-1"
          ><online-filter :filters="filters" api="bulk"
        /></span>
      </div>
      <trade-links v-if="result" :get-link="makeTradeLink" />
    </div>
    <div
      v-if="unitPrice"
      class="mb-1.5 flex min-w-0 items-center gap-1 whitespace-nowrap px-2 text-gray-400"
      :title="t(':median_title', [unitPrice.count])"
    >
      <!-- a long name is cut, never wrapped: a second row would push the table down -->
      <span class="truncate">{{ "1 \u00d7 " + item.info.name }}</span>
      <span>=</span>
      <span class="el-num font-semibold text-gray-100">{{
        unitPrice.price
      }}</span>
      <img :src="currencyIcon" class="h-5 w-5 shrink-0" alt="" />
    </div>
    <div class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="el-table w-full">
        <thead>
          <tr class="text-left">
            <th class="trade-table-heading">
              <div class="px-2">{{ t(":price") }}</div>
            </th>
            <th class="trade-table-heading">
              <div class="pl-1 pr-2 flex">
                <span
                  class="min-w-[2.5rem] inline-block text-right -ml-px mr-px"
                  >{{
                  selectedCurr === "xchgExalted"
                    ? "exalt"
                    : selectedCurr === "xchgChaos"
                      ? "chaos"
                      : "div"
                }}</span><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="inline-block min-w-[2rem]">{{ t(":bulk") }}</span>
              </div>
            </th>
            <th class="trade-table-heading">
              <div class="px-1">{{ t(":stock") }}</div>
            </th>
            <th class="trade-table-heading">
              <div class="px-1">{{ t(":fulfill") }}</div>
            </th>
            <th class="trade-table-heading" :class="{ 'w-full': !showSeller }">
              <div class="pl-4 pr-2">
                <span class="ml-1" style="padding-left: 0.375rem">{{
                  t(":listed")
                }}</span>
              </div>
            </th>
            <th v-if="showSeller" class="trade-table-heading w-full">
              <div class="px-2">{{ t(":seller") }}</div>
            </th>
          </tr>
        </thead>
        <tbody style="overflow: scroll">
          <template v-for="(result, idx) in selectedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <tr v-else :key="result.id">
              <td class="px-2 font-semibold text-gray-100">
                {{
                  Number((result.exchangeAmount / result.itemAmount).toFixed(4))
                }}
              </td>
              <td class="whitespace-nowrap pl-1">
                <span class="inline-block min-w-[2.5rem] text-right">{{
                  result.exchangeAmount
                }}</span><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="inline-block w-8">{{ result.itemAmount }}</span>
              </td>
              <td class="px-1 text-right">{{ result.stock }}</td>
              <td class="px-1 text-right">
                <i
                  v-if="result.stock < result.itemAmount"
                  class="fas fa-exclamation-triangle mr-1 text-warning text-xs"
                ></i
                >{{ Math.floor(result.stock / result.itemAmount) }}
              </td>
              <td class="whitespace-nowrap pl-4 pr-2">
                <div class="inline-flex items-center">
                  <div
                    class="account-status"
                    :class="result.accountStatus"
                  ></div>
                  <div class="ml-1.5 text-xs text-gray-400">
                    {{ result.relativeDate }}
                  </div>
                </div>
                <span
                  v-if="!showSeller && result.isMine"
                  class="el-chip el-chip-accent ml-1"
                  >{{ t("You") }}</span
                >
              </td>
              <td v-if="showSeller" class="max-w-0 px-2 whitespace-nowrap">
                <span v-if="result.isMine" class="el-chip el-chip-accent">{{
                  t("You")
                }}</span>
                <div
                  v-else
                  class="truncate text-xs text-gray-300"
                  :title="
                    showSeller === 'ign' ? result.ign : result.accountName
                  "
                >
                  {{ showSeller === "ign" ? result.ign : result.accountName }}
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
  <rate-limit-wait-box
    v-else-if="rateLimitWait"
    class="mb-4"
    :wait="rateLimitWait"
    @retry="execSearch"
    @open-browser="openTradeLink"
  />
  <ui-error-box class="mb-4" v-else>
    <template #name>{{ t(":error") }}</template>
    <trade-site-error-text v-if="siteError" :error="siteError" />
    <p v-else>{{ t(":error_text", [error]) }}</p>
    <template #actions>
      <button class="btn btn-primary" @click="execSearch">
        {{ t("Retry") }}
      </button>
      <button class="btn" @click="openTradeLink">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
</template>

<script lang="ts">
import {
  defineComponent,
  PropType,
  computed,
  watch,
  shallowRef,
  inject,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import RateLimitWaitBox from "./RateLimitWaitBox.vue";
import TradeSiteErrorText from "./TradeSiteErrorText.vue";
import { createTradeRequest } from "./pathofexile-bulk";
import { tradeSearchLink } from "./common";
import { AppConfig } from "@/web/Config";
import { ItemFilters } from "../filters/interfaces";
import { ParsedItem } from "@/parser";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import OnlineFilter from "./OnlineFilter.vue";
import TradeLinks from "./TradeLinks.vue";
import { Host } from "@/web/background/IPC";
import { useBulkApi } from "./bulk-api";
import { medianUnitPrice } from "./bulk-unit-price";
import { usePoeninja } from "@/web/background/Prices";
import { getDetailsId } from "../trends/getDetailsId";

const CURRENCY_ICONS = {
  xchgExalted: "/images/exa.png",
  xchgChaos: "/images/chaos.png",
  xchgStable: "/images/divine.png",
};

export default defineComponent({
  components: {
    OnlineFilter,
    RateLimitWaitBox,
    TradeLinks,
    TradeSiteErrorText,
    UiErrorBox,
  },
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
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const { error, rateLimitWait, siteError, result, search } = useBulkApi();
    const { findPriceByQuery } = usePoeninja();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const useExalts = computed(() => widget.value.coreCurrency === "exalted");

    const selectedCurr = shallowRef<"xchgExalted" | "xchgChaos" | "xchgStable">(
      // only does this check on first load, otherwise will use last used currency
      widget.value.coreCurrency === "exalted" ? "xchgExalted" : "xchgChaos",
    );

    const selectedResults = computed(() => {
      const arr = Array(8);
      if (!result.value) return arr;

      const listed = result.value[selectedCurr.value].listedLazy.value;
      arr.splice(0, listed.length, ...listed);
      return arr;
    });

    type CurrencyTab = "xchgExalted" | "xchgChaos" | "xchgStable";

    // Exile Lens: open the tab the poe.ninja price reads best in, as the
    // rest of the app shows prices: a divine or more in divines, less in the
    // core currency. Without a price, or when that tab has no listings, the
    // listing count decides. Idea from the Amescha fork (fb8e376d).
    function tabByNinjaPrice(): CurrencyTab | undefined {
      const query = getDetailsId(props.item);
      const inDivines = query ? findPriceByQuery(query)?.primaryValue : null;
      if (!inDivines || !(inDivines > 0)) return undefined;
      const tab: CurrencyTab =
        inDivines >= 1
          ? "xchgStable"
          : useExalts.value
            ? "xchgExalted"
            : "xchgChaos";
      return result.value?.[tab].listed.value?.total ? tab : undefined;
    }

    watch(result, () => {
      const byPrice = tabByNinjaPrice();
      if (byPrice) {
        selectedCurr.value = byPrice;
        return;
      }

      // TODO: If we start having more than just ex & c, this is not scalable
      const stableTotal = result.value?.xchgStable.listed.value?.total;
      const exaltedTotal = result.value?.xchgExalted.listed.value?.total;
      const chaosTotal = result.value?.xchgChaos.listed.value?.total;

      if (stableTotal == null) {
        selectedCurr.value = useExalts.value ? "xchgExalted" : "xchgChaos";
      } else if (exaltedTotal == null) {
        selectedCurr.value = "xchgStable";
      } else if (chaosTotal == null) {
        selectedCurr.value = "xchgStable";
      } else {
        if (useExalts.value) {
          selectedCurr.value =
            stableTotal > exaltedTotal ? "xchgStable" : "xchgExalted";
        } else {
          selectedCurr.value =
            stableTotal > chaosTotal ? "xchgStable" : "xchgChaos";
        }
      }
    });

    const unitPrice = computed(() => medianUnitPrice(selectedResults.value));
    const currencyIcon = computed(() => CURRENCY_ICONS[selectedCurr.value]);

    function makeTradeLink(_have?: string[]) {
      const have =
        _have ??
        (selectedCurr.value === "xchgStable"
          ? ["divine"]
          : selectedCurr.value === "xchgExalted"
            ? ["exalted"]
            : ["chaos"]);
      const httpPostBody = createTradeRequest(props.filters, props.item, have);
      return tradeSearchLink(
        props.filters.trade.league,
        httpPostBody,
        "exchange",
      );
    }

    const { t } = useI18nNs("trade_result");

    return {
      t,
      error,
      rateLimitWait,
      siteError,
      result,
      selectedResults,
      selectedCurr,
      unitPrice,
      currencyIcon,
      execSearch: () => {
        search(props.item, props.filters);
      },
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      async openTradeLink() {
        const link = await makeTradeLink(["mirror"]);
        if (widget.value.builtinBrowser && Host.isElectron) {
          showBrowser(link);
        } else {
          window.open(link);
        }
      },
    };
  },
});
</script>

<style lang="postcss">
.trade-bulk-currency-icon {
  width: 1.5rem;
  height: 1.5rem;
  margin: -0.25rem;
  margin-right: 0;
  filter: grayscale(1);
  opacity: 0.7;
  transition:
    filter var(--el-dur) var(--el-ease),
    opacity var(--el-dur) var(--el-ease);
}

.is-active > .trade-bulk-currency-icon {
  filter: none;
  opacity: 1;
}

.trade-table-heading {
  @apply whitespace-nowrap;
}
</style>
