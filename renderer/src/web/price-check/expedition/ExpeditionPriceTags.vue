<template>
  <div class="pointer-events-none absolute inset-0">
    <div
      v-for="(tag, idx) of tags"
      :key="idx"
      :class="[$style.tag, { [$style.best]: tag.best }]"
      :style="tag.style"
    >
      <item-quick-price
        v-if="tag.total"
        class="el-num text-base font-semibold"
        :price="tag.total"
        :show-img="false"
        :show-arrow="false"
        fraction
      />
      <span v-else class="px-1 text-gray-500">{{
        tag.pending ? "…" : "—"
      }}</span>
      <span v-if="tag.best" class="el-chip el-chip-accent">{{
        t(":best")
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
// Exile Lens: the value of each Runeshape Tome reward next to its row on the
// page. The overlay covers the game window the text was read from, so the
// rows' pixels map to the overlay by its size.
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import { useRewardRows, type OcrPage } from "./reward-rows";

const props = defineProps<{
  page: OcrPage;
}>();

// between a row's text and its tag, and a tag's widest
const GAP = 8;
const MAX_TAG_WIDTH = 200;

const { t } = useI18nNs("expedition");
const rows = useRewardRows(() => props.page);

const tags = computed(() => {
  const { width, height } = props.page;
  if (!width || !height) return [];
  const scaleX = window.innerWidth / width;
  const scaleY = window.innerHeight / height;
  return rows.value.map((row) => {
    const { x, y, width: w, height: h } = row.line;
    const top = `${Math.round((y + h / 2) * scaleY)}px`;
    const end = (x + w) * scaleX;
    // after the row, or before it when the row ends at the screen's edge
    const style =
      end + GAP + MAX_TAG_WIDTH <= window.innerWidth
        ? { top, left: `${Math.round(end + GAP)}px` }
        : {
            top,
            right: `${Math.round(window.innerWidth - x * scaleX + GAP)}px`,
          };
    return { ...row, style };
  });
});
</script>

<style module>
.tag {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  transform: translateY(-50%);
  white-space: nowrap;
  background: var(--el-bg-raised);
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-control);
  box-shadow: var(--el-highlight), var(--el-shadow);
  color: var(--el-text);
}

.best {
  border-color: var(--el-accent);
}
</style>
