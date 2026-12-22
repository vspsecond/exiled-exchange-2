<template>
  <div class="flex">
    <button @click="handleClick" :class="[$style.cycleBtn, btnStyle().bg]">
      <i class="w-4 shrink-0 text-center" :class="btnStyle().icon" />
      <ItemModifierText
        class="truncate"
        :text="stat.matcher"
        :roll="stat.roll"
      />
    </button>
    <button
      v-if="config.showNewStats"
      @click="toggleSeenStatus"
      :class="$style.seenBtn"
    >
      <i v-if="newStatIconVisible()" class="fas fa-eye-slash"></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, useCssModule } from "vue";
import { PreparedStat } from "./prepare-map-stats";
import { nextDecision, decisionCreate, type MapCheckConfig } from "./common.js";

import ItemModifierText from "../ui/ItemModifierText.vue";

const props = defineProps<{
  stat: PreparedStat;
  config: MapCheckConfig;
}>();

const $style = useCssModule();

const entry = computed(() =>
  props.config.selectedStats.find(
    ({ matcher }) => matcher === props.stat.matcher,
  ),
);

const decision = computed<string>({
  get() {
    if (!entry.value) return "-";
    return entry.value.decision[props.config.profile - 1];
  },
  set(value) {
    const newSet = decisionCreate(
      value,
      props.config.profile,
      entry.value?.decision,
    );
    if (!entry.value) {
      props.config.selectedStats.push({
        matcher: props.stat.matcher,
        decision: newSet,
      });
    } else {
      entry.value.decision = newSet;
    }
  },
});

function newStatIconVisible(): boolean {
  if (props.config.showNewStats) {
    return decision.value === "-";
  }
  return false;
}

function toggleSeenStatus() {
  if (props.config.showNewStats) {
    decision.value = decision.value === "-" ? "s" : "-";
  }
}

function btnStyle() {
  switch (decision.value) {
    case "d":
      return { bg: $style.danger, icon: "fas fa-skull-crossbones" };
    case "w":
      return { bg: $style.warn, icon: "fas fa-exclamation-triangle" };
    case "g":
      return { bg: $style.good, icon: "fas fa-check" };
  }
  return { bg: $style.normal, icon: undefined };
}

function handleClick() {
  decision.value = nextDecision(decision.value);
}
</script>

<style lang="postcss" module>
.cycleBtn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  line-height: 1.15;
  text-align: left;
  overflow: hidden;
  flex: 1;
  border: 1px solid transparent;
  border-radius: var(--el-radius-control);
  transition: background-color var(--el-dur) var(--el-ease);

  &.danger {
    background: rgba(248, 113, 113, 0.2);
    border-color: rgba(248, 113, 113, 0.45);
    & > i {
      color: var(--el-negative);
    }
  }
  &.warn {
    background: rgba(251, 191, 36, 0.16);
    border-color: rgba(251, 191, 36, 0.4);
    & > i {
      color: var(--el-warning);
    }
  }
  &.good {
    background: rgba(74, 222, 128, 0.14);
    border-color: rgba(74, 222, 128, 0.35);
    & > i {
      color: var(--el-positive);
    }
  }

  &.normal:hover {
    background: rgba(255, 255, 255, 0.06);
  }
}

.seenBtn {
  width: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-3);
  text-align: center;
  line-height: 1;
}
</style>
