<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl py-16 flex-1"
    >
      <PageHero kicker="Explore" title="Find words by how they're built">
        Search every word that has opened, then narrow by JLPT level, layer of
        the vocabulary, the process that shaped it or part of speech. Pick as
        many options as you like in each group. Each option shows how many words
        it would leave.
      </PageHero>

      <div
        v-if="!anyActive"
        role="group"
        aria-label="Places to start"
        data-testid="explore-starts"
        class="mt-6 flex flex-wrap items-center gap-2 text-sm"
      >
        <span class="kicker mr-1 text-stone-600 dark:text-stone-400"
          >Start with</span
        >
        <button
          v-for="start in STARTS"
          :key="start.label"
          type="button"
          data-testid="explore-start"
          :class="[CHIP, CHIP_OFF]"
          @click="startWith(start.filters)"
        >
          <JaText :text="start.label" />
        </button>
      </div>

      <WordFilters
        ref="filtersPanel"
        v-model="filters"
        class="mt-10"
        start-open
        :facets="result?.facets"
        @update:model-value="apply"
      />

      <TrendingFallback
        v-if="error"
        class="mt-10"
        :error="error"
        :loading="loading"
        title="Unable to Load the Words"
        @retry="refresh()"
      />

      <section
        v-else-if="shown"
        class="mt-10 space-y-4 transition-opacity"
        :class="stale ? 'opacity-50' : ''"
        :aria-busy="stale ? 'true' : undefined"
        data-testid="explore-answer"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-4">
          <p
            data-testid="explore-count"
            aria-live="polite"
            class="text-sm text-stone-600 dark:text-stone-400"
          >
            <template v-if="stale">Finding the words…</template>
            <template v-else>
              {{ shown.count }} of {{ shown.total }}
              {{ wordNoun(shown.total) }}
            </template>
          </p>
          <NuxtLink
            v-if="shown.words.length && !stale"
            :to="learnPath(filters)"
            data-testid="explore-learn"
            class="tap-row text-sm underline text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400"
            >Practice these words as flashcards</NuxtLink
          >
        </div>

        <ul
          v-if="shown.words.length"
          data-testid="explore-results"
          class="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <li v-for="w in shown.words" :key="w.date">
            <NuxtLink
              :to="`/words/${w.date}`"
              data-testid="explore-word"
              class="season-box season-card block h-full px-4 py-3"
            >
              <span class="flex items-baseline justify-between gap-3">
                <span
                  lang="ja"
                  class="text-2xl font-serif font-bold text-stone-900 dark:text-white break-all"
                  >{{ w.term }}</span
                >
                <span
                  class="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400 shrink-0"
                >
                  <span
                    v-if="w.stratum"
                    :class="[
                      'inline-block h-2 w-2 rounded-full',
                      STRATUM_DOT[w.stratum],
                    ]"
                  />
                  <span v-if="w.stratum">{{
                    WORD_STRATA[w.stratum].label
                  }}</span>
                  {{ w.level }}
                </span>
              </span>
              <span
                lang="ja"
                class="block text-sm text-primary-600 dark:text-primary-400"
                >{{ w.kana }}</span
              >
              <span
                class="mt-1 block text-sm text-stone-600 dark:text-stone-400 font-body-serif"
                >{{ w.meaning }}</span
              >
            </NuxtLink>
          </li>
        </ul>
        <div
          v-if="shown.words.length < shown.count"
          class="flex flex-wrap items-center gap-3"
        >
          <UButton
            v-if="limit < MAX_EXPLORE_LIMIT"
            data-testid="explore-more"
            class="tap-target"
            color="neutral"
            variant="outline"
            :loading="loading"
            @click="
              limit = Math.min(limit + EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT)
            "
          >
            Show more
          </UButton>
          <span class="text-xs text-stone-600 dark:text-stone-400">
            Showing the first {{ shown.words.length }}
          </span>
          <p
            v-if="limit >= MAX_EXPLORE_LIMIT"
            data-testid="explore-cap"
            class="basis-full text-sm text-stone-600 dark:text-stone-400"
          >
            That is as many as fit on one page. Add a filter or search to reach
            the rest.
          </p>
        </div>
        <p
          v-else-if="!shown.words.length"
          data-testid="explore-empty"
          class="text-stone-600 dark:text-stone-400 font-body-serif"
        >
          No word that has opened matches all of those. Remove a filter to widen
          the search.
        </p>
        <ClearFiltersButton
          v-if="anyActive && !shown.words.length"
          data-testid="explore-empty-clear"
          @click="filtersPanel?.clear()"
        />

        <p class="pt-6 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
          Only words that have opened are searched. A layer is shown only when
          KANJIDIC2 or the cited text establishes it; the words with none are
          under “Not stated”. Parts of speech are groups of JMdict's tags, and
          the explanation of each one you pick shows under its filter; a word
          can sit in more than one.
        </p>
      </section>

      <div v-else class="mt-10 space-y-3" aria-busy="true">
        <p role="status" class="sr-only">Loading…</p>
        <USkeleton class="h-6 w-32" />
        <USkeleton class="h-48 w-full" />
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import { CHIP, CHIP_OFF } from "../utils/chip";
import AppShell from "../components/AppShell.vue";
import { computed, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "#app";
import TrendingFallback from "../components/TrendingFallback.vue";
import ClearFiltersButton from "../components/ClearFiltersButton.vue";
import WordFilters from "../components/WordFilters.vue";
import PageHero from "../components/PageHero.vue";
import { useExplore } from "../composables/useExplore";
import { usePageSeo } from "../composables/usePageSeo";
import { STRATUM_DOT } from "../utils/stratum";
import { learnPath } from "../utils/seo";
import {
  activeFilterKeys,
  filtersFromQuery,
  queryFromFilters,
} from "~~/shared/explore-query";
import { wordNoun } from "~~/shared/count";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  FREQUENCY_GROUPS,
  POS_GROUPS,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import JaText from "../components/JaText.vue";
import type { ExploreFilters } from "~~/types/index";

const route = useRoute();
const router = useRouter();

const filters = ref<ExploreFilters>(filtersFromQuery(route.query));
/** Any filter or search text in the URL: the empty state offers to clear them. */
const anyActive = computed(() => activeFilterKeys(filters.value).length > 0);
const filtersPanel = ref<InstanceType<typeof WordFilters> | null>(null);

/** How many matches are listed; "Show more" raises it, a new filter resets it. */
const limit = ref(EXPLORE_PAGE_SIZE);

const { result, loading, error, refresh } = useExplore(
  () => filters.value,
  limit,
);

/** The filters as one comparable value, to tell which search a list answers. */
const filtersKey = computed(() => JSON.stringify(filters.value));

/** The last list that arrived and the filters it answers, kept while the next
 *  one loads so the button and the page below it do not jump. */
const last = shallowRef<{ key: string; list: typeof result.value } | null>(
  null,
);
// Immediate, so the list the server rendered counts too: the first filter
// change after a page load is marked stale like any other.
watch(
  [result, loading],
  ([next, busy]) => {
    if (next && !busy) last.value = { key: filtersKey.value, list: next };
  },
  { immediate: true },
);
const shown = computed(() => result.value ?? last.value?.list ?? null);

/** The list on screen answers other filters than the ones now picked: it stays
 *  (dimmed and marked busy) until the new answer arrives, rather than passing
 *  for it. A longer list for the same filters ("Show more") is not stale. */
const stale = computed(
  () => loading.value && !!last.value && last.value.key !== filtersKey.value,
);

usePageSeo({
  title: "Explore the words",
  description:
    "Search every word NipponDaily has opened and filter by JLPT level, layer of the vocabulary, the process that shaped it and part of speech.",
  path: SECTION_PATHS.explore,
});

/** A few ready-made searches for a reader who arrives with no question yet,
 *  named from the same label tables the filters use. */
const easiest = JLPT_LEVELS[0];
const STARTS: { label: string; filters: ExploreFilters }[] = [
  { label: `JLPT ${easiest}`, filters: { level: [easiest] } },
  {
    label: `${easiest} · ${POS_GROUPS.verb.label}`,
    filters: { level: [easiest], pos: ["verb"] },
  },
  {
    label: `${FREQUENCY_GROUPS.common.label} · ${easiest}`,
    filters: { level: [easiest], frequency: ["common"] },
  },
  {
    label: `${WORD_STRATA.gairaigo.native} ${WORD_STRATA.gairaigo.label}`,
    filters: { stratum: ["gairaigo"] },
  },
  {
    label: WORD_PROCESSES.rendaku.label,
    filters: { process: ["rendaku"] },
  },
  { label: WORD_PROCESSES.wasei.label, filters: { process: ["wasei"] } },
];

/** The query the filters on screen stand for, as last read or written. */
const queryKey = (f: ExploreFilters): string =>
  JSON.stringify(queryFromFilters(f));
let synced = queryKey(filters.value);

// A link to another search (the header's plain /explore) reuses this page, so
// the filters follow the address. A change this page wrote itself is skipped,
// so text still being typed is not overwritten.
watch(
  () => route.query,
  (query) => {
    if (route.path !== SECTION_PATHS.explore) return;
    const next = filtersFromQuery(query);
    if (queryKey(next) === synced) return;
    synced = queryKey(next);
    filters.value = next;
    limit.value = EXPLORE_PAGE_SIZE;
  },
);

const startWith = (next: ExploreFilters): Promise<void> => {
  filters.value = next;
  return apply(next);
};

/** Keeps the filters in the URL, so a search can be shared. */
const apply = async (next: ExploreFilters): Promise<void> => {
  limit.value = EXPLORE_PAGE_SIZE;
  synced = queryKey(next);
  await router.replace({ query: queryFromFilters(next) });
};
</script>
