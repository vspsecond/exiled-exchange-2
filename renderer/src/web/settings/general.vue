<template>
  <div class="el-settings-page">
    <SettingGroup>
      <SettingRow :label="t(':language')">
        <select v-model="language" class="el-input w-44">
          <option value="en">English</option>
          <option value="ru">Русский</option>
          <option value="cmn-Hant">正體中文</option>
          <option value="ko">한국어</option>
          <option value="ja">日本語</option>
          <option value="de">Deutsch</option>
          <option value="es">Español</option>
          <option value="pt">Português (Brasil)</option>
          <option value="fr">Français</option>
          <option value="th">ภาษา</option>
        </select>
      </SettingRow>
      <SettingRow v-if="language !== 'en'" :label="t(':preferred_trade_site')">
        <select v-model="preferredTradeSite" class="el-input w-44">
          <option value="default">{{ tradeUrl }}</option>
          <option value="www">www.pathofexile.com</option>
        </select>
      </SettingRow>
      <SettingRow v-if="language === 'cmn-Hant'" :label="t('realm')">
        <SettingChoice
          v-model="realm"
          :options="[
            ['pc-ggg', t('realm_intl')],
            ['pc-garena', t('Hotcool')],
          ]"
        />
      </SettingRow>
      <SettingRow :label="t(':font_size')">
        <input v-model.number="fontSize" class="el-input w-16 text-center" />
        <span class="text-gray-400">px</span>
      </SettingRow>
      <SettingSwitch
        v-model="newYearTheme"
        :label="t(':new_year_theme')"
        :hint="t(':new_year_theme_hint')"
      />
    </SettingGroup>
    <SettingGroup :title="t(':overlay')">
      <SettingRow :label="t(':overlay_bg')" :hint="t(':overlay_bg_hint')">
        <ui-radio
          v-model="overlayBackground"
          value="rgba(255, 255, 255, 0)"
          class="mr-2"
          >{{ t(":overlay_bg_none") }}</ui-radio
        >
        <input v-model="overlayBackground" class="el-input w-48 text-center" />
      </SettingRow>
      <SettingSwitch
        v-if="overlayBackground !== 'rgba(255, 255, 255, 0)'"
        v-model="overlayBackgroundClose"
        :label="t(':overlay_bg_focus_game')"
      />
      <SettingSwitch
        v-model="overlayAlwaysClose"
        :label="t(':overlay_always_close')"
        :hint="t(':overlay_always_close_hint')"
      />
      <SettingSwitch
        v-model="hideOverlayOnBlur"
        :label="t(':hide_overlay_on_blur')"
        :hint="t(':hide_overlay_on_blur_hint')"
      />
      <SettingSwitch
        v-model="showAttachNotification"
        :label="t(':show_overlay_ready')"
      />
    </SettingGroup>
    <SettingGroup advanced :title="t(':advanced')">
      <SettingSwitch
        v-model="restoreClipboard"
        :label="t(':restore_clipboard')"
        :hint="t(':restore_clipboard_hint')"
      />
      <SettingRow wide :label="t(':poe_cfg_file')">
        <input
          v-model.trim="gameConfig"
          class="el-input block w-full"
          placeholder="...?/My Games/Path of Exile 2/poe2_production_Config.ini"
        />
      </SettingRow>
      <SettingRow :label="t(':window_title')">
        <input v-model="windowTitle" class="el-input w-56" />
      </SettingRow>
    </SettingGroup>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiRadio from "@/web/ui/UiRadio.vue";
import SettingGroup from "./SettingGroup.vue";
import SettingRow from "./SettingRow.vue";
import SettingSwitch from "./SettingSwitch.vue";
import SettingChoice from "./SettingChoice.vue";
import { configModelValue, configProp } from "./utils";
import { AppConfig } from "@/web/Config";

export default defineComponent({
  name: "settings.general",
  components: {
    UiRadio,
    SettingGroup,
    SettingRow,
    SettingSwitch,
    SettingChoice,
  },
  props: configProp(),
  setup(props) {
    const { t } = useI18nNs("settings");

    return {
      t,
      fontSize: configModelValue(() => props.config, "fontSize"),
      overlayBackgroundClose: configModelValue(
        () => props.config,
        "overlayBackgroundClose",
      ),
      overlayBackground: configModelValue(
        () => props.config,
        "overlayBackground",
      ),
      gameConfig: configModelValue(() => props.config, "gameConfig"),
      language: computed<typeof props.config.language>({
        get() {
          return props.config.language;
        },
        set(value) {
          props.config.language = value;
          AppConfig().language = value;
          if (value !== "cmn-Hant") {
            props.config.realm = "pc-ggg";
          }
        },
      }),
      tradeUrl: computed(() => {
        switch (props.config.language) {
          case "en":
            return "www.pathofexile.com";
          case "ru":
            return "ru.pathofexile.com";
          case "cmn-Hant":
            return props.config.realm === "pc-garena"
              ? "pathofexile.tw"
              : "www.pathofexile.com";
          case "ko":
            return "poe.kakaogames.com";
          case "ja":
            return "jp.pathofexile.com";
          case "de":
            return "de.pathofexile.com";
          case "es":
            return "es.pathofexile.com";
          case "pt":
            return "br.pathofexile.com";
          case "fr":
            return "fr.pathofexile.com";
          case "th":
            return "th.pathofexile.com";
        }
      }),
      preferredTradeSite: computed<typeof props.config.preferredTradeSite>({
        get() {
          return props.config.preferredTradeSite;
        },
        set(value) {
          props.config.preferredTradeSite = value;
          AppConfig().preferredTradeSite = value;
        },
      }),

      realm: configModelValue(() => props.config, "realm"),
      restoreClipboard: configModelValue(
        () => props.config,
        "restoreClipboard",
      ),
      showAttachNotification: configModelValue(
        () => props.config,
        "showAttachNotification",
      ),
      newYearTheme: configModelValue(() => props.config, "newYearTheme"),
      overlayAlwaysClose: configModelValue(
        () => props.config,
        "overlayAlwaysClose",
      ),
      hideOverlayOnBlur: configModelValue(
        () => props.config,
        "hideOverlayOnBlur",
      ),
      windowTitle: configModelValue(() => props.config, "windowTitle"),
    };
  },
});
</script>
