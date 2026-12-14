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
      <span v-else-if="tag.joke" class="px-1 italic text-gray-400">{{
        tag.joke
      }}</span>
      <span v-else class="px-1 text-gray-500">{{
        tag.unread ? t(":cursor") : tag.pending ? "…" : t(":no_price")
      }}</span>
      <span v-if="tag.total && tag.each" class="text-gray-400">{{
        t(":each")
      }}</span>
      <span v-if="tag.best" class="el-chip el-chip-accent">{{
        t(":best")
      }}</span>
    </div>
    <div v-if="message" :class="$style.message" :style="messageStyle">
      <div v-if="page.error" class="font-semibold text-gray-100">
        {{ t(":read_failed") }}
      </div>
      {{ message }}
    </div>
  </div>
</template>

<script setup lang="ts">
// Exile Lens: the value of each Runeshape Tome reward right after its row
// on the page the core read from the screen, without a window: the game
// keeps focus, Esc hides them. The overlay covers the game window the text
// was read from, so the rows' pixels map to the overlay by its size. Rows
// the cursor or the OCR spoiled are read again against the tome's lists of
// rewards (tome-book.ts). Where the game's cursor still hid a row, its tag
// says so; where it hid only the count, the tag gives the price of one. The
// core reads the picture a few ways at once (readPage): a row any of them
// read gets its tag, where the text was read, also when Windows read the
// picture askew. A reward without a price gets a joke that suits the item
// in its place (jokes.ts), in grey italics so it never passes for a price.
import { computed, shallowRef, watch } from "vue";
import type { IpcEventPayload } from "@ipc/types";
import { useI18nNs } from "@/web/i18n";
import { usePoeninja } from "@/web/background/Prices";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import { readPage, rewardPriceQuery } from "./page-rewards";
import { loadTomeBook, type TomeBook } from "./tome-book";
import { JOKE_KINDS, jokeKind, shuffled, type JokeKind } from "./jokes";

const props = defineProps<{
  page: IpcEventPayload<"MAIN->CLIENT::ocr-text">;
}>();

// between a row's text and its tag, a tag's widest, and the width of a
// character of a joke
const GAP = 8;
const MAX_TAG_WIDTH = 200;
const JOKE_CHAR_WIDTH = 9;
// between the cursor and a message
const CURSOR_GAP = 24;

const { t } = useI18nNs("expedition");
const { findPriceByQuery, autoCurrency, initialLoading } = usePoeninja();

// pixels of the game window to CSS pixels of the overlay
const scale = computed(() => {
  const { width, height } = props.page;
  if (width && height) {
    return { x: window.innerWidth / width, y: window.innerHeight / height };
  }
  const dpr = window.devicePixelRatio || 1;
  return { x: 1 / dpr, y: 1 / dpr };
});

// the tome's lists of rewards, once loaded
const book = shallowRef<TomeBook>();
loadTomeBook().then((loaded) => {
  book.value = loaded;
});

// the jokes of each kind in a new order for every page read, so the rows of
// a page get different ones that stay while the prices load
const jokes = shallowRef<Partial<Record<JokeKind, string[]>>>({});
watch(
  () => props.page,
  () => {
    jokes.value = Object.fromEntries(
      JOKE_KINDS.map((kind) => [
        kind,
        shuffled(t(`:jokes.${kind}`).split("\n").filter(Boolean)),
      ]),
    );
  },
  { immediate: true },
);

const rewards = computed(() =>
  readPage(
    [props.page.lines ?? [], ...(props.page.otherReads ?? [])],
    props.page.cursor,
    book.value,
  ),
);

const tags = computed(() => {
  // the prices may still be loading: shown once they arrive
  const pending = initialLoading();
  // how many jokes of each kind the rows above took
  const told = new Map<JokeKind, number>();
  const tags = rewards.value.map((reward) => {
    const query = reward.unread ? undefined : rewardPriceQuery(reward);
    const unit = query ? findPriceByQuery(query)?.primaryValue : undefined;
    const totalDiv = unit != null ? unit * reward.count : undefined;
    let joke: string | undefined;
    if (totalDiv == null && !pending && !reward.unread) {
      const kind = jokeKind(reward);
      const list = jokes.value[kind] ?? [];
      const n = told.get(kind) ?? 0;
      told.set(kind, n + 1);
      joke = list.length ? list[n % list.length] : undefined;
    }
    const widest = joke
      ? Math.max(MAX_TAG_WIDTH, joke.length * JOKE_CHAR_WIDTH)
      : MAX_TAG_WIDTH;
    const { x, y, width, height } = reward.line;
    const top = `${Math.round((y + height / 2) * scale.value.y)}px`;
    const end = (x + width) * scale.value.x;
    // after the row, or before it when the row ends at the screen's edge
    const style =
      end + GAP + widest <= window.innerWidth
        ? { top, left: `${Math.round(end + GAP)}px` }
        : {
            top,
            right: `${Math.round(window.innerWidth - x * scale.value.x + GAP)}px`,
          };
    return {
      style,
      totalDiv,
      total: totalDiv != null ? autoCurrency(totalDiv) : undefined,
      pending,
      joke,
      unread: Boolean(reward.unread),
      each: Boolean(reward.countHidden),
      best: false,
    };
  });
  // the best only when the cursor hid nothing on the page
  const hidden = tags.some((tag) => tag.unread || tag.each);
  const priced = tags.filter((tag) => tag.totalDiv != null);
  if (priced.length > 1 && !hidden) {
    priced.reduce((a, b) => (b.totalDiv! > a.totalDiv! ? b : a)).best = true;
  }
  return tags;
});

const message = computed(() => {
  const { error } = props.page;
  if (error) return t(`:error_${error.replace("-", "_")}`);
  if (!tags.value.length) return t(":none");
  return undefined;
});

// next to the cursor, towards the middle of the screen
const messageStyle = computed(() => {
  const { cursor } = props.page;
  if (!cursor) {
    return { top: "2rem", left: "50%", transform: "translateX(-50%)" };
  }
  const x = cursor.x * scale.value.x;
  const y = cursor.y * scale.value.y;
  const { innerWidth: w, innerHeight: h } = window;
  return {
    ...(x < w / 2
      ? { left: `${Math.round(x + CURSOR_GAP)}px` }
      : { right: `${Math.round(w - x + CURSOR_GAP)}px` }),
    ...(y < h / 2
      ? { top: `${Math.round(y + CURSOR_GAP)}px` }
      : { bottom: `${Math.round(h - y + CURSOR_GAP)}px` }),
  };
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
  border-radius: var(--el-radius-chip);
  box-shadow: var(--el-highlight), var(--el-shadow);
  color: var(--el-text);
}

.best {
  border-color: var(--el-accent);
}

.message {
  position: absolute;
  max-width: 24rem;
  padding: 8px 12px;
  background: var(--el-bg-raised);
  border: 1px solid var(--el-border-strong);
  border-radius: var(--el-radius-menu);
  box-shadow: var(--el-highlight), var(--el-shadow);
  color: var(--el-text-2);
}
</style>
