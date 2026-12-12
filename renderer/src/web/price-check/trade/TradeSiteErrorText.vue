<template>
  <p>{{ t(`:site_${error.kind}`, [error.status]) }}</p>
  <p>{{ t(`:site_${error.kind}_next`) }}</p>
</template>

<script setup lang="ts">
import { useI18nNs } from "@/web/i18n";
import type { TradeSiteError } from "./TradeSiteError";

defineProps<{ error: TradeSiteError }>();

const { t } = useI18nNs("trade_result");
</script>
