<template>
  <AppShell>
    <main
      id="main"
      class="relative z-10 container mx-auto px-4 max-w-5xl py-16 flex-1"
    >
      <div class="max-w-2xl space-y-4">
        <p class="kicker text-primary-600 dark:text-primary-400">Explore</p>
        <h1
          class="text-4xl sm:text-5xl font-serif font-bold tracking-tight text-stone-900 dark:text-white leading-tight"
        >
          Find words by how they're built
        </h1>
        <div class="rule-double max-w-[120px]" />
        <p
          class="text-base sm:text-lg leading-relaxed text-stone-600 dark:text-stone-400 font-body-serif"
        >
          Search every word that has opened, then narrow by JLPT level, layer of
          the vocabulary, the process that shaped it or part of speech. Pick as
          many options as you like in each group. Each option shows how many
          words it would leave.
        </p>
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

      <section v-else-if="shown" class="mt-10 space-y-4">
        <p
          data-testid="explore-count"
          aria-live="polite"
          class="text-sm text-stone-600 dark:text-stone-400"
        >
          {{ shown.count }} of {{ shown.total }}
          {{ wordNoun(shown.total) }}
        </p>

        <ul
          v-if="shown.words.length"
          data-testid="explore-results"
          class="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <li v-for="w in shown.words" :key="w.date">
            <NuxtLink
              :to="`/words/${w.date}`"
              data-testid="explore-word"
              class="season-box block h-full border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/50 px-4 py-3 hover:border-primary-500 transition-colors"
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
              <span
                class="mt-1 block text-xs text-stone-600 dark:text-stone-400"
                >{{ formatLongDate(w.date) }}</span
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
        <USkeleton class="h-6 w-32" />
        <USkeleton class="h-48 w-full" />
      </div>
    </main>
  </AppShell>
</template>

<script setup lang="ts">
import AppShell from "../components/AppShell.vue";
import { computed, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "#app";
import TrendingFallback from "../components/TrendingFallback.vue";
import ClearFiltersButton from "../components/ClearFiltersButton.vue";
import WordFilters from "../components/WordFilters.vue";
import { useExplore } from "../composables/useExplore";
import { usePageSeo } from "../composables/usePageSeo";
import { formatLongDate } from "../utils/date";
import { STRATUM_DOT } from "../utils/stratum";
import {
  activeFilterKeys,
  filtersFromQuery,
  queryFromFilters,
} from "~~/shared/explore-query";
import { wordNoun } from "~~/shared/count";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { WORD_STRATA } from "~~/shared/word-labels";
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

/** The last list that arrived, kept while a longer one loads so the button
 *  and the page below it do not jump. */
const last = shallowRef<typeof result.value>(null);
watch(result, (next) => {
  if (next) last.value = next;
});
const shown = computed(() => result.value ?? last.value);

usePageSeo({
  title: "Explore the words",
  description:
    "Search every word NipponDaily has opened and filter by JLPT level, layer of the vocabulary, the process that shaped it and part of speech.",
  path: "/explore",
});

/** Keeps the filters in the URL, so a search can be shared. */
const apply = async (next: ExploreFilters): Promise<void> => {
  limit.value = EXPLORE_PAGE_SIZE;
  await router.replace({ query: queryFromFilters(next) });
};
</script>
