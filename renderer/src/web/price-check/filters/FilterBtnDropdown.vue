<template>
  <div :class="[$style.btn, { [$style.active]: !filter.disabled }]">
    <button @click="filter.disabled = !filter.disabled" class="pl-2">
      {{ name }}
    </button>
    <select
      :class="$style.dropdown"
      v-model="selected"
      @focus="onFocus"
      @change="onChange"
      :disabled="filter.disabled"
    >
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </option>
    </select>
  </div>
</template>
<script lang="ts">
import { defineComponent, PropType, ref, watch } from "vue";

export default defineComponent({
  props: {
    filter: {
      type: Object as PropType<{ disabled: boolean; value?: string }>,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    options: {
      type: Array as PropType<Array<{ label: string; value: string }>>,
      required: true,
    },
  },
  setup(props) {
    const selected = ref<string>(props.filter.value || "");

    watch(
      () => props.filter.value,
      (newValue) => {
        selected.value = newValue || "";
      },
      { immediate: true },
    );

    const onFocus = () => {
      props.filter.disabled = false;
    };

    const onChange = (event: Event) => {
      const target = event.target as HTMLSelectElement;
      props.filter.value = target.value;
    };

    return {
      selected,
      onFocus,
      onChange,
    };
  },
});
</script>

<style lang="postcss" module>
.btn {
  display: flex;
  align-items: center;
  min-height: 26px;
  padding-right: 4px;
  border-radius: var(--el-radius-control);
  background: var(--el-bg-sunken);
  border: 1px solid var(--el-border);
  color: var(--el-text-2);
  line-height: 1.25rem;
  white-space: nowrap;
  transition:
    border-color var(--el-dur) var(--el-ease),
    color var(--el-dur) var(--el-ease),
    background-color var(--el-dur) var(--el-ease);

  &:hover {
    border-color: var(--el-border-strong);
  }

  &.active {
    color: var(--el-text);
    background: var(--el-accent-soft);
    border-color: var(--el-accent-line);
  }
}

.dropdown {
  margin-left: 4px;
  background: transparent;
  color: var(--el-text);
  border-radius: 4px;

  &:focus {
    outline: none;
    box-shadow: var(--el-ring);
  }

  & option {
    background: var(--el-bg-raised-solid);
  }
}
</style>
