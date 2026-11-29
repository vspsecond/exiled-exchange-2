<template>
  <div
    v-if="leagues.isLoading.value"
    class="pt-3 px-4 flex items-center gap-2 text-gray-400"
  >
    <span class="el-spinner"></span>
    {{ t("app.leagues_loading") }}
  </div>
  <ui-error-box class="mx-3 mt-3" v-else-if="leagues.error.value">
    <template #name>{{ t("app.leagues_failed") }}</template>
    <p>{{ t("app.leagues_failed_help") }}</p>
    <template #actions>
      <button class="btn btn-primary" @click="leagues.load">
        {{ t("Retry") }}
      </button>
      <button class="btn" @click="openCaptcha">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
</template>

<script setup lang="ts">
import { inject } from "vue";
import { useI18n } from "vue-i18n";
import { useLeagues } from "@/web/background/Leagues";
import { poeWebApi } from "@/web/Config";

import UiErrorBox from "@/web/ui/UiErrorBox.vue";

const showBrowser = inject<(url: string) => void>("builtin-browser")!;

const { t } = useI18n();

const leagues = useLeagues();

function openCaptcha() {
  showBrowser(`https://${poeWebApi()}/api/trade2/data/leagues`);
}
</script>
