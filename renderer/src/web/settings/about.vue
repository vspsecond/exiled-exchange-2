<template>
  <div
    class="flex h-full flex-col items-center justify-center gap-2 p-6 text-center"
  >
    <span class="el-lens el-lens-lg mb-2" aria-hidden="true"></span>
    <h2 class="text-xl font-semibold text-gray-100">Exile Lens</h2>
    <p class="el-chip el-num">{{ t("app.version", [version]) }}</p>
    <div class="mt-4 max-w-md text-gray-400">
      <i18n-t keypath="app.based_on" tag="span">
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
      {{ t("app.price_data", ["pathofexile.com trade, poe.ninja"]) }}
    </div>
    <p class="el-hint">{{ t("app.not_affiliated") }}</p>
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
