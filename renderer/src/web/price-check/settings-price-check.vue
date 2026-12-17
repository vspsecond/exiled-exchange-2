<template>
  <div class="el-settings-page">
    <h2 class="el-section-title mb-4">{{ t("price_check.name") }}</h2>
    <div class="mb-2" v-if="!leagues.error.value">
      <div class="mb-1 flex-1">
        {{ t("league") }}
        <button
          class="btn btn-sm ml-2"
          @click="leagues.load"
          :disabled="leagues.isLoading.value"
        >
          {{ t("Refresh") }}
        </button>
      </div>
      <div v-if="leagues.isLoading.value" class="mb-4">
        <span class="el-spinner align-middle mr-1" />
        {{ t("app.leagues_loading") }}
      </div>
      <template v-else-if="leagues.list.value.length">
        <div class="mb-2 flex flex-col items-start gap-1 whitespace-nowrap">
          <ui-radio
            v-for="league of leagues.list.value"
            :key="league.id"
            v-model="leagueId"
            :value="league.id"
            >{{ league.text }}</ui-radio
          >
        </div>
        <div class="flex gap-x-2 mb-4">
          <div class="text-gray-400 self-center">
            {{ t("settings.private_league") }}
          </div>
          <input
            v-model="customLeagueId"
            placeholder="My League (PL12345)"
            class="el-input mb-1 flex-1"
          />
        </div>
      </template>
    </div>
    <ui-error-box v-else class="mb-4">
      <template #name>{{ t("app.leagues_failed") }}</template>
      <p>{{ t("app.leagues_failed_help_alt") }}</p>
      <template #actions>
        <button class="btn" @click="leagues.load">{{ t("Retry") }}</button>
      </template>
    </ui-error-box>
    <div class="mb-2">
      <div class="mb-1 flex-1">{{ t("settings.account_name") }}</div>
      <div class="mb-4">
        <input v-model="accountName" class="el-input block w-full mb-1" />
      </div>
    </div>
    <div class="mb-2">
      <div class="mb-1 flex-1">{{ t(":show_seller") }}</div>
      <div class="mb-1 flex">
        <ui-radio v-model="showSeller" :value="false" class="mr-4">{{
          t("No")
        }}</ui-radio>
        <ui-radio v-model="showSeller" value="account" class="mr-4">{{
          t("settings.account_name")
        }}</ui-radio>
        <ui-radio v-model="showSeller" value="ign">{{
          t("settings.last_char_name")
        }}</ui-radio>
      </div>
      <div class="mb-4 el-hint">{{ t(":highlight_hint") }}</div>
    </div>
    <div class="mb-2">
      <div class="flex-1 mb-1">{{ t(":fill_rolls") }}</div>
      <div class="mb-4 flex items-center">
        <div class="flex mr-6 items-center">
          <span class="mr-1">+-</span>
          <input
            v-model.number="searchStatRange"
            class="el-input block w-16 text-center"
          />
          <span class="ml-1">%</span>
        </div>
        <ui-radio v-model="searchStatRange" :value="0">{{
          t(":fill_roll_exact")
        }}</ui-radio>
      </div>
      <div v-if="rememberedCount" class="-mt-2 mb-4">
        <button class="btn" @click="forgetRemembered">
          {{ t(":forget_stat_values", [rememberedCount]) }}
        </button>
      </div>
    </div>
    <div class="mb-4">
      <div class="el-hint mb-1">{{ t(":select_rules_hint") }}</div>
      <button v-if="selectRuleCount" class="btn" @click="forgetSelectRules">
        {{ t(":forget_select_rules", [selectRuleCount]) }}
      </button>
    </div>
    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":core_currency") }}</div>
      <div class="mb-1 flex">
        <ui-radio
          v-for="currency of availableCoreCurrencies"
          v-model="coreCurrency"
          :value="currency.id"
          class="mr-4"
          use-bg-selection
        >
          <div class="flex flex-row items-center">
            <ui-item-img
              :icon="currency.icon"
              overflow-hidden
              class="h-8 w-8"
            />
            <div>{{ t(currency.text) }}</div>
          </div>
        </ui-radio>
      </div>
    </div>

    <ui-checkbox class="mb-4" v-model="activateStockFilter">{{
      t(":select_stock")
    }}</ui-checkbox>
    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":show_volume") }}</div>
      <div class="mb-1 flex">
        <ui-radio v-model="currencyVolume" value="none" class="mr-4">{{
          t("None")
        }}</ui-radio>
        <ui-radio v-model="currencyVolume" value="value" class="mr-4">{{
          t("Currency / Hour")
        }}</ui-radio>
        <ui-radio v-model="currencyVolume" value="item" class="mr-4">{{
          t("Items / Hour")
        }}</ui-radio>
        <ui-radio v-model="currencyVolume" value="both">{{
          t("Both")
        }}</ui-radio>
      </div>
    </div>
    <ui-checkbox class="mb-4" v-model="requestPricePrediction"
      >{{ t(":show_prediction") }}
      <span class="el-chip">www.poeprices.info</span></ui-checkbox
    >
    <ui-checkbox class="mb-4" v-model="showCursor">{{
      t(":cursor_pos")
    }}</ui-checkbox>

    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":use_tooltip_hover") }}</div>
      <div class="mb-1 flex">
        <ui-radio v-model="tooltipHover" value="off" class="mr-4">{{
          t(":use_tooltip_off")
        }}</ui-radio>
        <ui-radio v-model="tooltipHover" value="keybind" class="mr-4">{{
          t(":use_tooltip_keybind")
        }}</ui-radio>
        <ui-radio v-model="tooltipHover" value="always">{{
          t(":use_tooltip_always")
        }}</ui-radio>
      </div>
    </div>
    <ui-checkbox class="mb-4" v-model="showItemCheck">{{
      t(":show_item_check_links")
    }}</ui-checkbox>
    <ui-checkbox class="mb-4" v-model="defaultAllSelected">{{
      t(":default_all_selected")
    }}</ui-checkbox>
    <ui-checkbox class="mb-4" v-model="defaultBaseItemOnMagic">{{
      t(":default_base_item_on_magic")
    }}</ui-checkbox>
    <ui-checkbox class="mb-4" v-model="alwaysShowTier">{{
      t(":always_show_tier")
    }}</ui-checkbox>

    <div class="el-card mb-4">
      <div class="el-card-header">{{ t(":default_settings") }}</div>
      <online-filter-core
        class="p-2 text-gray-300"
        api="trade"
        context="settings"
        :filters="onlineFilter"
      />
    </div>

    <div
      class="mb-4"
      :class="{
        'p-2 rounded-el-control border border-warning/40 bg-warning/10':
          builtinBrowser,
      }"
    >
      <ui-checkbox v-model="builtinBrowser">{{
        t(":enable_browser")
      }}</ui-checkbox>
      <div v-if="builtinBrowser" class="mt-1 text-warning">
        {{ t(":builtin_browser_warning") }}
      </div>
    </div>
    <div class="el-card mb-3">
      <div class="el-card-header mb-2">
        <i class="fas fa-exclamation-triangle text-warning mr-1"></i>
        {{ t(":warn_expensive") }}
      </div>
      <ui-checkbox
        class="mx-2 mb-4"
        :values="['app', 'api']"
        v-model="collapseListings"
        >{{ t(":accurate_collapsed") }}</ui-checkbox
      >
      <div class="mx-2 mb-2">
        <div class="mb-1 flex-1">{{ t(":auto_search") }}</div>
        <div class="mb-4 flex">
          <ui-toggle
            v-if="hotkeyQuick"
            v-model="smartInitialSearch"
            class="mr-6"
          >
            <span class="el-kbd">{{ hotkeyQuick }}</span>
          </ui-toggle>
          <ui-toggle v-if="hotkeyLocked" v-model="lockedInitialSearch">
            <span class="el-kbd">{{ hotkeyLocked }}</span>
          </ui-toggle>
        </div>
      </div>
      <div class="mx-2 mb-2">
        <div class="mb-1 flex-1">{{ t(":extra_delay") }}</div>
        <div class="flex">
          <div class="flex mr-6 items-center">
            <input
              v-model.number="apiLatencySeconds"
              class="el-input block w-16 text-center"
            />
            <span class="ml-2">{{ t("seconds") }}</span>
          </div>
        </div>
      </div>
    </div>

    <ui-collapsable :title="t(':warn_advanced')" :start-open="false">
      <div class="mb-2 mx-2">
        <div class="flex-1 mb-1">{{ t(":initial_delay") }}</div>
        <div class="flex">
          <div class="flex mr-6 items-center">
            <input
              v-model.number="initialDelay"
              class="el-input block w-16 text-center"
            />
            <span class="ml-2">{{ t("milliseconds") }}</span>
          </div>
        </div>
      </div>

      <!-- keep this at bottom -->
      <div class="mx-2 mb-2">
        <div class="el-label mb-1 pb-1 border-b border-el-border">
          {{ t(":saved_augments") }}
        </div>

        <div
          v-for="group in savedAugments"
          class="grid grid-cols-10 items-center rounded-el-control odd:bg-el-sunken"
          :key="group[0]"
        >
          <template v-if="group[1].length">
            <i
              class="far fa-times-circle mr-1 cursor-pointer text-right text-gray-500 hover:text-negative"
              @click="removeAugmentByName(group[0])"
            />
            <div class="col-span-3 w-32">{{ group[0] }}</div>
            <ui-item-img
              v-for="aug in group[1]"
              :icon="aug ? aug.icon : '/images/augments/empty-socket.png'"
              :title="aug ? aug.augment : 'empty'"
              class="h-8 w-8"
            />
          </template>
        </div>
      </div>
    </ui-collapsable>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiRadio from "@/web/ui/UiRadio.vue";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import UiToggle from "@/web/ui/UiToggle.vue";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { configModelValue, configProp, findWidget } from "../settings/utils.js";
import type { PriceCheckWidget } from "@/web/overlay/interfaces";
import { useLeagues } from "../background/Leagues";
import { getAugmentNameByRef } from "./filters/fill-augments.js";
import { usePoeninja } from "../background/Prices.js";
import UiItemImg from "../ui/UiItemImg.vue";
import OnlineFilterCore from "./trade/OnlineFilterCore.vue";
import { ItemFilters } from "./filters/interfaces.js";
import UiCollapsable from "../ui/UiCollapsable.vue";
import { AUGMENT_DATA_BY_AUGMENT } from "@/assets/data/index.js";

export default defineComponent({
  name: "price_check.name",
  components: {
    UiRadio,
    UiCheckbox,
    UiToggle,
    UiErrorBox,
    UiItemImg,
    OnlineFilterCore,
    UiCollapsable,
  },
  props: configProp(),
  setup(props) {
    const configWidget = computed(() =>
      findWidget<PriceCheckWidget>("price-check", props.config)!,
    );

    const leagues = useLeagues();
    const { availableCoreCurrencies } = usePoeninja();
    const { t } = useI18nNs("price_check");

    return {
      t,
      leagueId: configModelValue(() => props.config, "leagueId"),
      customLeagueId: computed<string>({
        get: () =>
          !leagues.list.value.some(
            (league) => league.id === props.config.leagueId,
          )
            ? (props.config.leagueId ?? "")
            : "",
        set: (value) => {
          props.config.leagueId = value;
        },
      }),
      accountName: configModelValue(() => props.config, "accountName"),
      showSeller: configModelValue(() => configWidget.value, "showSeller"),
      activateStockFilter: configModelValue(
        () => configWidget.value,
        "activateStockFilter",
      ),
      showCursor: configModelValue(() => configWidget.value, "showCursor"),
      builtinBrowser: configModelValue(
        () => configWidget.value,
        "builtinBrowser",
      ),
      requestPricePrediction: configModelValue(
        () => configWidget.value,
        "requestPricePrediction",
      ),
      collapseListings: configModelValue(
        () => configWidget.value,
        "collapseListings",
      ),
      hotkeyQuick: computed(() =>
        configWidget.value.hotkey
          ? `${configWidget.value.hotkeyHold} + ${configWidget.value.hotkey}`
          : null,
      ),
      hotkeyLocked: computed(() => configWidget.value.hotkeyLocked),
      smartInitialSearch: configModelValue(
        () => configWidget.value,
        "smartInitialSearch",
      ),
      lockedInitialSearch: configModelValue(
        () => configWidget.value,
        "lockedInitialSearch",
      ),
      coreCurrency: configModelValue(() => configWidget.value, "coreCurrency"),
      currencyVolume: configModelValue(
        () => configWidget.value,
        "currencyVolume",
      ),
      searchStatRange: computed<number>({
        get() {
          return configWidget.value.searchStatRange;
        },
        set(value) {
          if (typeof value !== "number") return;

          if (value >= 0 && value <= 50) {
            configWidget.value.searchStatRange = value;
          }
        },
      }),
      apiLatencySeconds: computed<number>({
        get() {
          return configWidget.value.apiLatencySeconds;
        },
        set(value) {
          if (typeof value !== "number") return;

          configWidget.value.apiLatencySeconds = Math.min(
            Math.max(value, 0.5),
            10,
          );
        },
      }),
      defaultAllSelected: configModelValue(
        () => configWidget.value,
        "defaultAllSelected",
      ),
      defaultBaseItemOnMagic: configModelValue(
        () => configWidget.value,
        "defaultBaseItemOnMagic",
      ),
      leagues,
      availableCoreCurrencies,
      tooltipHover: configModelValue(
        () => configWidget.value,
        "itemHoverTooltip",
      ),
      alwaysShowTier: configModelValue(
        () => configWidget.value,
        "alwaysShowTier",
      ),
      initialDelay: computed<number>({
        get() {
          return configWidget.value.initialDelay;
        },
        set(value) {
          if (typeof value !== "number") return;

          configWidget.value.initialDelay = Math.min(Math.max(value, 5), 400);
        },
      }),
      getAugmentNameByRef,
      onlineFilter: {
        get league() {
          return props.config.leagueId!;
        },
        get offline() {
          return false;
        },
        get listed() {
          return configWidget.value.defaultListed ?? null;
        },
        set listed(value) {
          configWidget.value.defaultListed = value;
        },
        get onlineInLeague() {
          return false;
        },
        get currency() {
          return configWidget.value.defaultCurrency;
        },
        set currency(value) {
          configWidget.value.defaultCurrency = value;
        },
        get listingType() {
          return configWidget.value.listingType;
        },
        set listingType(value) {
          configWidget.value.listingType = value;
        },
        collapseListings: "api",
      } satisfies ItemFilters["trade"],
      savedAugments: computed(() =>
        Object.entries(configWidget.value.savedAugments).map(
          ([keys, arr]) =>
            [
              keys,
              arr.map((aug) =>
                aug ? AUGMENT_DATA_BY_AUGMENT[aug]?.at(0) : null,
              ),
            ] as const,
        ),
      ),
      // the quick values picked in the price check, one per stat
      rememberedCount: computed(
        () => Object.keys(configWidget.value.statRollChoices ?? {}).length,
      ),
      forgetRemembered() {
        configWidget.value.statRollChoices = {};
      },
      // Exile Lens: the stats the player always or never selects
      selectRuleCount: computed(
        () => Object.keys(configWidget.value.statSelectRules ?? {}).length,
      ),
      forgetSelectRules() {
        configWidget.value.statSelectRules = {};
      },
      removeAugmentByName(name: string) {
        configWidget.value.savedAugments[name] = [];
      },
      showItemCheck: configModelValue(
        () => configWidget.value,
        "showItemCheck",
      ),
    };
  },
});
</script>
