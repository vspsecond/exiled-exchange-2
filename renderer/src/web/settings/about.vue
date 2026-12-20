<template>
  <div class="el-settings-page flex flex-col h-full">
    <div class="flex items-center gap-4 mb-5">
      <span class="el-lens el-lens-lg" aria-hidden="true"></span>
      <div>
        <h2 class="text-xl font-semibold text-gray-100 leading-tight">
          Exile Lens
        </h2>
        <p class="text-gray-400">{{ t("app.about_text") }}</p>
        <p class="mt-1">
          <span class="el-chip el-num">{{ t("app.version", [version]) }}</span>
        </p>
      </div>
    </div>

    <div class="el-card p-3 mb-3 text-gray-300 flex items-start gap-2">
      <i class="fas fa-info-circle text-accent mt-0.5"></i>
      <p>{{ t("app.not_affiliated") }}</p>
    </div>

    <div class="el-card mb-3">
      <div class="el-card-header">{{ t("app.credits") }}</div>
      <ul class="p-3 flex flex-col gap-1.5 text-gray-300">
        <i18n-t keypath="app.based_on" tag="li">
          <a
            class="text-accent hover:underline"
            href="https://github.com/SnosMe/awakened-poe-trade"
            target="_blank"
            >Awakened PoE Trade</a
          >
          <a
            class="text-accent hover:underline"
            href="https://github.com/Kvan7/exiled-exchange-2"
            target="_blank"
            >Exiled Exchange 2</a
          >
        </i18n-t>
        <li class="text-gray-400">
          {{ t("app.price_data", ["pathofexile.com trade, poe.ninja"]) }}
        </li>
      </ul>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";

export default defineComponent({
  name: "settings.about",
  inheritAttrs: false,
  setup() {
    const { t } = useI18n();

    return {
      t,
      version: Host.version,
    };
  },
});
</script>
