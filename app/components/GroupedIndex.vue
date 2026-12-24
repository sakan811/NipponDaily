<template>
  <PageHero :kicker="kicker" :title="title">
    <slot name="lede" />
  </PageHero>

  <div v-if="items && !error" class="mt-6" @keydown.esc="onEscape">
    <div class="flex">
      <SearchField
        :id="`${noun}-filter`"
        v-model="query"
        :name="`${noun}-filter`"
        :testid="`${noun}-filter`"
        :label="`Find ${noun}`"
        :placeholder="placeholder"
      />
    </div>
    <p
      role="status"
      data-testid="index-count"
      class="hint mt-1 min-h-5 font-body-serif"
    >
      <template v-if="!active">{{ total }} {{ noun }}</template>
      <template v-else-if="filtered.length"
        >{{ formatCount(filtered.length) }} of {{ total }} {{ noun }}</template
      >
      <template v-else>No {{ noun }} match “{{ query.trim() }}”.</template>
    </p>
  </div>

  <slot name="controls" />

  <TrendingFallback
    v-if="error"
    class="mt-10"
    :error="error"
    :loading="loading"
    :title="errorTitle"
    @retry="$emit('retry')"
  />

  <template v-else-if="items && groups">
    <JumpNav
      v-if="groups.length > 1"
      class="mt-6"
      :aria-label="`Groups of ${noun}`"
      :testid="`${noun}-jump`"
      :items="
        groups.map((g) => ({
          href: `#group-${g.key}`,
          label: g.label,
          count: formatCount(g.items.length),
        }))
      "
    />

    <p
      v-if="active && !groups.length"
      data-testid="index-empty"
      class="charm mt-10 p-5 text-stone-600 dark:text-stone-400 font-body-serif"
    >
      Nothing here matches. Try fewer letters, or clear the box (Esc).
    </p>

    <section
      v-for="group in groups"
      :key="group.key"
      class="mt-10 space-y-4"
      :data-testid="groupTestid"
      :aria-label="group.label"
    >
      <h2 :id="`group-${group.key}`" class="section-title index-anchor">
        {{ group.label }}
        <span
          class="text-sm font-sans font-normal text-stone-600 dark:text-stone-400"
          >{{ group.items.length }} {{ noun }}</span
        >
      </h2>
      <ul class="index-chips">
        <li
          v-for="item in showAll.shown(`group-${group.key}`, group.items)"
          :key="itemKey(item)"
          class="index-item index-item-chip"
        >
          <slot name="once" :item="item" />
        </li>
      </ul>
      <ShowAllButton
        v-if="group.items.length > showAll.cap"
        :open="showAll.isOpen(`group-${group.key}`)"
        :total="group.items.length"
        :noun="noun"
        @toggle="toggle(`group-${group.key}`)"
      />
    </section>
    <slot name="note" />
  </template>

  <template v-else-if="items">
    <JumpNav
      v-if="recurring.length && once.length"
      class="mt-6"
      :aria-label="`Groups of ${noun}`"
      :testid="`${noun}-jump`"
      :items="[
        {
          href: '#recurring-heading',
          label: recurringTitle,
          count: formatCount(recurring.length),
        },
        {
          href: '#once-heading',
          label: onceTitle,
          count: formatCount(once.length),
        },
      ]"
    />

    <p
      v-if="active && !filtered.length"
      data-testid="index-empty"
      class="charm mt-10 p-5 text-stone-600 dark:text-stone-400 font-body-serif"
    >
      Nothing here matches. Try fewer letters, or clear the box (Esc).
    </p>

    <section
      v-if="!active || recurring.length"
      class="mt-10 space-y-4"
      aria-labelledby="recurring-heading"
    >
      <h2 id="recurring-heading" class="section-title index-anchor">
        {{ recurringTitle }}
      </h2>
      <ul
        v-if="recurring.length"
        :data-testid="recurringTestid"
        class="grid gap-3"
        :class="columns"
      >
        <li
          v-for="item in showAll.shown('recurring', recurring)"
          :key="itemKey(item)"
          class="index-item index-item-tile"
        >
          <slot name="recurring" :item="item" />
        </li>
      </ul>
      <p
        v-else
        class="charm p-5 text-stone-600 dark:text-stone-400 font-body-serif"
      >
        {{ recurringEmpty }}
      </p>
      <ShowAllButton
        v-if="recurring.length > showAll.cap"
        :open="showAll.isOpen('recurring')"
        :total="recurring.length"
        :noun="noun"
        @toggle="toggle('recurring')"
      />
    </section>

    <section
      v-if="once.length"
      class="mt-12 space-y-4"
      aria-labelledby="once-heading"
    >
      <h2 id="once-heading" class="section-title index-anchor">
        {{ onceTitle }}
      </h2>
      <ul :data-testid="onceTestid" class="index-chips">
        <li
          v-for="item in showAll.shown('once', once)"
          :key="itemKey(item)"
          class="index-item index-item-chip"
        >
          <slot name="once" :item="item" />
        </li>
      </ul>
      <ShowAllButton
        v-if="once.length > showAll.cap"
        :open="showAll.isOpen('once')"
        :total="once.length"
        :noun="noun"
        @toggle="toggle('once')"
      />
    </section>

    <slot name="note" />
  </template>

  <PageSkeleton v-else />
</template>

<script setup lang="ts" generic="T extends { count: number }">
import { computed, nextTick, onBeforeMount, toRef } from "vue";
import { useIndexFilter, useShowAll } from "../composables/useIndexFilter";
import type { Search } from "~~/shared/search-text";
import JumpNav from "./JumpNav.vue";
import PageHero from "./PageHero.vue";
import PageSkeleton from "./PageSkeleton.vue";
import SearchField from "./SearchField.vue";
import ShowAllButton from "./ShowAllButton.vue";
import TrendingFallback from "./TrendingFallback.vue";
import { formatCount } from "~~/shared/count";

/**
 * An index of items that each occur in some number of words: the ones seen
 * more than once come first in a grid, the rest after them as chips (each list
 * folded behind "Show all", so a long run of links does not stand between a
 * keyboard and the footer). A filter box at the top narrows both by `match`. The page supplies
 * the copy and the item markup through its slots; a page that groups its items
 * another way passes `groupBy`, which replaces that split.
 */
const props = defineProps<{
  kicker: string;
  title: string;
  errorTitle: string;
  items: T[] | null;
  itemKey: (item: T) => string;
  loading: boolean;
  error: string | null;
  /** What the items are called, plural: "kanji", "parts". */
  noun: string;
  placeholder: string;
  /** Whether one item answers the typed search. */
  match: (item: T, search: Search) => boolean;
  /** Classes for the column count of the recurring grid. */
  columns: string;
  recurringTitle: string;
  recurringEmpty: string;
  recurringTestid: string;
  onceTitle: string;
  onceTestid: string;
  /** Groups the items another way (the kanji by school grade): the groups
   *  replace the more-than-once split, each a list of chips. */
  groupBy?: (
    items: T[],
  ) => { key: string | number; label: string; items: T[] }[];
  groupTestid?: string;
}>();

defineEmits<{
  (e: "retry"): void;
}>();

const { query, active, filtered, clear } = useIndexFilter(
  toRef(props, "items"),
  (item, search) => props.match(item, search),
);
const showAll = useShowAll();

/** Opening a list pushes its button far down the page, so focus goes to the
 *  first item it revealed instead of off screen with the button. */
const toggle = async (key: string): Promise<void> => {
  const section = document.activeElement?.closest("section");
  showAll.toggle(key);
  if (!section || !showAll.isOpen(key)) return;
  await nextTick();
  section
    .querySelector<HTMLElement>(`li:nth-child(${showAll.cap + 1}) a`)
    ?.focus();
};

// A reader may type in the server-rendered box before the page is hydrated;
// hydration would blank it, so what was typed is taken up first.
onBeforeMount(() => {
  const typed = document.getElementById(`${props.noun}-filter`);
  if (typed instanceof HTMLInputElement && typed.value && !query.value) {
    query.value = typed.value;
  }
});

const total = computed(() => formatCount(props.items?.length ?? 0));

const groups = computed(() =>
  props.groupBy ? props.groupBy(filtered.value) : null,
);

const recurring = computed(() => filtered.value.filter((i) => i.count > 1));
const once = computed(() => filtered.value.filter((i) => i.count === 1));

/** Esc empties the box (and is not passed on, so it closes nothing else). */
const onEscape = (event: KeyboardEvent) => {
  if (!query.value) return;
  event.stopPropagation();
  clear();
};
</script>
