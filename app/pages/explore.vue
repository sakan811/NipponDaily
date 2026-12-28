<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl xl:max-w-6xl py-8 sm:py-10 flex-1"
    >
      <header class="max-w-2xl space-y-1.5" data-testid="explore-intro">
        <p class="kicker text-primary-600 dark:text-primary-400">Explore</p>
        <h1
          ref="heading"
          tabindex="-1"
          class="text-3xl sm:text-4xl font-serif font-bold tracking-tight text-stone-900 dark:text-white leading-tight"
        >
          Find words by how they're built
        </h1>
        <p
          v-if="!anyActive"
          class="text-base leading-relaxed text-stone-600 dark:text-stone-400 font-body-serif"
        >
          Search every word that has opened, then narrow by level, layer,
          process or part of speech.
        </p>
      </header>

      <WordFilters
        ref="filtersPanel"
        v-model="filters"
        class="mt-4"
        :facets="shown?.facets"
        @update:model-value="apply"
      />

      <p
        v-if="ignoredFilters.length"
        role="status"
        data-testid="explore-ignored"
        class="mt-3 text-sm text-stone-700 dark:text-stone-300"
      >
        Left out of this link, because the page has no such choice:
        {{ ignoredFilters.join(", ") }}.
      </p>

      <div
        v-if="!anyActive"
        role="group"
        aria-label="Places to start"
        data-testid="explore-starts"
        class="mt-3 flex flex-wrap items-center gap-2 text-sm"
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

      <TrendingFallback
        v-if="error"
        class="mt-6"
        :error="error"
        :loading="loading"
        title="Unable to Load the Words"
        @retry="refresh()"
      />

      <section
        v-else-if="shown"
        class="mt-5 space-y-4 transition-opacity"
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
              <strong class="font-medium text-stone-900 dark:text-white"
                >{{ formatCount(shown.count) }}
                {{ wordNoun(shown.count) }}</strong
              >
              <span v-if="shown.count !== shown.total" class="text-xs">
                of {{ formatCount(shown.total) }} open</span
              >
            </template>
          </p>
          <NuxtLink
            v-if="shown.words.length && !stale"
            :to="learnPath(filters)"
            data-testid="explore-learn"
            class="tap-row text-sm underline text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400"
            >Practise these words as flashcards</NuxtLink
          >
        </div>

        <ul
          v-if="shown.words.length"
          data-testid="explore-results"
          class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          <li v-for="w in shown.words" :key="w.date">
            <NuxtLink
              :to="`/words/${w.date}`"
              data-testid="explore-word"
              class="charm charm--tile block h-full px-4 py-3"
            >
              <span
                class="flex flex-wrap items-baseline justify-between gap-x-3"
              >
                <span
                  lang="ja"
                  class="text-2xl font-serif font-bold text-stone-900 dark:text-white break-all"
                  >{{ w.term }}</span
                >
                <span
                  class="flex flex-wrap items-center gap-x-1.5 text-xs text-stone-600 dark:text-stone-400"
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
            @click="showMore"
          >
            Show more
          </UButton>
          <span
            ref="shownNote"
            role="status"
            tabindex="-1"
            data-testid="explore-shown"
            class="text-xs text-stone-600 dark:text-stone-400"
          >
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
          class="charm p-5 text-stone-600 dark:text-stone-400 font-body-serif"
        >
          <template v-if="textOnly">
            No open word matches “<span class="wrap-anywhere">{{
              shown.filters.q
            }}</span
            >”. Try its reading in kana, or its meaning in English, and check
            the spelling.
          </template>
          <template v-else>
            No word that has opened matches all of those. Remove a filter to
            widen the search.
          </template>
        </p>
        <ClearFiltersButton
          v-if="anyActive && !shown.words.length"
          data-testid="explore-empty-clear"
          @click="filtersPanel?.clear()"
        />

        <p class="pt-6 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
          Only words that have opened are searched. A layer is shown only when
          the spelling, KANJIDIC2, JMdict or the quoted text tells us which it
          is. The other words are under “Not stated”. Each part of speech here
          is a group of JMdict's tags. Pick one to see what it covers. A word
          can be in more than one group.
        </p>
      </section>

      <div v-else class="mt-6 space-y-3" aria-busy="true">
        <p role="status" class="sr-only">Loading…</p>
        <USkeleton class="h-6 w-32" />
        <USkeleton class="h-48 w-full" />
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import { nothingFocused } from "../utils/keys";
import { CHIP, CHIP_OFF } from "../utils/chip";
import AppShell from "../components/AppShell.vue";
import { computed, nextTick, onMounted, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "#app";
import TrendingFallback from "../components/TrendingFallback.vue";
import ClearFiltersButton from "../components/ClearFiltersButton.vue";
import WordFilters from "../components/WordFilters.vue";
import {
  keepsScroll,
  rememberExplorePath,
  useExplore,
} from "../composables/useExplore";
import { usePageSeo } from "../composables/usePageSeo";
import { STRATUM_DOT } from "../utils/stratum";
import { explorePath, learnPath } from "../utils/seo";
import {
  EXPLORE_QUERY_KEYS,
  activeFilterKeys,
  filtersFromQuery,
  queryFromFilters,
} from "~~/shared/explore-query";
import { formatCount, wordNoun } from "~~/shared/count";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  EXPLORE_SORT_IDS,
  FREQUENCY_GROUPS,
  POS_GROUPS,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import JaText from "../components/JaText.vue";
import type { ExploreFilters } from "~~/types/index";

const route = useRoute();
const router = useRouter();

definePageMeta({
  // Back to a scrolled list keeps the reader's place (the page restores it
  // once the cards have rendered); any other arrival starts at the top.
  scrollToTop: () => !keepsScroll(),
});

const filters = ref<ExploreFilters>(filtersFromQuery(route.query));
/** Any filter or search text in the URL. It comes from the address, so the
 *  server render already leaves out the intro and the starting points, and
 *  nothing shifts after hydration. */
const anyActive = computed(() => activeFilterKeys(filters.value).length > 0);
/** What the address asked for that the page could not use (a level that does
 *  not exist, say), as `key=value`, so a hand-edited or stale link says what
 *  was left out instead of silently showing something else. */
const ignoredFilters = computed(() => {
  const used = queryFromFilters(filters.value);
  return EXPLORE_QUERY_KEYS.filter((key) => {
    const asked = route.query[key];
    if (asked === undefined || asked === "") return false;
    // A sort the page does not offer; a valid one may match the default and so
    // not be written back, which is not a drop.
    if (key === "sort")
      return !EXPLORE_SORT_IDS.some((id) => id === String(asked));
    return key !== "match" && used[key] === undefined;
  }).map((key) => `${key}=${[route.query[key]].flat().join(",")}`);
});
const filtersPanel = ref<InstanceType<typeof WordFilters> | null>(null);

/** How many matches are listed; "Show more" raises it, a new filter resets it. */
const limit = ref(EXPLORE_PAGE_SIZE);

/** The filters as one comparable value that does not depend on the order the
 *  keys were set in: which search a saved place belongs to. */
const placeKey = (f: ExploreFilters): string =>
  JSON.stringify(Object.entries(queryFromFilters(f)).sort());

/** The reader's place in this list, kept in the history entry (not in storage)
 *  so Back to it finds the same number of cards at the same scroll. */
interface Place {
  key: string;
  limit: number;
  y?: number;
}
const savePlace = (more: Partial<Place> = {}): void => {
  if (typeof window === "undefined") return;
  window.history.replaceState(
    {
      ...window.history.state,
      explore: { key: placeKey(filters.value), limit: limit.value, ...more },
    },
    "",
  );
};
const savedPlace = (): Place | null => {
  if (typeof window === "undefined") return null;
  const place = (window.history.state as { explore?: Place } | null)?.explore;
  return place?.key === placeKey(filters.value) ? place : null;
};
watch(limit, () => savePlace());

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

/** The words answered a search with text and nothing else, so the way out is
 *  the text, not a filter. */
const textOnly = computed(() => {
  const answered = shown.value?.filters;
  return !!answered?.q && activeFilterKeys(answered).length === 1;
});

// Back finds the list as it was left: as many cards as were showing, scrolled
// to where the reader was, once those cards are on the page.
let pendingY: number | null = null;
const restoreScroll = (): void => {
  const list = shown.value;
  if (
    pendingY === null ||
    loading.value ||
    !list ||
    list.words.length < Math.min(list.count, limit.value)
  )
    return;
  const top = pendingY;
  pendingY = null;
  void nextTick(() =>
    requestAnimationFrame(() =>
      window.scrollTo({ left: 0, top, behavior: "instant" }),
    ),
  );
};
watch([shown, loading], restoreScroll);

/** Show more can leave the page (cap reached) or disable itself while it
 *  loads, so focus moves to the count instead of dropping to the body. */
const shownNote = ref<HTMLElement | null>(null);
let focusAfterMore = false;
const showMore = (): void => {
  focusAfterMore = true;
  limit.value = Math.min(limit.value + EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT);
};
watch([shown, loading], async () => {
  if (loading.value || !focusAfterMore) return;
  focusAfterMore = false;
  await nextTick();
  const active = document.activeElement as HTMLButtonElement | null;
  if (nothingFocused() || active?.disabled)
    shownNote.value?.focus({ preventScroll: true });
});
onMounted(() => {
  const place = savedPlace();
  if (!place) return;
  if (place.y && place.y > 0) pendingY = place.y;
  if (place.limit > limit.value)
    limit.value = Math.min(place.limit, MAX_EXPLORE_LIMIT);
  restoreScroll();
});
onBeforeRouteLeave((to) => {
  savePlace({ y: window.scrollY });
  // A word opened from these results leads back to them, not to a plain Explore.
  if (to.path.startsWith("/words/"))
    rememberExplorePath(explorePath(filters.value).replace(/\?$/, ""));
});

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

/** The shortcut row leaves the page once a filter is on, so focus moves to
 *  the heading instead of dropping to the document body. */
const heading = ref<HTMLElement | null>(null);
const startWith = async (next: ExploreFilters): Promise<void> => {
  filters.value = next;
  await apply(next);
  await nextTick();
  heading.value?.focus({ preventScroll: true });
};

/** Keeps the filters in the URL, so a search can be shared. */
const apply = async (next: ExploreFilters): Promise<void> => {
  limit.value = EXPLORE_PAGE_SIZE;
  synced = queryKey(next);
  await router.replace({ query: queryFromFilters(next) });
};
</script>
