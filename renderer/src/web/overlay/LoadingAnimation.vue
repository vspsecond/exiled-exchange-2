<template>
  <transition
    enter-active-class="animate__animated animate__fadeIn"
    leave-active-class="animate__animated animate__fadeOut"
  >
    <div :class="$style.widget" v-if="show">
      <div :class="$style.box" class="el-panel">
        <span class="el-lens" aria-hidden="true"></span>
        <div>
          <div class="font-semibold">Exile Lens</div>
          <p class="text-gray-400 text-xs">{{ t("app_is_ready") }}</p>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";

const { t } = useI18n();

const show = shallowRef(false);

Host.onEvent("MAIN->OVERLAY::overlay-attached", () => {
  if (!show.value && AppConfig().showAttachNotification) {
    show.value = true;
    setTimeout(() => {
      show.value = false;
    }, 2500);
  }
});
</script>

<style lang="postcss" module>
.widget {
  position: absolute;
  display: flex;
  width: 100%;
  justify-content: center;
  bottom: 20%;
}

.box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px 10px 14px;
}
</style>
