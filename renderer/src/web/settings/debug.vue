<template>
  <div class="layout-column">
    <pre class="p-3 overflow-y-scroll flex-1 text-xs text-gray-400">{{
      logs
    }}</pre>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { configProp } from "./utils";
import { Host } from "@/web/background/IPC";

export default defineComponent({
  name: "settings.debug",
  props: configProp(),
  setup() {
    return {
      logs: Host.logs,
    };
  },
});
</script>
