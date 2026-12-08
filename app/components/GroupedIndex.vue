<template>
  <PageHero :kicker="kicker" :title="title">
    <slot name="lede" />
  </PageHero>

  <slot name="controls" />

  <TrendingFallback
    v-if="error"
    class="mt-10"
    :error="error"
    :loading="loading"
    :title="errorTitle"
    @retry="$emit('retry')"
  />

  <template v-else-if="items && $slots.groups">
    <slot name="groups" />
    <slot name="note" />
  </template>

  <template v-else-if="items">
    <section class="mt-10 space-y-4" aria-labelledby="recurring-heading">
      <h2 id="recurring-heading" class="section-title">
        {{ recurringTitle }}
      </h2>
      <ul
        v-if="recurring.length"
        :data-testid="recurringTestid"
        class="grid gap-3"
        :class="columns"
      >
        <li v-for="item in recurring" :key="itemKey(item)">
          <slot name="recurring" :item="item" />
        </li>
      </ul>
      <p v-else class="text-stone-600 dark:text-stone-400 font-body-serif">
        {{ recurringEmpty }}
      </p>
    </section>

    <section
      v-if="once.length"
      class="mt-12 space-y-4"
      aria-labelledby="once-heading"
    >
      <h2 id="once-heading" class="section-title">{{ onceTitle }}</h2>
      <ul :data-testid="onceTestid" class="flex flex-wrap gap-2">
        <li v-for="item in once" :key="itemKey(item)">
          <slot name="once" :item="item" />
        </li>
      </ul>
    </section>

    <slot name="note" />
  </template>

  <PageSkeleton v-else />
</template>

<script setup lang="ts" generic="T extends { count: number }">
import { computed } from "vue";
import PageHero from "./PageHero.vue";
import PageSkeleton from "./PageSkeleton.vue";
import TrendingFallback from "./TrendingFallback.vue";

/**
 * An index of items that each occur in some number of words: the ones seen
 * more than once come first in a grid, the rest after them as chips. The page
 * supplies the copy and the item markup through its slots; a page that groups
 * its items another way fills the `groups` slot, which replaces that split.
 */
const props = defineProps<{
  kicker: string;
  title: string;
  errorTitle: string;
  items: T[] | null;
  itemKey: (item: T) => string;
  loading: boolean;
  error: string | null;
  /** Classes for the column count of the recurring grid. */
  columns: string;
  recurringTitle: string;
  recurringEmpty: string;
  recurringTestid: string;
  onceTitle: string;
  onceTestid: string;
}>();

defineEmits<{
  (e: "retry"): void;
}>();

const recurring = computed(
  () => props.items?.filter((item) => item.count > 1) ?? [],
);
const once = computed(
  () => props.items?.filter((item) => item.count === 1) ?? [],
);
</script>
