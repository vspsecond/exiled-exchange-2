<template>
  <div class="el-settings-page">
    <SettingGroup v-if="commands.length">
      <div
        v-for="(command, idx) in commands"
        :key="idx"
        class="flex items-center gap-2 px-3 py-1.5"
      >
        <input
          v-model.trim="command.text"
          class="el-input min-w-0 flex-1"
          placeholder="/command"
        />
        <hotkey-input v-model="command.hotkey" class="w-36" />
        <button
          type="button"
          class="el-icon-btn"
          :class="{ 'is-active': command.send }"
          :title="t('settings.chat_cmd_send')"
          :aria-label="t('settings.chat_cmd_send')"
          :aria-pressed="command.send"
          @click="command.send = !command.send"
        >
          <i class="fas fa-arrow-turn-down fa-rotate-90" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          class="el-icon-btn is-danger"
          :title="t('Remove')"
          :aria-label="t('Remove')"
          @click="removeCommand(idx)"
        >
          <i class="fas fa-trash-can text-xs" aria-hidden="true"></i>
        </button>
      </div>
    </SettingGroup>
    <button @click="addComand" class="btn mt-3">
      <i class="fas fa-plus text-xs text-accent"></i>
      {{ t("settings.chat_cmd_add") }}
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18n } from "vue-i18n";
import { configProp } from "./utils";
import HotkeyInput from "./HotkeyInput.vue";
import SettingGroup from "./SettingGroup.vue";

export default defineComponent({
  name: "settings.chat",
  components: { HotkeyInput, SettingGroup },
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
