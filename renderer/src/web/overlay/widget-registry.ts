import type { Component } from "vue";
import type { WidgetSpec } from "./interfaces";
import WidgetMenu from "./WidgetMenu.vue";
import PriceCheckWindow from "@/web/price-check/PriceCheckWindow.vue";
import WidgetSettings from "../settings/SettingsWindow.vue";
import WidgetStashSearch from "../stash-search/WidgetStashSearch.vue";
import WidgetSavedSearches from "../saved-searches/WidgetSavedSearches.vue";
import WidgetItemCheck from "@/web/item-check/WidgetItemCheck.vue";
import WidgetMapTimer from "@/web/map-timer/WidgetMapTimer.vue";
import MapStatsWindow from "@/web/map-timer/MapStatsWindow.vue";

type WidgetComponent = Component & { widget: WidgetSpec };

export const registry = {
  widgets: [] as WidgetComponent[],

  getWidgetComponent(wmType: string) {
    return this.widgets.find((component) => component.widget.type === wmType);
  },
};

registry.widgets.push(WidgetMenu as unknown as WidgetComponent);
registry.widgets.push(WidgetSettings as unknown as WidgetComponent);
registry.widgets.push(PriceCheckWindow as unknown as WidgetComponent);
registry.widgets.push(WidgetStashSearch as unknown as WidgetComponent);
registry.widgets.push(WidgetSavedSearches as unknown as WidgetComponent);
registry.widgets.push(WidgetItemCheck as unknown as WidgetComponent);
registry.widgets.push(WidgetMapTimer as unknown as WidgetComponent);
registry.widgets.push(MapStatsWindow as unknown as WidgetComponent);
