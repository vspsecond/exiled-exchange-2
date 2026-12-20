<template>
  <widget
    :config="config"
    :hideable="false"
    :removable="false"
    move-handles="corners"
    v-slot="{ isEditing }"
  >
    <div class="widget-default-style overflow-hidden" :class="$style.menu">
      <div :class="$style.bar">
        <div :class="$style.brand">
          <span class="el-lens" aria-hidden="true"></span>
          <span>Exile Lens</span>
        </div>
        <template v-for="widget in widgets" :key="widget.wmId">
          <button
            @click="toggle(widget)"
            :class="[
              $style.item,
              {
                [$style.active]: widget.wmWants === 'show',
                [$style.iconOnly]: !widget.title,
              },
            ]"
            :title="widget.name"
            :aria-label="widget.name"
          >
            <i v-if="widget.icon" class="fas" :class="widget.icon" />
            <template v-if="widget.title">{{ widget.title }}</template>
          </button>
        </template>
        <ui-popover v-if="instantiableWidgets.length">
          <template #target>
            <button
              class="el-icon-btn"
              :title="t(':add')"
              :aria-label="t(':add')"
            >
              <i class="fas fa-ellipsis-h"></i>
            </button>
          </template>
          <template #content>
            <div class="flex flex-col justify-center min-w-32">
              <div
                class="el-label px-2 pt-1 pb-1 select-none whitespace-nowrap"
              >
                {{ t(":add") }}
              </div>
              <button
                v-for="spec in instantiableWidgets"
                :key="spec.type"
                class="text-left hover:bg-white/10 rounded-el-chip px-2 py-1 whitespace-nowrap"
                @click="createOfType(spec.type)"
              >
                {{ t(spec.trNameKey ?? spec.type) }}
              </button>
            </div>
          </template>
        </ui-popover>
      </div>
      <div v-if="isEditing" class="text-gray-200 px-3 pb-2 whitespace-nowrap">
        <ui-toggle v-model="config.alwaysShow">{{
          t(":always_show")
        }}</ui-toggle>
      </div>
      <div v-else class="px-2 pb-2">
        <textarea
          class="el-input resize-none w-full"
          :class="$style.paste"
          rows="1"
          spellcheck="false"
          :placeholder="t(':price_check')"
          @input="handleItemPaste"
        ></textarea>
      </div>
    </div>
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, inject } from "vue";
import UiToggle from "@/web/ui/UiToggle.vue";
import UiPopover from "@/web/ui/Popover.vue";
import {
  Widget as IWidget,
  WidgetManager,
  WidgetMenu,
  WidgetSpec,
} from "./interfaces";
import { registry } from "./widget-registry";
import { Host } from "@/web/background/IPC";
import Widget from "./Widget.vue";
import { useI18nNs } from "@/web/i18n";

export default defineComponent({
  widget: {
    type: "menu",
    instances: "single",
    initInstance: (): WidgetMenu => {
      return {
        wmId: 0,
        wmType: "menu",
        wmTitle: "",
        wmWants: "show",
        wmZorder: 1,
        wmFlags: ["invisible-on-blur", "menu::skip"],
        anchor: {
          pos: "tl",
          x: 5,
          y: 5,
        },
        alwaysShow: false,
      };
    },
  } satisfies WidgetSpec,
  components: { Widget, UiToggle, UiPopover },
  props: {
    config: {
      type: Object as PropType<WidgetMenu>,
      required: true,
    },
  },
  setup(props) {
    const wm = inject<WidgetManager>("wm")!;
    const { t } = useI18nNs("widget_menu");

    const widgets = computed(() => {
      return wm.widgets.value
        .filter(
          (widget) =>
            !widget.wmFlags.includes("menu::skip") &&
            (props.config.alwaysShow || widget.wmWants === "hide"),
        )
        .map((widget) => {
          const regexMatch = widget.wmTitle.match(
            /^(?:\{icon=(?<icon>[^}]+)\}\s*)?(?<title>.*)$/,
          );
          const spec = registry.widgets.find(
            ({ widget: { type } }) => type === widget.wmType,
          )?.widget;
          return {
            wmId: widget.wmId,
            wmWants: widget.wmWants,
            name:
              regexMatch?.groups!.title ||
              t(
                widget.wmType === "settings"
                  ? "settings.title"
                  : (spec?.trNameKey ?? widget.wmType),
              ),
            title:
              regexMatch?.groups!.title ||
              (!regexMatch?.groups!.icon ? `#${widget.wmId}` : undefined),
            icon: regexMatch?.groups!.icon,
          };
        });
    });

    return {
      t,
      widgets,
      instantiableWidgets: computed(() => {
        return registry.widgets
          .filter(({ widget }) => widget.instances === "multi")
          .map(({ widget }) => widget);
      }),
      createOfType(type: string) {
        wm.create(type);
      },
      toggle(widget: Pick<IWidget, "wmId" | "wmWants">) {
        if (widget.wmWants === "hide") {
          wm.show(widget.wmId);
        } else {
          wm.hide(widget.wmId);
        }
      },
      handleItemPaste(e: Event) {
        const target = e.target as HTMLInputElement;
        const inputRect = target.getBoundingClientRect();
        Host.selfDispatch({
          name: "MAIN->CLIENT::item-text",
          payload: {
            clipboard: target.value,
            position: {
              x: window.screenX + inputRect.x + inputRect.width / 2,
              y: window.screenY + inputRect.y + inputRect.height / 2,
            },
            focusOverlay: true,
            target: "price-check",
          },
        });
        target.value = "";
      },
    };
  },
});
</script>

<style lang="postcss" module>
.menu {
  min-width: 13rem;
}

.bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 6px 6px 10px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: auto;
  padding-right: 8px;
  color: var(--el-text-2);
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  user-select: none;
}

.item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 1.75rem;
  padding: 0 10px;
  border-radius: 999px;
  color: var(--el-text-2);
  white-space: nowrap;
  transition:
    background-color var(--el-dur) var(--el-ease),
    color var(--el-dur) var(--el-ease);

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--el-text);
  }

  &.iconOnly {
    width: 28px;
    padding: 0;
  }

  &.active {
    background: var(--el-accent-soft);
    color: var(--el-accent);
  }
}

.paste {
  height: 1.875rem;
  line-height: 1.375rem;
  font-size: 0.8125rem;
}
</style>
