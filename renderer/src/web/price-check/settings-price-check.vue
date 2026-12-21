<template>
  <div class="el-settings-page">
    <ui-error-box v-if="leagues.error.value" class="mb-4">
      <template #name>{{ t("app.leagues_failed") }}</template>
      <p>{{ t("app.leagues_failed_help_alt") }}</p>
      <template #actions>
        <button class="btn" @click="leagues.load">{{ t("Retry") }}</button>
      </template>
    </ui-error-box>
    <SettingGroup>
      <template v-if="!leagues.error.value">
        <SettingRow :label="t('league')">
          <button
            type="button"
            class="el-icon-btn"
            :title="t('Refresh')"
            :aria-label="t('Refresh')"
            :disabled="leagues.isLoading.value"
            @click="leagues.load"
          >
            <i class="fas fa-rotate-right text-xs" aria-hidden="true"></i>
          </button>
          <span
            v-if="leagues.isLoading.value"
            class="el-spinner"
            role="status"
            :aria-label="t('app.leagues_loading')"
          />
          <SettingChoice
            v-else-if="leagues.list.value.length"
            v-model="leagueId"
            list
            class="w-56"
            :options="leagues.list.value.map(({ id, text }) => [id, text])"
          />
        </SettingRow>
        <SettingRow
          v-if="!leagues.isLoading.value && leagues.list.value.length"
          :label="t('settings.private_league')"
        >
          <input
            v-model="customLeagueId"
            placeholder="My League (PL12345)"
            class="el-input w-56"
          />
        </SettingRow>
      </template>
      <SettingRow
        :label="t('settings.account_name')"
        :hint="t(':highlight_hint')"
      >
        <input v-model="accountName" class="el-input w-56" />
      </SettingRow>
      <SettingRow :label="t(':show_seller')">
        <SettingChoice
          v-model="showSeller"
          :options="[
            [false, t('No')],
            ['account', t('settings.account_name')],
            ['ign', t('settings.last_char_name')],
          ]"
        />
      </SettingRow>
    </SettingGroup>

    <SettingGroup :title="t(':search')">
      <SettingRow :label="t(':fill_rolls')" :hint="t(':fill_rolls_hint')">
        <span class="text-gray-400">±</span>
        <input
          v-model.number="searchStatRange"
          class="el-input w-16 text-center"
        />
        <span class="text-gray-400">%</span>
      </SettingRow>
      <SettingRow
        v-if="hotkeyQuick || hotkeyLocked"
        :label="t(':auto_search')"
        :hint="t(':auto_search_hint')"
      >
        <ui-toggle v-if="hotkeyQuick" v-model="smartInitialSearch" class="mr-2">
          <span class="el-kbd">{{ hotkeyQuick }}</span>
        </ui-toggle>
        <ui-toggle v-if="hotkeyLocked" v-model="lockedInitialSearch">
          <span class="el-kbd">{{ hotkeyLocked }}</span>
        </ui-toggle>
      </SettingRow>
      <SettingSwitch
        v-model="defaultAllSelected"
        :label="t(':default_all_selected')"
      />
      <SettingSwitch
        :model-value="defaultBaseItemOnMagic === true"
        :label="t(':default_base_item_on_magic')"
        @update:model-value="defaultBaseItemOnMagic = $event"
      />
      <SettingSwitch
        v-model="activateStockFilter"
        :label="t(':select_stock')"
      />
      <SettingRow
        v-if="availableCoreCurrencies.length"
        :label="t(':core_currency')"
      >
        <SettingChoice
          v-model="coreCurrency"
          :options="
            availableCoreCurrencies.map(({ id, text }) => [id, t(text)])
          "
        />
      </SettingRow>
    </SettingGroup>

    <SettingGroup :title="t(':default_settings')">
      <online-filter-core
        api="trade"
        context="settings"
        :filters="onlineFilter"
      />
    </SettingGroup>

    <SettingGroup :title="t(':display')">
      <SettingRow :label="t(':show_volume')">
        <SettingChoice
          v-model="currencyVolume"
          :options="[
            ['none', t('None')],
            ['value', t(':volume_currency')],
            ['item', t(':volume_items')],
            ['both', t('Both')],
          ]"
        />
      </SettingRow>
      <SettingRow :label="t(':use_tooltip_hover')">
        <SettingChoice
          v-model="tooltipHover"
          :options="[
            ['off', t(':use_tooltip_off')],
            ['keybind', t(':use_tooltip_keybind')],
            ['always', t(':use_tooltip_always')],
          ]"
        />
      </SettingRow>
      <SettingSwitch
        v-model="alwaysShowTier"
        :label="t(':always_show_tier')"
        :hint="t(':always_show_tier_hint')"
      />
      <SettingSwitch
        v-model="showItemCheck"
        :label="t(':show_item_check_links')"
      />
      <SettingSwitch v-model="showCursor" :label="t(':cursor_pos')" />
    </SettingGroup>

    <SettingGroup advanced :title="t('settings.advanced')">
      <SettingSwitch
        :model-value="collapseListings === 'app'"
        :label="t(':accurate_collapsed')"
        :hint="t(':warn_expensive')"
        @update:model-value="collapseListings = $event ? 'app' : 'api'"
      />
      <SettingRow :label="t(':extra_delay')" :hint="t(':extra_delay_hint')">
        <input
          v-model.number="apiLatencySeconds"
          class="el-input w-16 text-center"
        />
        <span class="text-gray-400">{{ t("seconds") }}</span>
      </SettingRow>
      <SettingRow :label="t(':initial_delay')" :hint="t(':initial_delay_hint')">
        <input
          v-model.number="initialDelay"
          class="el-input w-16 text-center"
        />
        <span class="text-gray-400">{{ t("milliseconds") }}</span>
      </SettingRow>
      <SettingSwitch v-model="builtinBrowser" :label="t(':enable_browser')" />
      <div
        v-if="builtinBrowser"
        class="px-3 py-2 text-xs text-warning"
        role="alert"
      >
        {{ t(":builtin_browser_warning") }}
      </div>
      <SettingRow :label="t(':select_rules')" :hint="t(':select_rules_hint')">
        <button
          v-if="selectRuleCount"
          class="btn btn-sm"
          @click="forgetSelectRules"
        >
          {{ t(":forget_select_rules", [selectRuleCount]) }}
        </button>
        <span v-else class="text-gray-500">{{ t("None") }}</span>
      </SettingRow>
      <SettingRow v-if="rememberedCount" :label="t(':stat_values')">
        <button class="btn btn-sm" @click="forgetRemembered">
          {{ t(":forget_stat_values", [rememberedCount]) }}
        </button>
      </SettingRow>
      <SettingRow
        v-if="savedAugments.some(([, augments]) => augments.length)"
        wide
        :label="t(':saved_augments')"
      >
        <div class="flex w-full flex-col">
          <div
            v-for="group in savedAugments"
            class="grid grid-cols-10 items-center rounded-el-control odd:bg-el-sunken"
            :key="group[0]"
          >
            <template v-if="group[1].length">
              <button
                type="button"
                class="text-gray-500 hover:text-negative"
                :title="t('Remove')"
                :aria-label="t('Remove')"
                @click="removeAugmentByName(group[0])"
              >
                <i class="far fa-times-circle" aria-hidden="true" />
              </button>
              <div class="col-span-3 truncate">{{ group[0] }}</div>
              <ui-item-img
                v-for="aug in group[1]"
                :icon="aug ? aug.icon : '/images/augments/empty-socket.png'"
                :title="aug ? aug.augment : 'empty'"
                class="h-8 w-8"
              />
            </template>
          </div>
        </div>
      </SettingRow>
    </SettingGroup>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18nNs } from "@/web/i18n";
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
import SettingGroup from "../settings/SettingGroup.vue";
import SettingRow from "../settings/SettingRow.vue";
import SettingSwitch from "../settings/SettingSwitch.vue";
import SettingChoice from "../settings/SettingChoice.vue";
import { AUGMENT_DATA_BY_AUGMENT } from "@/assets/data/index.js";

export default defineComponent({
  name: "price_check.name",
  components: {
    UiToggle,
    UiErrorBox,
    UiItemImg,
    OnlineFilterCore,
    SettingGroup,
    SettingRow,
    SettingSwitch,
    SettingChoice,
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
        configWidget.value.savedAugments = Object.fromEntries(
          Object.entries(configWidget.value.savedAugments).filter(
            ([key]) => key !== name,
          ),
        );
      },
      showItemCheck: configModelValue(
        () => configWidget.value,
        "showItemCheck",
      ),
    };
  },
});
</script>
