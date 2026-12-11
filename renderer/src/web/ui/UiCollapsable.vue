<template>
  <div class="el-card mb-3">
    <button
      type="button"
      class="el-card-header flex w-full items-center gap-1.5 text-left"
      :class="{ 'mb-2': open }"
      :style="open ? undefined : { borderBottom: 0 }"
      :aria-expanded="open"
      @click="open = !open"
    >
      <i
        class="fas fa-fw text-xs"
        :class="open ? 'fa-chevron-up' : 'fa-chevron-down'"
      />
      <span>{{ title }}</span>
    </button>
    <template v-if="open">
      <slot />
    </template>
  </div>
</template>

<script lang="ts">
import { defineComponent, shallowRef } from "vue";

export default defineComponent({
  name: "UiCollapsable",
  props: {
    title: {
      type: String,
      required: true,
    },
    startOpen: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const open = shallowRef(props.startOpen);
    return { open };
  },
});
</script>
