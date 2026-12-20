<template>
  <div>
    <div class="el-seg mb-2">
      <button
        v-for="tab in tabs"
        :key="tab"
        @click="updateTab(tab)"
        :class="{ 'is-active': modelValue === tab }"
      >
        {{ t(tab) }}
      </button>
    </div>

    <slot :selected="modelValue" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useI18n } from "vue-i18n";

export default defineComponent({
  name: "UiTabs",
  props: {
    modelValue: {
      type: String,
      required: true,
    },
    tabs: {
      type: Array as () => string[],
      required: true,
    },
  },
  emits: ["update:modelValue"],
  setup(_, { emit }) {
    const { t } = useI18n();
    return {
      t,
      updateTab(tab: string) {
        emit("update:modelValue", tab);
      },
    };
  },
});
</script>

<style lang="postcss" module></style>
