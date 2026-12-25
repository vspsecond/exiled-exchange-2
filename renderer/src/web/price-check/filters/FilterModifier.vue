<template>
  <div :class="[$style['filter'], { [$style['selected']]: !isDisabled }]">
    <div v-if="showSourceInfo" :class="$style['mods']">
      <div class="pl-5 py-1" v-for="(source, idx) of filter.sources" :key="idx">
        <source-info :source="source" :filter="filter" />
      </div>
    </div>
    <div class="flex flex-col min-w-0 flex-1">
      <div class="pb-px flex items-baseline justify-between">
        <button
          class="flex items-baseline text-left min-w-0"
          @click="toggleFilter"
          @contextmenu.prevent="cycleSelectRule"
          :title="t(`filters.select_rule_${selectRule ?? 'none'}`)"
          type="button"
        >
          <i
            class="w-5 shrink-0"
            :class="{
              'far fa-square text-gray-600': isDisabled,
              'fas fa-check-square text-accent': !isDisabled,
            }"
          ></i>
          <div
            class="search-text font-poe flex-1 mr-1 relative flex min-w-0"
            style="line-height: 1rem"
          >
            <span class="truncate"
              ><item-modifier-text
                :text="showShortText ? shortText : text"
                :roll="roll?.value"
            /></span>
            <span class="search-text-full whitespace-pre-wrap"
              ><item-modifier-text :text="text" :roll="roll?.value"
            /></span>
          </div>
        </button>
        <div class="flex items-baseline gap-x-1">
          <div
            v-if="showAugmentNotice"
            :class="$style['qualityLabel']"
            class="self-center"
          >
            <img
              :src="
                showAugmentNotice === '%NOT_FOUND%'
                  ? '/images/404.png'
                  : showAugmentNotice
              "
              class="min-w-5 min-h-5 w-5 h-5"
            />
          </div>
          <div v-if="showQ20Notice" :class="$style['qualityLabel']">
            {{ t("item.prop_quality", [calcQuality]) }}
          </div>
          <div class="flex gap-x-px">
            <input
              :class="$style['rollInput']"
              :placeholder="t('min')"
              :min="roll?.bounds?.min"
              :max="roll?.bounds?.max"
              :step="changeStep"
              type="number"
              v-if="showInputs"
              ref="inputMinEl"
              v-model.number="inputMin"
              @focus="inputFocus($event, 'min')"
              @mousedown.right.prevent="clearInput($event, 'min')"
              @mousewheel.stop
            />
            <input
              :class="$style['rollInput']"
              :placeholder="t('max')"
              :min="roll?.bounds?.min"
              :max="roll?.bounds?.max"
              :step="changeStep"
              type="number"
              v-if="showInputs"
              ref="inputMaxEl"
              v-model.number="inputMax"
              @focus="inputFocus($event, 'max')"
              @mousedown.right.prevent="clearInput($event, 'max')"
              @mousewheel.stop
            />
          </div>
        </div>
      </div>
      <div class="flex">
        <div class="w-5 flex items-start">
          <ui-popover
            v-if="isHidden"
            tag-name="div"
            class="flex"
            placement="right-start"
            boundary="#price-window"
          >
            <template #target>
              <span class="text-xs leading-none text-gray-600 cursor-pointer">
                <i
                  class="fas fa-eye-slash"
                  :class="{ 'faa-ring': !isDisabled }"
                ></i>
              </span>
            </template>
            <template #content>
              <div style="max-width: 18.5rem">{{ hiddenReason }}</div>
            </template>
          </ui-popover>
          <i
            v-else-if="selectRule"
            class="fas text-[0.625rem] leading-none"
            :class="
              selectRule === 'on'
                ? 'fa-thumbtack text-accent'
                : 'fa-ban text-gray-500'
            "
            :title="t(`filters.select_rule_${selectRule}`)"
          ></i>
          <span
            v-else-if="affix"
            class="text-xs leading-none text-gray-500"
            :title="affixTitle"
            >{{ t(`filters.affix_${affix}`) }}</span
          >
        </div>

        <div class="flex-1 flex flex-col gap-1">
          <div class="flex-1 flex items-start gap-x-2">
            <span v-if="showTag" :class="[$style['tag'], $style[`tag-${tag}`]]"
              >{{ t(`filters.tag_${tag.replace("-", "_")}`)
              }}{{
                filter.sources.length > 1 ? ` x ${filter.sources.length}` : null
              }}</span
            >
            <filter-modifier-tiers :filter="filter" :item="item" />
            <filter-modifier-item-has-empty
              :filter="filter"
              v-if="tradeId === 'item.has_empty_modifier'"
            />
          </div>
          <filter-modifier-item-is-elemental
            :filter="filter"
            v-if="tradeId === 'item.elemental_dps'"
          />
        </div>

        <stat-roll-slider
          v-if="roll && roll.bounds"
          class="mr-4"
          style="width: 12.5rem"
          v-model="sliderValue"
          :roll="roll.value"
          :dp="roll.dp"
          :bounds="roll.bounds"
        />
        <div
          class="flex items-start gap-x-1"
          :class="{ 'justify-end': roll?.quick?.side === 'max' }"
          style="width: calc(2 * 3rem + 1px)"
        >
          <button
            v-for="choice of quickValues"
            :key="choice.kind"
            type="button"
            class="-my-px rounded border px-0.5 font-sans text-xs leading-none hover:text-gray-300"
            :class="[
              $style['quick'],
              choice.lit
                ? [$style['quick-lit'], 'border-gray-500 text-gray-300']
                : 'border-transparent text-gray-500',
            ]"
            :title="
              t(
                choice.lit
                  ? 'filters.quick_lit'
                  : `filters.quick_${choice.kind}`,
              )
            "
            :aria-pressed="choice.lit ? 'true' : undefined"
            @click="pickQuick(choice)"
          >
            {{ choice.value }}
          </button>
        </div>
      </div>
    </div>
    <div class="flex flex-col">
      <modifier-anointment :filter="filter" v-if="filter.oils" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, ref, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import UiPopover from "@/web/ui/Popover.vue";
import StatRollSlider from "../../ui/StatRollSlider.vue";
import ItemModifierText from "../../ui/ItemModifierText.vue";
import ModifierAnointment from "./FilterModifierAnointment.vue";
import FilterModifierItemHasEmpty from "./FilterModifierItemHasEmpty.vue";
import FilterModifierTiers from "./FilterModifierTiers.vue";
import { AppConfig } from "@/web/Config";
import {
  ItemCategory,
  isSearchedAt20Quality,
  ItemRarity,
  ParsedItem,
} from "@/parser";
import { FilterTag, StatFilter, INTERNAL_TRADE_IDS } from "./interfaces";
import SourceInfo from "./SourceInfo.vue";
import FilterModifierItemIsElemental from "./FilterModifierItemIsElemental.vue";
import { CLIENT_STRINGS as _$ } from "@/assets/data";
import { affixOf } from "./tier-detail";
import { PriceCheckWidget } from "@/web/overlay/widgets";
import { pickChoice, quickChoices, type QuickChoice } from "./quick-rolls";
import { cycleRule, ruleOf } from "./select-rules";

export default defineComponent({
  components: {
    ItemModifierText,
    ModifierAnointment,
    FilterModifierItemHasEmpty,
    FilterModifierTiers,
    SourceInfo,
    StatRollSlider,
    UiPopover,
    FilterModifierItemIsElemental,
  },
  emits: ["submit"],
  props: {
    filter: {
      type: Object as PropType<StatFilter>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
    showSources: {
      type: Boolean,
      required: true,
    },
  },
  setup(props, ctx) {
    const showTag = computed(
      () =>
        props.filter.tag !== FilterTag.Property &&
        props.filter.tradeId[0] !== "item.has_empty_modifier" &&
        props.item.info.refName !== "Chronicle of Atzoatl" &&
        props.item.info.refName !== "Mirrored Tablet" &&
        props.item.info.refName !== "Filled Coffin" &&
        !(
          props.item.rarity === ItemRarity.Unique &&
          (props.filter.tag === FilterTag.Explicit ||
            props.filter.tag === FilterTag.Pseudo)
        ),
    );

    const showAugmentNotice = computed(() => {
      if (props.filter.editorAdded) {
        return props.filter.editorAdded.icon;
      }
      return false;
    });

    const showQ20Notice = computed(() => {
      return (
        [
          "item.armour",
          "item.evasion_rating",
          "item.energy_shield",
          "item.total_dps",
          "item.physical_dps",
        ].includes(props.filter.tradeId[0]) && isSearchedAt20Quality(props.item)
      );
    });

    const calcQuality = computed(() => Math.max(20, props.item.quality || 0));

    const inputMinEl = ref<HTMLInputElement | null>(null);
    const inputMaxEl = ref<HTMLInputElement | null>(null);

    const sliderValue = computed<Array<number | "" | undefined>>({
      get() {
        const roll = props.filter.roll!;
        return [roll.min, roll.max];
      },
      set(value) {
        if (typeof value[0] === "number") {
          props.filter.roll!.min = value[0];
          nextTick(() => {
            inputMinEl.value!.focus();
          });
        } else if (typeof value[1] === "number") {
          props.filter.roll!.max = value[1];
          nextTick(() => {
            inputMaxEl.value!.focus();
          });
        }
        props.filter.disabled = false;
      },
    });

    function inputFocus(e: FocusEvent, type: "min" | "max") {
      const target = e.target as HTMLInputElement;
      if (target.value === "") {
        if (type === "max") {
          props.filter.roll!.max = props.filter.roll!.default.max;
        } else if (type === "min") {
          props.filter.roll!.min = props.filter.roll!.default.min;
        }
        nextTick(() => {
          target.select();
        });
      } else {
        target.select();
      }
      props.filter.disabled = false;
    }

    function clearInput(e: MouseEvent, which: "min" | "max") {
      const target = e.target as HTMLInputElement;

      if (which === "min") {
        inputMin.value = "";
      } else {
        inputMax.value = "";
      }

      target.focus();
    }

    function toggleFilter(e: MouseEvent) {
      if (e.detail === 0) {
        ctx.emit("submit");
      } else {
        props.filter.disabled = !props.filter.disabled;
      }
    }

    const text = computed(() => {
      if (
        !(INTERNAL_TRADE_IDS as readonly string[]).includes(
          props.filter.tradeId[0],
        )
      ) {
        return props.filter.text;
      } else {
        return t(props.filter.tradeId[0], ["#", "#"]);
      }
    });

    const inputMin = computed({
      // this can be undefined
      get(): number | "" {
        return props.filter.roll!.min!;
      },
      set(value: "" | number) {
        props.filter.roll!.min = value;
      },
    });
    const inputMax = computed({
      // this can be undefined
      get(): number | "" {
        return props.filter.roll!.max!;
      },
      set(value: "" | number) {
        props.filter.roll!.max = value;
      },
    });

    const { t } = useI18n();

    // the picks live in the saved config, so Settings can clear them
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const showInputs = computed(
      () => props.filter.roll != null && !props.filter.oils,
    );
    const quickValues = computed(() =>
      showInputs.value
        ? quickChoices(
            props.filter,
            props.item,
            widget.value.statRollChoices ?? {},
          )
        : [],
    );

    function pickQuick(choice: QuickChoice) {
      widget.value.statRollChoices = pickChoice(
        props.filter,
        choice,
        widget.value.statRollChoices ?? {},
      );
    }

    return {
      t,
      quickValues,
      pickQuick,
      selectRule: computed(() =>
        ruleOf(widget.value.statSelectRules, props.filter.statRef),
      ),
      cycleSelectRule() {
        widget.value.statSelectRules = cycleRule(
          props.filter,
          widget.value.statSelectRules,
        );
      },
      showTag,
      showAugmentNotice,
      showQ20Notice,
      calcQuality,
      inputMinEl,
      inputMaxEl,
      sliderValue,
      inputMin,
      inputMax,
      tag: computed(() => props.filter.tag),
      // TODO: change
      changeStep: computed(() => (props.filter.roll!.dp ? 0.01 : 1)),
      showInputs,
      fontSize: computed(() => AppConfig().fontSize),
      isDisabled: computed(() => props.filter.disabled),
      affix: computed(() => affixOf(props.filter)),
      affixTitle: computed(() =>
        affixOf(props.filter) === "prefix"
          ? _$.PREFIX_MODIFIER
          : _$.SUFFIX_MODIFIER,
      ),
      shortText: computed(() => {
        if (
          props.item.category === ItemCategory.Jewel &&
          props.item.info.refName.startsWith("Time-Lost")
        ) {
          const raw = text.value;
          const templates = [
            _$.TIMELESS_SMALL_PASSIVES,
            _$.TIMELESS_NOTABLE_PASSIVES,
          ];
          for (const template of templates) {
            const escaped = template.replace("{0}", "(.*)");
            const regex = new RegExp("^" + escaped + "$");
            const match = raw.match(regex);
            if (match) return match[1];
          }
        } else if (text.value.startsWith(_$.GRANTS_SKILL)) {
          return text.value.slice(_$.GRANTS_SKILL.length);
        }
        return text.value;
      }),
      text,
      roll: computed(() => props.filter.roll),
      isHidden: computed(() => props.filter.hidden != null),
      hiddenReason: computed(() => t(props.filter.hidden!)),
      showSourceInfo: computed(
        () =>
          props.showSources &&
          props.filter.sources.length &&
          (props.filter.option == null ||
            (props.filter.tradeId &&
              props.filter.tradeId.length > 0 &&
              props.filter.tradeId[0] === "item.elemental_dps")) &&
          (props.filter.tag === FilterTag.Pseudo ||
            props.filter.sources.length >= 2 ||
            props.filter.sources[0].modifier.info.name != null ||
            props.filter.sources[0].modifier.info.tier != null ||
            props.filter.sources[0].modifier.info.rank != null),
      ),
      inputFocus,
      clearInput,
      toggleFilter,
      showShortText: computed(
        () =>
          (props.item.category === ItemCategory.Jewel &&
            props.item.info.refName.startsWith("Time-Lost")) ||
          text.value.startsWith(_$.GRANTS_SKILL),
      ),
      tradeId: computed(() => {
        if (props.filter.tradeId.length > 0) {
          return props.filter.tradeId[0];
        }
      }),
    };
  },
});
</script>

<style lang="postcss" module>
.filter {
  padding: 6px 0;
  border-bottom: 1px solid var(--el-border);
  display: flex;
  position: relative;

  &::before {
    content: "";
    position: absolute;
    left: -12px;
    top: 6px;
    bottom: 6px;
    width: 2px;
    border-radius: 2px;
    background: transparent;
    transition: background-color var(--el-dur) var(--el-ease);
  }

  &.selected::before {
    background: var(--el-accent-line);
  }
}

.rollInput {
  width: 3rem;
  height: 1.5rem;
  padding: 0 4px;
  background: var(--el-bg-sunken);
  border: 1px solid var(--el-border);
  color: var(--el-text);
  text-align: center;
  font-variant-numeric: tabular-nums;
  transition:
    border-color var(--el-dur) var(--el-ease),
    box-shadow var(--el-dur) var(--el-ease);

  &:first-child {
    border-radius: var(--el-radius-control) 0 0 var(--el-radius-control);
  }
  &:last-child {
    border-radius: 0 var(--el-radius-control) var(--el-radius-control) 0;
  }

  &::placeholder {
    color: var(--el-text-3);
    font-size: 0.75rem;
    text-transform: lowercase;
  }

  &:hover {
    border-color: var(--el-border-strong);
  }

  &:focus {
    position: relative;
    border-color: var(--el-border-strong);
    box-shadow: var(--el-ring);
    cursor: none;
  }
}

.qualityLabel {
  color: var(--el-text-2);
  border: 1px solid var(--el-border);
  border-radius: var(--el-radius-chip);
  padding: 0 6px;
  font-size: 0.75rem;
  text-align: center;
}

/* the values show with the pointer or focus in the row, so nothing moves */
.quick {
  visibility: hidden;
}
.filter:hover .quick,
.filter:focus-within .quick,
.quick-lit {
  visibility: visible;
}

.mods {
  background: var(--el-bg-raised-solid);
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-menu);
  box-shadow: var(--el-shadow);
  margin-top: 4px;
  padding: 4px 8px;
  position: absolute;
  top: 100%;
  left: -4px;
  right: -4px;
  pointer-events: none;
  z-index: 10;
}

.filter:not(:hover) > .mods {
  display: none;
}

.tag {
  padding: 1px 5px;
  border-radius: var(--el-radius-chip);
  font-size: 0.6875rem;
  line-height: 1.2;
  letter-spacing: 0.02em;
}
.tag-variant {
  @apply bg-yellow-700 text-yellow-100;
}
.tag-eldritch {
  background: linear-gradient(
    to right,
    theme("colors.red.700"),
    theme("colors.blue.700")
  );
}
.tag-explicit-shaper,
.tag-explicit-elder,
.tag-explicit-crusader,
.tag-explicit-hunter,
.tag-explicit-redeemer,
.tag-explicit-warlord,
.tag-explicit-delve,
.tag-explicit-veiled,
.tag-explicit-incursion {
  display: flex;
  align-items: center;
  @apply -mx-1 pl-0.5 gap-x-0.5;
  color: var(--el-text-3);

  &::before {
    background-size: contain;
    @apply w-5 h-5 -my-5;
    content: "";
  }
}
.tag-explicit-shaper::before {
  background-image: url("/images/influence-Shaper.png");
}
.tag-explicit-elder::before {
  background-image: url("/images/influence-Elder.png");
}
.tag-explicit-crusader::before {
  background-image: url("/images/influence-Crusader.png");
}
.tag-explicit-hunter::before {
  background-image: url("/images/influence-Hunter.png");
}
.tag-explicit-redeemer::before {
  background-image: url("/images/influence-Redeemer.png");
}
.tag-explicit-warlord::before {
  background-image: url("/images/influence-Warlord.png");
}
.tag-explicit-delve::before {
  background-image: url("/images/delve.png");
}
.tag-explicit-veiled::before {
  background-image: url("/images/veiled.png");
}
.tag-explicit-incursion::before {
  background-image: url("/images/incursion.png");
}

.tag-corrupted {
  background: rgba(248, 113, 113, 0.16);
  color: var(--el-negative);
}
.tag-fractured {
  @apply bg-yellow-400 text-black;
}
.tag-crafted,
.tag-synthesised,
.tag-rune {
  background: rgba(99, 179, 237, 0.16);
  @apply text-blue-300;
}
.tag-skill,
.tag-implicit,
.tag-explicit {
  @apply -mx-1;
  color: var(--el-text-3);
}
.tag-scourge {
  @apply bg-orange-600 text-white;
}
.tag-enchant {
  background: rgba(183, 148, 244, 0.16);
  @apply text-purple-300;
}
.tag-pseudo {
  background: var(--el-bg-raised);
  border: 1px solid var(--el-border);
  color: var(--el-text-2);
}

.tag-added-rune {
  @apply text-blue-100 relative overflow-hidden;

  background: repeating-linear-gradient(
    45deg,
    #3182ce,
    #3182ce 8px,
    #1a4773 8px,
    #1a4773 16px
  );
}
.tag-sanctum {
  border: 1px solid var(--el-border-strong);
}
.tag-desecrated {
  @apply bg-green-900 text-green-100;
}
.tag-mutated {
  @apply bg-rose-900 text-yellow-100;
}

.tag-not {
  background: rgba(251, 146, 60, 0.16);
  @apply text-orange-300;
}
</style>

<style lang="postcss">
.search-text-full {
  position: absolute;
  left: 0px;
  right: 0px;
  top: 0px;
  padding-bottom: 1px;
  z-index: 10;

  .search-text:not(:hover) & {
    display: none;
  }

  .search-text:hover & {
    background: var(--el-bg-raised-solid);
    border-radius: 4px;
    box-shadow: 0 0 0 4px var(--el-bg-raised-solid);
  }
}

.truncate-start {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
}
.truncate-start:after {
  position: absolute;
  left: 0px;
  content: "...";
}
</style>
