<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto">
    <div class="mb-2 flex items-center">
      <div class="flex items-center text-gray-400 mr-2">
        <span class="mr-1">{{ t(":matched") }}</span>
        <span
          v-if="!list"
          class="el-spinner"
          style="width: 12px; height: 12px"
        />
        <span v-else class="text-gray-200 font-semibold el-num"
          >{{ list.total }}{{ list.inexact ? "+" : "" }}</span
        >
      </div>
      <online-filter v-if="list" :filters="filters" api="trade" />
      <div class="flex-1"></div>
      <button
        v-if="list"
        class="el-icon-btn mr-1"
        :class="{ 'is-active': savedSearch }"
        :title="t(savedSearch ? 'saved_searches.remove' : 'saved_searches.save')"
        @click="toggleSaved"
      >
        <i class="fa-star" :class="savedSearch ? 'fas' : 'far'" />
      </button>
      <trade-links v-if="list" :get-link="makeTradeLink" />
    </div>

    <div
      v-if="summary"
      class="mb-1.5 flex items-center gap-1 px-2 text-gray-400"
      :title="t(':asking_title', [summary.sellers])"
    >
      <i18n-t keypath="trade_result.asking_price" tag="span">
        <span class="el-num font-semibold text-gray-100"
          >{{ summary.typical.priceAmount }}
          {{ summary.typical.priceCurrency }}</span
        >
      </i18n-t>
      <img v-if="priceIcon" :src="priceIcon" class="h-5 w-5" alt="" />
    </div>

    <div v-if="nothingFound" class="el-card p-3" role="status">
      <h4 class="font-semibold text-gray-100">{{ t(":nothing_found") }}</h4>
      <p class="text-gray-400">{{ t(":nothing_found_hint") }}</p>
    </div>
    <div v-else class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="el-table w-full">
        <thead>
          <tr class="text-left">
            <th class="trade-table-heading">
              <div class="px-2">{{ t(":price") }}</div>
            </th>
            <th v-if="item.stackSize" class="trade-table-heading">
              <div class="px-2">{{ t(":stock") }}</div>
            </th>
            <th v-if="filters.itemLevel" class="trade-table-heading">
              <div class="px-2">{{ t(":item_level") }}</div>
            </th>
            <th
              v-if="isGem || item.category === ItemCategory.UncutGem"
              class="trade-table-heading"
            >
              <!-- a gem has the most columns: less space around the titles and a
                   short one leave room for the seller -->
              <div :class="isGem ? 'pl-2' : 'px-2'">{{ t(":gem_level") }}</div>
            </th>
            <th v-if="isGem || grantsSkill" class="trade-table-heading">
              <div :class="isGem ? 'pl-2' : 'px-2'">
                {{ t(isGem ? ":sockets" : ":gem_sockets") }}
              </div>
            </th>
            <th
              v-if="(filters.quality && !filters.quality.disabled) || isGem"
              class="trade-table-heading"
            >
              <div :class="isGem ? 'pl-2' : 'px-2'">{{ t(":quality") }}</div>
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
          <template v-for="(result, idx) in groupedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <trade-item
              v-else
              :key="result.id"
              :result="result"
              :item="item"
              :show-seller="showSeller"
              :item-level="filters.itemLevel"
              :quality="filters.quality"
              :outlier="summary?.outliers.has(result.id)"
            />
          </template>
        </tbody>
      </table>
      <div
        v-if="nextPageSize || loadMoreError"
        class="mt-2 flex items-center gap-2 px-2">
        <button
          v-if="nextPageSize"
          class="btn btn-sm shrink-0"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ t(":load_more", [nextPageSize]) }}
          <span
            v-if="loadingMore"
            class="el-spinner"
            style="width: 10px; height: 10px"
          />
        </button>
        <span v-if="loadMoreError" class="text-xs text-negative" role="alert">{{
          loadMoreErrorText
        }}</span>
      </div>
      <!-- LIKELY PRICE FIXED -->
      <div v-if="isLikelyPriceFixed" class="el-card p-2 mt-2">
        <div class="flex items-center text-gray-400 leading-tight">
          <i class="fas fa-exclamation-triangle text-warning mr-2" />
          <div>
            {{ t(":likely_price_fixed") }}
          </div>
          <div class="flex-1" />
          <div class="pl-2">
            <button class="btn btn-sm" @click="execFilterExaltDivine">
              {{ t(":filter_exalt_divine") }}
              <i class="fas fa-history text-xs" />
            </button>
          </div>
        </div>
      </div>

      <!-- Extraction Value -->
      <extraction-value :item="item" :first-result="groupedResults.at(0)" />

      <!-- ADDED AUGMENTS COST -->
      <!-- <div
        v-if="addedAugments && addedAugments.length"
        class="p-2 border-2 border-gray-600 rounded mt-2 flex items-center"
      >
        <div class="w-fit">{{ t(":added_augments") }}</div>
        <div class="flex px-2 items-center">
          <item-sum-price
            :items="
              addedAugments.map((augment) =>
                augment ? augment.baseItem : null,
              )
            "
          />
        </div>
      </div> -->
    </div>
  </div>
  <rate-limit-wait-box
    v-else-if="rateLimitWait"
    :wait="rateLimitWait"
    @retry="execSearch"
    @open-browser="openTradeLink"
  />
  <ui-error-box v-else>
    <template #name>{{ t(":error") }}</template>
    <trade-site-error-text v-if="siteError" :error="siteError" />
    <p v-else>{{ t(":error_text", [error]) }}</p>
    <div v-if="error && errorFix" class="el-card px-2 py-1 text-gray-300">
      {{ errorFix }}
    </div>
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
  computed,
  PropType,
  inject,
  ref,
  onMounted,
  onUnmounted,
  watch,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import UiPopover from "@/web/ui/Popover.vue";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import RateLimitWaitBox from "./RateLimitWaitBox.vue";
import TradeSiteErrorText from "./TradeSiteErrorText.vue";
import { createTradeRequest } from "./pathofexile-trade";
import { tradeSearchLink } from "./common";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { ItemFilters, StatFilter } from "../filters/interfaces";
import { ItemCategory, ParsedItem } from "@/parser";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import OnlineFilter from "./OnlineFilter.vue";
import TradeLinks from "./TradeLinks.vue";
import TradeItem from "./TradeItem.vue";
import { useTradeApi } from "./trade-api";
import { RateLimitWaitError } from "./RateLimitWaitError";
import { TradeSiteError } from "./TradeSiteError";
import { usePoeninja } from "@/web/background/Prices";
import { summarizeListings } from "./listing-summary";
import { rememberListingIcon } from "./listing-icon";
import {
  addSavedSearch,
  findSavedSearch,
  removeSavedSearch,
} from "@/web/saved-searches/saved-searches";
import { GEM, GRANTS_REAL_SKILL } from "@/parser/meta";
import ItemSumPrice from "@/web/ui/ItemSumPrice.vue";
import ExtractionValue from "./ExtractionValue.vue";

const PRICE_ICONS: Record<string, string> = {
  exalted: "/images/exa.png",
  chaos: "/images/chaos.png",
  divine: "/images/divine.png",
};

const SHOW_RESULTS = 20;

export default defineComponent({
  components: {
    ExtractionValue,
    ItemQuickPrice,
    ItemSumPrice,
    OnlineFilter,
    TradeLinks,
    TradeItem,
    UiErrorBox,
    RateLimitWaitBox,
    TradeSiteErrorText,
    UiPopover,
  },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    stats: {
      type: Array as PropType<StatFilter[]>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const {
      error,
      rateLimitWait,
      siteError,
      searchResult,
      groupedResults,
      firstPagesLoaded,
      nextPageSize,
      loadingMore,
      loadMoreError,
      loadMore,
      search,
    } = useTradeApi();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const { t } = useI18nNs("trade_result");
    const { divineRates } = usePoeninja();
    // reads the rates too, so the line fills in when the price data arrives
    const summary = computed(() =>
      firstPagesLoaded.value
        ? summarizeListings(groupedResults.value, divineRates.value)
        : null,
    );
    watch(groupedResults, (results) => {
      rememberListingIcon(
        props.item.info,
        results.map((r) => r.displayItem),
      );
    });

    function makeTradeLink() {
      return tradeSearchLink(
        props.filters.trade.league,
        searchResult.value
          ? searchResult.value.id
          : createTradeRequest(props.filters, props.stats, props.item),
      );
    }

    const searchBody = computed(() =>
      searchResult.value
        ? createTradeRequest(props.filters, props.stats, props.item)
        : null,
    );
    const savedSearch = computed(
      () =>
        searchBody.value &&
        findSavedSearch(props.filters.trade.league, searchBody.value),
    );
    function toggleSaved() {
      if (savedSearch.value) {
        removeSavedSearch(savedSearch.value.id);
      } else if (searchBody.value) {
        addSavedSearch(
          props.filters.trade.league,
          searchBody.value,
          props.item,
          props.stats,
        );
      }
    }

    // Shift Key Detection
    const isShiftPressed = ref(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = true;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = false;
      }
    };

    onMounted(() => {
      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);
    });

    onUnmounted(() => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    });

    return {
      t,
      summary,
      priceIcon: computed(
        () => PRICE_ICONS[summary.value?.typical.priceCurrency ?? ""],
      ),
      list: searchResult,
      groupedResults: computed(() => {
        return [
          ...groupedResults.value,
          ...(groupedResults.value.length < SHOW_RESULTS
            ? Array<undefined>(SHOW_RESULTS - groupedResults.value.length)
            : []),
        ];
      }),
      nothingFound: computed(() => searchResult.value?.result.length === 0),
      nextPageSize,
      loadingMore,
      loadMore,
      loadMoreError,
      loadMoreErrorText: computed(() => {
        const err = loadMoreError.value;
        if (err instanceof RateLimitWaitError) {
          return t(":wait_countdown", [err.seconds]);
        }
        return err instanceof TradeSiteError
          ? t(`:site_${err.kind}`, [err.status])
          : err?.message;
      }),
      execSearch: () => {
        search(props.filters, props.stats, props.item);
      },
      execFilterExaltDivine: () => {
        props.filters.trade.currency = "exalted_divine";
      },
      error,
      rateLimitWait,
      siteError,
      errorFix: computed(() => {
        if (error.value?.startsWith("Query is too complex.")) {
          return t(":fix_complex_query");
        }

        return undefined;
      }),
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      savedSearch,
      toggleSaved,
      async openTradeLink() {
        showBrowser(await makeTradeLink());
      },
      // Shift key state and methods
      isShiftPressed,
      ItemCategory,
      isGem: computed(
        () => props.item.category && GEM.has(props.item.category),
      ),
      grantsSkill: computed(
        () => props.item.category && GRANTS_REAL_SKILL.has(props.item.category),
      ),
      isLikelyPriceFixed: computed(() => {
        // if it isn't filling listings it probably is fine
        if (groupedResults.value.length <= 15) {
          return false;
        }
        const commonCurrencyPrices = groupedResults.value.filter((res) => {
          return (
            // is a common currency
            /chaos|exalted|divine/i.test(res.priceCurrency) ||
            // is a common very low value currency (but not enhanced versions)
            // NOTE: BECAUSE WE CANT HAVE NICE THINGS HERE
            ((res.priceCurrency === "aug" ||
              res.priceCurrency === "regal" ||
              res.priceCurrency === "transmute") &&
              res.priceAmount < 30)
          );
        });
        if (commonCurrencyPrices.length < 5) {
          return true;
        }

        return false;
      }),
      addedAugments: computed(() => {
        return props.item.augmentSockets?.augments.filter(
          (i) => i && !i.existing,
        );
      }),
    };
  },
});
</script>

<style lang="postcss">
.trade-table-heading {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0;
  margin: 0;
  white-space: nowrap;
  background: var(--el-bg-solid);
  color: var(--el-text-3);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;

  & > div {
    padding-top: 4px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--el-border);
  }
}

.account-status {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 100%;
  flex-shrink: 0;

  &.instantBuyout {
    box-shadow: inset 0 0 0 1.5px var(--el-positive);
  }

  &.online {
    background: var(--el-positive);
  }

  &.offline {
    background: var(--el-negative);
  }

  &.afk {
    background: var(--el-warning);
  }

  &.rank-2 {
    @apply bg-blue-400;
  }

  &.rank-3 {
    @apply bg-yellow-500;
  }
}
</style>
