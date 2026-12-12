<template>
  <div class="el-settings-page">
    <h2 class="el-section-title mb-4">{{ t("stash_search.name") }}</h2>
    <input
      class="el-input mb-4 block w-64"
      :placeholder="t('widget.title')"
      v-model="title"
    />
    <div class="mb-4 flex flex-col gap-y-2">
      <div
        v-for="(entry, idx) in entries"
        :key="entry.id"
        class="el-card flex flex-col gap-y-2 p-2"
      >
        <div class="flex items-center gap-x-1">
          <input
            v-model="entry.text"
            :placeholder="t('stash_search.search_text')"
            class="el-input block w-full"
            :class="{ 'border-negative/60': entry.text.length > 250 }"
          />
          <!-- Exile Lens: buttons instead of upstream's drag handle (no vuedraggable) -->
          <button
            class="el-icon-btn"
            :disabled="idx === 0"
            :title="t('stash_search.move_up')"
            @click="move(idx, -1)"
          >
            <i class="fas fa-arrow-up text-xs" />
          </button>
          <button
            class="el-icon-btn"
            :disabled="idx === entries.length - 1"
            :title="t('stash_search.move_down')"
            @click="move(idx, 1)"
          >
            <i class="fas fa-arrow-down text-xs" />
          </button>
        </div>
        <div class="flex items-center gap-x-2">
          <input
            v-model="entry.name"
            :placeholder="t('stash_search.friendly_name')"
            class="el-input block flex-1"
          />
          <button class="btn btn-ghost btn-sm" @click="removeEntry(entry.id)">
            {{ t("Remove") }}
          </button>
          <hotkey-input v-model="entry.hotkey" class="w-48" />
        </div>
      </div>
    </div>
    <button class="btn" @click="addEntry">
      <i class="fas fa-plus text-xs text-accent"></i>
      {{ t("Add") }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useI18n } from "vue-i18n";
import HotkeyInput from "../settings/HotkeyInput.vue";
import { configProp, configModelValue } from "../settings/utils.js";
import type { StashSearchWidget } from "./widget.js";

export default defineComponent({
  name: "stash_search.name",
  components: { HotkeyInput },
  props: configProp<StashSearchWidget>(),
  setup(props) {
    const { t } = useI18n();

    return {
      t,
      title: configModelValue(() => props.configWidget, "wmTitle"),
      entries: configModelValue(() => props.configWidget, "entries"),
      move(idx: number, by: -1 | 1) {
        const entries = props.configWidget.entries;
        const [entry] = entries.splice(idx, 1);
        entries.splice(idx + by, 0, entry);
      },
      removeEntry(id: number) {
        props.configWidget.entries = props.configWidget.entries.filter(
          (_) => _.id !== id,
        );
      },
      addEntry() {
        props.configWidget.entries.push({
          id: Math.max(0, ...props.configWidget.entries.map((_) => _.id)) + 1,
          text: "",
          name: "",
          hotkey: null,
        });
      },
    };
  },
});
</script>
