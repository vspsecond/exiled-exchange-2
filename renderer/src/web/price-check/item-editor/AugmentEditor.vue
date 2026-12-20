<template>
  <div v-if="item?.augmentSockets" class="p-2">
    <div class="flex flex-row justify-between">
      <div class="grid grid-cols-6 gap-2">
        <!-- List of current augments -->
        <template
          v-for="(augment, index) of item.augmentSockets.augments"
          :key="`${index}+${augment?.refName}`"
        >
          <div
            class="rounded-full border-2 border-transparent bg-opacity-50"
            :class="{
              'hover:bg-white/10 hover:border-accent/60 cursor-pointer':
                selectedAugment !== undefined &&
                (augment === null || !augment.socketBound),
              'border-negative/40 cursor-not-allowed': augment?.socketBound,
            }"
          >
            <img
              :src="
                augment ? augment.icon : '/images/augments/empty-socket.png'
              "
              :title="augment?.name"
              class="h-8 w-8"
              :onclick="() => replaceAugment(index)"
            />
          </div>
        </template>
      </div>
      <div class="flex items-center gap-x-1">
        <!-- price of augments -->
        <i class="fas fa-arrow-right px-1 text-sm text-gray-600" />
        <item-sum-price
          :items="
            item.augmentSockets.augments.map((augment) =>
              augment ? augment.baseItem : null,
            )
          "
        />
      </div>
    </div>
    <hr class="el-divider my-2" />
    <div>
      <!-- augment adding section -->
      <img
        src="/images/augments/empty-socket.png"
        :title="t('filters.empty_rune_socket')"
        class="hover:border-accent/60 mb-1 h-8 w-8 cursor-pointer rounded-full border-2"
        :class="
          selectedAugment === null
            ? 'border-accent/60 bg-white/10'
            : 'border-transparent'
        "
        @click="selectedAugment = null"
      />
      <ui-tabs
        v-if="displayGroups"
        v-model="mainTab"
        :tabs="['Rune', 'Soul Core', 'Idol', 'Legacy', 'Other']"
      >
        <template #default="{ selected }">
          <ui-tabs
            v-if="selected === 'Rune'"
            v-model="runeTab"
            :tabs="['Lesser', 'Normal', 'Greater', 'Perfect', 'Other']"
          >
            <template #default="{ selected }">
              <augments-list
                v-if="selected === 'Lesser'"
                :augments="displayGroups.Rune.Lesser"
                v-model:selectedAugment="selectedAugment"
              />
              <augments-list
                v-else-if="selected === 'Normal'"
                :augments="displayGroups.Rune.Normal"
                v-model:selectedAugment="selectedAugment"
              />
              <augments-list
                v-else-if="selected === 'Greater'"
                :augments="displayGroups.Rune.Greater"
                v-model:selectedAugment="selectedAugment"
              />
              <augments-list
                v-else-if="selected === 'Perfect'"
                :augments="displayGroups.Rune.Perfect"
                v-model:selectedAugment="selectedAugment"
              />
              <augments-list
                v-else-if="selected === 'Other'"
                :augments="displayGroups.Rune.Other"
                v-model:selectedAugment="selectedAugment"
              />
            </template>
          </ui-tabs>
          <ui-tabs
            v-else-if="selected === 'Soul Core'"
            v-model="soulCoreTab"
            :tabs="['Normal', 'Special']"
          >
            <template #default="{ selected }">
              <augments-list
                v-if="selected === 'Normal'"
                :augments="displayGroups.SoulCore.Normal"
                v-model:selectedAugment="selectedAugment"
              />
              <augments-list
                v-else-if="selected === 'Special'"
                :augments="displayGroups.SoulCore.Special"
                v-model:selectedAugment="selectedAugment"
              />
            </template>
          </ui-tabs>
          <augments-list
            v-else-if="selected === 'Idol'"
            :augments="displayGroups.Idol"
            v-model:selectedAugment="selectedAugment"
          />
          <augments-list
            v-else-if="selected === 'Legacy'"
            :augments="displayGroups.Legacy"
            v-model:selectedAugment="selectedAugment"
          />
          <augments-list
            v-else-if="selected === 'Other'"
            :augments="displayGroups.Other"
            v-model:selectedAugment="selectedAugment"
          />
        </template>
      </ui-tabs>
    </div>
    <hr class="el-divider my-2" />
    <div class="flex flex-row justify-between">
      <div class="flex flex-row gap-2 items-center">
        <div class="text-gray-400">{{ t(":save_type") }}</div>
        <select v-model="saveType" class="el-input w-28">
          <option value="class">
            {{ categoryName }}
          </option>
          <option
            v-if="item.category === 'Wand' || item.category === 'Staff'"
            value="casterWeapon"
          >
            {{ t(":caster_weapon") }}
          </option>
          <option v-if="isMartialWeapon" value="martialWeapon">
            {{ t(":martial_weapon") }}
          </option>
          <option v-if="isArmour" value="armour">{{ t(":armour") }}</option>
          <option value="all">{{ t(":all") }}</option>
        </select>
      </div>
      <div class="flex flex-row gap-1">
        <!-- Exile Lens: show what is saved for the chosen type -->
        <button
          @click="handleClear"
          :disabled="!savedNames"
          :title="savedNames"
          class="btn hover:text-negative hover:border-negative/40"
        >
          {{ t(":clear") }}
        </button>

        <button
          v-if="saveButtonState === 'save'"
          @click="handleSave"
          :title="t(':save_hint')"
          class="btn btn-primary"
        >
          <i v-if="justSaved" class="fas fa-check" />
          {{ t(":save") }}
        </button>
        <button
          v-else-if="saveButtonState === 'confirm'"
          class="btn btn-primary"
        >
          {{ t(":confirm") }}
        </button>
      </div>
    </div>
  </div>
  <div v-else class="border border-green-600 bg-purple-700 text-green-600">
    no augments available for item
  </div>
</template>

<script lang="ts">
import { AugmentGroup, GROUPED_AUGMENTS, ITEM_BY_REF } from "@/assets/data";
import { ItemCategory, ParsedItem } from "@/parser";
import {
  computed,
  defineComponent,
  PropType,
  ref,
  shallowRef,
  watch,
} from "vue";
import ItemSumPrice from "@/web/ui/ItemSumPrice.vue";
import UiTabs from "@/web/ui/UiTabs.vue";
import AugmentsList from "./AugmentsList.vue";
import { useAugment, getCategoryGroups, reapplySavedAugments } from "./augment";
import { AppConfig } from "@/web/Config";
import { EditorItem } from "@/parser/ParsedItem";
import { buildEditorItems } from "@/parser/augment-builder";
import { AugmentSaveType } from "./item-editor";
import { useI18nNs } from "@/web/i18n";
import { PriceCheckWidget } from "@/web/overlay/widgets";
import { ARMOUR, MARTIAL_WEAPON } from "@/parser/meta";
import { CATEGORY_TO_TRADE_ID } from "../trade/pathofexile-trade";

export default defineComponent({
  props: {
    item: {
      type: Object as PropType<ParsedItem>,
    },
  },
  components: {
    AugmentsList,
    ItemSumPrice,
    UiTabs,
  },
  setup(props) {
    const mainTab = shallowRef("Rune");
    const runeTab = shallowRef("Greater");
    const soulCoreTab = shallowRef("Normal");

    const saveType = shallowRef<AugmentSaveType>(AugmentSaveType.Class);
    const saveButtonState = shallowRef<"save" | "confirm">("save");

    const selectedAugment = shallowRef<EditorItem | null | undefined>();
    // TODO: see if this can be better
    function resetSelectedAugment() {
      selectedAugment.value = buildEditorItems(
        [ITEM_BY_REF("ITEM", "Greater Iron Rune")![0]],
        props.item?.category ?? ItemCategory.Unknown,
      )[0];
    }
    resetSelectedAugment();

    const augmentCache = new Map<ItemCategory, AugmentGroup<EditorItem>>();
    const displayGroups = ref<AugmentGroup<EditorItem> | null>(null);

    watch(
      () => AppConfig().language,
      (curr, prev) => {
        if (curr === prev) return;
        // clear cache
        augmentCache.clear();
        displayGroups.value = null;
      },
      { immediate: true },
    );

    watch(
      () => props.item?.category,
      (curr, prev) => {
        if (curr === prev && displayGroups.value) return;
        if (!curr) {
          displayGroups.value = null;
          return;
        }

        const augment = augmentCache.get(curr);
        if (augment) {
          displayGroups.value = augment;
          return;
        }

        // have category, cache miss => load data
        const augmentData = getCategoryGroups(GROUPED_AUGMENTS, curr);
        augmentCache.set(curr, augmentData);
        displayGroups.value = augmentData;
        resetSelectedAugment();
      },
      { immediate: true },
    );
    const savedConfig = computed(
      () => AppConfig<PriceCheckWidget>("price-check")!.savedAugments,
    );

    function getSaveType() {
      switch (saveType.value) {
        case AugmentSaveType.Class:
          return props.item?.category ?? "Unknown";
        case AugmentSaveType.CasterWeapon:
          return "casterWeapon";
        case AugmentSaveType.MartialWeapon:
          return "martialWeapon";
        case AugmentSaveType.Armour:
          return "armour";
        case AugmentSaveType.All:
          return "all";
        default:
          return props.item?.category ?? "Unknown";
      }
    }

    const savedNames = computed(() =>
      (savedConfig.value[getSaveType()] ?? [])
        .filter((refName): refName is string => refName != null)
        .map((refName) => ITEM_BY_REF("ITEM", refName)?.[0]?.name ?? refName)
        .join(", "),
    );
    const justSaved = shallowRef(false);
    let justSavedTimer: ReturnType<typeof setTimeout> | undefined;

    function handleSave() {
      const s = getSaveType();
      savedConfig.value[s] =
        props.item?.augmentSockets?.augments.map((a) => a?.refName ?? null) ??
        [];
      justSaved.value = true;
      clearTimeout(justSavedTimer);
      justSavedTimer = setTimeout(() => (justSaved.value = false), 1500);
    }
    function handleClear() {
      const s = getSaveType();
      savedConfig.value[s] = [];
      if (props.item) reapplySavedAugments(props.item);
    }

    const { t } = useI18nNs("item_editor");

    return {
      t,
      mainTab,
      runeTab,
      soulCoreTab,
      selectedAugment,
      displayGroups,
      saveType,
      saveButtonState,
      replaceAugment: (index: number) => {
        if (
          !props.item?.augmentSockets ||
          selectedAugment.value === undefined ||
          props.item.augmentSockets.augments[index]?.socketBound
        )
          return;

        // replace augment
        useAugment(props.item, selectedAugment.value, index);
      },
      selectAugment: (augment: EditorItem) => {
        selectedAugment.value = augment;
      },
      handleSave,
      handleClear,
      savedNames,
      justSaved,
      categoryName: computed(() => {
        const id = CATEGORY_TO_TRADE_ID.get(props.item!.category!);
        return id
          ? t(`item_category.${id.replace(".", "_")}`)
          : (props.item!.category ?? "Unknown");
      }),
      isMartialWeapon: computed(
        () =>
          props.item &&
          props.item.category &&
          MARTIAL_WEAPON.has(props.item.category),
      ),
      isArmour: computed(
        () =>
          props.item && props.item.category && ARMOUR.has(props.item.category),
      ),
    };
  },
});
</script>

<style lang="postcss" module>
.golden {
  color: var(--el-accent);
}
</style>
