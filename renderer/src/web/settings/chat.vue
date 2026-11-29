<template>
  <div class="el-settings-page">
    <h2 class="el-section-title mb-4">{{ t("settings.chat") }}</h2>
    <div class="flex flex-col gap-y-2 mb-4">
      <div
        class="flex flex-col gap-y-2 el-card p-2"
        v-for="(command, idx) in commands"
        :key="idx"
      >
        <input v-model.trim="command.text" class="el-input block w-full" />
        <div class="flex gap-x-2 items-center">
          <ui-toggle v-model="command.send" class="ml-1">{{
            t("settings.chat_cmd_send")
          }}</ui-toggle>
          <button
            @click="removeCommand(idx)"
            class="btn btn-ghost btn-sm ml-auto"
          >
            {{ t("Remove") }}
          </button>
          <hotkey-input v-model="command.hotkey" class="w-48" />
        </div>
      </div>
    </div>
    <button @click="addComand" class="btn">
      <i class="fas fa-plus text-xs text-accent"></i>
      {{ t("settings.chat_cmd_add") }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18n } from "vue-i18n";
import UiToggle from "@/web/ui/UiToggle.vue";
import { configProp } from "./utils";
import HotkeyInput from "./HotkeyInput.vue";

export default defineComponent({
  name: "settings.chat",
  components: { HotkeyInput, UiToggle },
  props: configProp(),
  setup(props) {
    const { t } = useI18n();

    return {
      t,
      commands: computed(() => props.config.commands),
      addComand() {
        props.config.commands.push({
          text: "",
          hotkey: null,
          send: true,
        });
      },
      removeCommand(idx: number) {
        props.config.commands.splice(idx, 1);
      },
    };
  },
});
</script>
