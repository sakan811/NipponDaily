<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-6xl pt-5 sm:pt-8 sideways:pt-2 pb-16 sm:pb-24 flex-1"
    >
      <!-- What the site is for -->
      <div class="text-center max-w-5xl mx-auto">
        <h1
          class="text-[min(1.75rem,11vw)] sm:upright:text-5xl lg:whitespace-nowrap font-serif font-bold tracking-tight text-balance text-stone-900 dark:text-white leading-tight"
        >
          One JLPT word a day,{{ " " }}
          <span
            class="text-primary-600 dark:text-primary-400 italic font-normal whitespace-nowrap"
            >with its sources.</span
          >
        </h1>
        <p
          data-testid="hero-lede"
          class="mt-2 sideways:mt-0 max-w-3xl mx-auto text-sm sm:upright:text-lg leading-snug text-balance text-stone-700 dark:text-stone-300 font-body-serif"
        >
          Japanese words for the JLPT exam: how each one is read, what it means
          and how it is used, with a source for every fact.
        </p>
      </div>

      <!-- Today's word -->
      <section
        class="mt-4 sm:mt-6 sideways:mt-1 max-w-4xl mx-auto"
        aria-labelledby="today-heading"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5"
        >
          <h2
            id="today-heading"
            class="font-serif font-bold text-lg sm:text-2xl text-stone-900 dark:text-white"
          >
            Today's word<template v-if="payload && !loading"
              ><span class="sr-only">, level</span
              ><span
                data-testid="today-level"
                class="season-chip ml-2.5 align-middle inline-block border border-primary-500 px-2 py-0.5 font-sans text-xs font-semibold text-primary-600 dark:text-primary-400"
                >{{ payload.entry.level }}</span
              ></template
            >
          </h2>

          <!-- The level is in the address, so nothing about the reader is stored. -->
          <nav
            data-testid="level-picker"
            aria-label="Word of the day by JLPT level"
            class="max-sm:w-full font-sans sm:flex sm:items-center sm:gap-2.5"
          >
            <span
              aria-hidden="true"
              class="max-sm:hidden! kicker text-stone-600 dark:text-stone-400"
              >Show a word from</span
            >
            <div class="grid grid-cols-6 sm:flex gap-1 sm:gap-1.5">
              <NuxtLink
                v-for="choice in levelChoices"
                :key="choice.label"
                :to="choice.to"
                :data-testid="`level-${choice.label}`"
                :aria-current="choice.current ? 'page' : undefined"
                :class="[
                  'tap-row inline-flex items-center justify-center min-h-11 sm:min-w-11 px-1 sm:px-2.5 border text-sm font-medium transition-colors season-chip',
                  choice.current
                    ? 'border-primary-500 bg-primary-500 text-on-primary'
                    : 'border-stone-300 dark:border-stone-700 bg-(--canvas) text-stone-700 dark:text-stone-300 hover:border-primary-500',
                ]"
                >{{ choice.label }}</NuxtLink
              >
            </div>
          </nav>
        </div>

        <p
          v-if="payload?.repeated && !loading && !error"
          data-testid="today-repeated"
          class="mt-2 text-sm text-stone-700 dark:text-stone-300"
        >
          Every word here has had its day, so they now come round again from the
          first.
        </p>

        <TrendingFallback
          v-if="error"
          class="mt-3"
          :error="error"
          :loading="loading"
          title="Unable to Load Today's Word"
          @retry="refresh()"
        />

        <!-- A level change keeps the old word until the new one arrives, so the
             card waits for `loading` too: a stale word never sits under the new level. -->
        <NuxtLink
          v-else-if="payload && !loading"
          :to="`/words/${payload.entry.date}`"
          data-testid="today-word"
          class="today-card charm charm--featured group mt-6 sideways:mt-4 grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
        >
          <CharmCord />
          <div
            class="relative flex flex-col items-center justify-center gap-2 sm:gap-4 px-5 pt-5 pb-3 sm:p-8 text-center"
          >
            <span
              lang="ja"
              aria-hidden="true"
              class="pointer-events-none select-none absolute top-5 left-7 font-serif text-xs tracking-[0.25em] text-primary-600/35 dark:text-primary-400/35"
              >学業成就</span
            >
            <span
              data-testid="today-term"
              lang="ja"
              :class="[
                termSize(payload.entry.term),
                'font-serif font-bold text-stone-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-tight break-all',
              ]"
              >{{ payload.entry.term }}</span
            >
            <!-- A word spelled in kana alone is its own reading. -->
            <span
              v-if="payload.entry.kana !== payload.entry.term"
              lang="ja"
              class="text-xl sm:text-3xl font-serif text-primary-600 dark:text-primary-400 leading-tight"
              >{{ payload.entry.kana }}</span
            >
          </div>
          <div
            class="flex flex-col justify-center gap-3 sm:gap-5 px-5 pb-5 sm:p-8 max-md:text-center md:border-l border-dashed border-(--charm-stitch)"
          >
            <p
              data-testid="today-meaning"
              class="text-xl sm:text-3xl leading-snug text-balance text-stone-900 dark:text-stone-100 font-body-serif"
            >
              <JaText :text="payload.entry.meaning" />
            </p>
            <p
              v-if="payload.entry.headline"
              class="text-base sm:text-xl font-serif italic leading-snug text-stone-700 dark:text-stone-300"
            >
              <JaText
                :text="withSubscripts(payload.entry.headline, payload.entry)"
              />
            </p>
            <!-- What the entry records, each only where a source gives it. -->
            <p
              v-if="todayFacts.length"
              data-testid="today-facts"
              class="flex flex-wrap max-md:justify-center gap-x-4 gap-y-1 text-sm text-stone-700 dark:text-stone-300"
            >
              <span v-for="fact in todayFacts" :key="fact"
                ><JaText :text="fact"
              /></span>
            </p>
            <p
              v-if="payload.entry.examples?.[0]"
              data-testid="today-example"
              class="max-md:hidden border-l-2 border-primary-500/50 pl-3 text-stone-700 dark:text-stone-300"
            >
              <span lang="ja" class="block font-serif text-lg">{{
                payload.entry.examples[0].ja
              }}</span>
              <span class="block text-sm">{{
                payload.entry.examples[0].en
              }}</span>
            </p>
            <p
              class="inline-flex max-md:justify-center items-center gap-1.5 text-sm font-medium text-primary-600 dark:text-primary-400"
            >
              Open this word
              <UIcon name="i-heroicons-arrow-right" class="w-4 h-4" />
            </p>
          </div>
        </NuxtLink>

        <div
          v-else
          class="today-card charm charm--featured mt-6 flex flex-col items-center justify-center gap-4 p-6"
          aria-busy="true"
        >
          <CharmCord />
          <p role="status" class="sr-only">Loading…</p>
          <USkeleton class="h-16 w-48" />
          <USkeleton class="h-6 w-28" />
          <USkeleton class="h-6 w-full max-w-sm" />
        </div>

        <!-- Search asks Explore for its answer; nothing is sent or stored here. -->
        <form
          data-testid="front-search"
          role="search"
          aria-label="Search the words"
          class="max-w-2xl mx-auto mt-4 sm:mt-5 flex gap-2 sm:gap-3 [&>input]:min-w-0"
          @submit.prevent="searchWords"
        >
          <SearchField
            id="front-search-q"
            v-model="query"
            name="q"
            label="Search the words"
            testid="front-search-input"
            placeholder="A word or its meaning"
          />
          <UButton
            data-testid="front-search-submit"
            type="submit"
            label="Search"
            color="primary"
            class="min-h-11"
          />
        </form>
        <p
          class="mt-2 flex flex-wrap justify-center gap-x-5 text-sm text-stone-700 dark:text-stone-300"
        >
          <NuxtLink
            :to="exploreLink"
            data-testid="hero-explore-cta"
            class="tap-row py-1 underline underline-offset-4 hover:text-primary-600 dark:hover:text-primary-400"
            >Browse every word</NuxtLink
          >
          <NuxtLink
            :to="learnPath(levelFilter)"
            data-testid="hero-cards-cta"
            class="tap-row py-1 underline underline-offset-4 hover:text-primary-600 dark:hover:text-primary-400"
            >Flashcards</NuxtLink
          >
          <NuxtLink
            :to="SECTION_PATHS.kana"
            data-testid="hero-kana-cta"
            class="tap-row py-1 underline underline-offset-4 hover:text-primary-600 dark:hover:text-primary-400"
            >Start with the kana</NuxtLink
          >
        </p>
        <!-- The card above is one link, so the credit stands outside it. -->
        <PitchCredit
          v-if="payload?.entry.pitch?.length && !loading"
          class="mx-auto mt-4 text-center"
        />
      </section>

      <!-- Longer explanation, below the day's word -->
      <div class="charm mt-14 p-5 sm:p-7 text-center max-w-3xl mx-auto">
        <p
          class="text-base sm:text-lg leading-relaxed text-stone-700 dark:text-stone-300 max-w-2xl mx-auto font-body-serif"
        >
          Every day, a new JLPT {{ JLPT_RANGE }} word, with what its sources
          say: the reading, meaning and pitch accent, example sentences, and the
          kanji it is written with. Where a dictionary records how the word was
          built, that is shown too, quoted and linked. Where the sources are
          silent, the page says so instead of guessing.
        </p>
      </div>

      <!-- How it works -->
      <ol
        data-testid="how-it-works"
        class="mt-10 max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4 text-center font-sans"
        aria-label="How it works"
      >
        <li
          v-for="(step, idx) in howItWorks"
          :key="idx"
          class="charm charm--tile space-y-1 p-4"
        >
          <p class="kicker text-primary-600 dark:text-primary-400">
            {{ step.title }}
          </p>
          <p class="text-sm text-stone-700 dark:text-stone-300">
            {{ step.text }}
          </p>
        </li>
      </ol>

      <!-- A map of the site: each section, and what it holds -->
      <nav
        data-testid="site-map"
        aria-labelledby="site-map-heading"
        class="mt-14 max-w-4xl mx-auto"
      >
        <h2
          id="site-map-heading"
          class="kicker text-center text-stone-600 dark:text-stone-400"
        >
          Find your way around
        </h2>
        <ul class="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <li v-for="section in siteMap" :key="section.to">
            <NuxtLink :to="section.to" class="block h-full no-underline">
              <UPageCard
                class="h-full"
                :title="section.label"
                :description="section.summary"
                :icon="section.icon"
              />
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="rule-double my-12 sm:my-16" />

      <!-- What's in every entry -->
      <section class="space-y-10">
        <div class="text-center max-w-lg mx-auto space-y-3">
          <h2
            class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
          >
            Inside an Entry
          </h2>
          <div class="rule-double max-w-[120px] mx-auto" />
          <p class="text-sm text-stone-700 dark:text-stone-300 font-sans">
            Read one slowly — about as long as a cup of tea. Every entry has the
            basics; the rest appears where the sources record it.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="(part, idx) in entryParts"
            :key="idx"
            :class="[
              'group charm charm--tile flex items-start gap-4 p-5',
              part.wide && 'md:col-span-2',
            ]"
          >
            <span
              class="font-serif text-2xl text-stone-600 dark:text-stone-400 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200 leading-none pt-0.5"
              >{{ String(idx + 1).padStart(2, "0") }}</span
            >
            <div class="space-y-1">
              <h3
                class="text-lg font-serif font-bold text-stone-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200"
              >
                {{ part.title }}
              </h3>
              <p
                class="text-sm leading-relaxed text-stone-700 dark:text-stone-300 font-sans"
              >
                <JaText :text="part.description" />
              </p>
            </div>
          </div>
        </div>
      </section>

      <div class="rule-double my-12 sm:my-16" />

      <!-- Honesty about evidence -->
      <section class="charm space-y-6 p-5 sm:p-8 max-w-2xl mx-auto text-center">
        <h2
          class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
        >
          Where the Claims Come From
        </h2>
        <div class="rule-double max-w-[120px] mx-auto" />
        <p
          class="text-sm sm:text-base leading-relaxed text-stone-700 dark:text-stone-300 font-body-serif"
        >
          Etymology is full of tidy stories that turn out to be wrong, so
          nothing about a word's origin here is written by a person or a model:
          it is quoted from a dated dump of Wiktionary, and the build fails if a
          quote isn't really in it. Readings, meanings and parts of speech come
          from JMdict, and kanji readings from KANJIDIC2. When the sources
          disagree — or nobody knows — the entry says so instead of picking a
          winner. The words are the JLPT {{ JLPT_RANGE }} vocabulary, and a
          section with no source behind it says so instead of guessing. The
          site's colours follow the seasons — {{ seasonsText }} — and the season
          button in the header lets you pick your own. Nothing about you is
          saved on a server, unless you set up the reviews on a copy of your
          own.
        </p>
      </section>

      <div class="rule-double my-12 sm:my-16" />

      <!-- Documentation -->
      <section id="docs" class="space-y-10">
        <div class="text-center max-w-lg mx-auto space-y-3">
          <p class="kicker text-stone-600 dark:text-stone-400">Documentation</p>
          <h2
            class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
          >
            How NipponDaily Works
          </h2>
          <div class="rule-double max-w-[120px] mx-auto" />
          <p class="text-sm text-stone-700 dark:text-stone-300 font-sans">
            NipponDaily is one person's study app, shared as source code for
            anyone to run a copy of. This short book covers it: the idea, how it
            is built, how every entry is made and checked, and how to work on
            it.
          </p>
        </div>

        <ol
          class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto font-serif"
        >
          <li v-for="chapter in DOC_CHAPTERS" :key="chapter.slug">
            <NuxtLink
              :to="docPath(chapter.slug)"
              class="charm charm--tile flex h-full items-baseline gap-3 px-4 py-2 touch:py-3 no-underline hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <span class="kicker text-stone-600 dark:text-stone-400">{{
                chapterNumber(chapter.slug).toString().padStart(2, "0")
              }}</span>
              {{ chapter.title }}
            </NuxtLink>
          </li>
        </ol>
        <p class="text-center">
          <NuxtLink
            :to="SECTION_PATHS.docs"
            class="kicker tap-row text-sm! py-2 text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >Open the book</NuxtLink
          >
        </p>
      </section>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import AppShell from "../components/AppShell.vue";
import CharmCord from "../components/CharmCord.vue";
import PitchCredit from "../components/PitchCredit.vue";
import SearchField from "../components/SearchField.vue";
import TrendingFallback from "../components/TrendingFallback.vue";
import { useRoute, useRouter } from "#app";
import { useNewDay } from "../composables/useNewDay";
import { useDailyWord } from "../composables/useDailyWord";
import { usePageSeo } from "../composables/usePageSeo";
import { markFall, pitchLabelOf } from "../utils/pitch";
import {
  explorePath,
  learnPath,
  shareImagePath,
  wordTitle,
} from "../utils/seo";
import { withSubscripts } from "../utils/subscripts";
import JaText from "../components/JaText.vue";
import { isJlptLevel, JLPT_LEVELS, JLPT_RANGE } from "~~/shared/jlpt";
import { filtersFromQuery } from "~~/shared/explore-query";
import { seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { LICENCES } from "~~/shared/sources";
import { POS_GROUPS, WORD_STRATA, posGroupsOf } from "~~/shared/word-labels";
import { DOC_CHAPTERS, chapterNumber, docPath } from "~~/shared/docs";
import { SECTION_PATHS, SITE_MAP_SECTIONS } from "~~/shared/nav";

const seasonsText = seasonsTextOf();
const route = useRoute();
/** `/?level=N5` shows today's word from that level; any other value is ignored. */
const level = computed(() => {
  const value = route?.query?.level;
  return isJlptLevel(value) ? value : undefined;
});
const { payload, day, loading, error, refresh } = useDailyWord(
  undefined,
  level,
);
useNewDay(refresh, () => day.value);

const levelChoices = computed(() => [
  { label: "All", to: "/", current: !level.value },
  ...JLPT_LEVELS.map((l) => ({
    label: l,
    to: { path: "/", query: { level: l } },
    current: level.value === l,
  })),
]);

/** The level picked, as the Explore and Learn links carry it. */
const levelFilter = computed(() =>
  level.value ? { level: [level.value] } : {},
);
const exploreLink = computed(() =>
  level.value ? explorePath(levelFilter.value) : SECTION_PATHS.explore,
);
const siteMap = computed(() =>
  SITE_MAP_SECTIONS.map((section) => ({
    ...section,
    to:
      section.to === SECTION_PATHS.explore
        ? exploreLink.value
        : section.to === SECTION_PATHS.learn
          ? learnPath(levelFilter.value)
          : section.to,
  })),
);

/** The headword fills its side of the card: the shorter, the larger. */
const termSize = (term: string): string => {
  const n = [...term].length;
  if (n <= 2) return "text-7xl md:text-9xl";
  if (n <= 3) return "text-6xl md:text-8xl";
  if (n <= 5) return "text-5xl md:text-6xl";
  return "text-4xl md:text-5xl";
};

/** Today's word in a line of facts, each only where its entry records one. */
const todayFacts = computed(() => {
  const e = payload.value?.entry;
  if (!e) return [];
  const accent = e.pitch?.[0];
  return [
    ...posGroupsOf(e.pos)
      .filter((g) => g !== "unstated" && g !== "other")
      .map((g) => POS_GROUPS[g].label),
    ...(e.stratum
      ? [`${WORD_STRATA[e.stratum].native} ${WORD_STRATA[e.stratum].label}`]
      : []),
    ...(accent === undefined
      ? []
      : [`Pitch ${markFall(e.kana, accent)} ${pitchLabelOf(e.kana, accent)}`]),
  ];
});

const router = useRouter();
const query = ref("");

/** Sends the reader to Explore's answer for the text; nothing is fetched or kept here. */
const searchWords = (): void => {
  const { q } = filtersFromQuery({ q: query.value });
  if (q) void router.push(explorePath({ q }));
};

usePageSeo({
  title: "One JLPT word a day, with its sources",
  description: () =>
    payload.value
      ? `Today: ${wordTitle(payload.value.entry)}. NipponDaily is a web app of linguistic data on JLPT words: reading, meaning, pitch accent and examples and, where the sources record it, parts, layer and origin, quoted from Wiktionary.`
      : "NipponDaily is a web app of linguistic data on JLPT words: reading, meaning, pitch accent and examples and, where the sources record it, parts, layer and origin, quoted from Wiktionary.",
  path: "/",
  // The word shown is always one whose day has opened.
  image: () =>
    payload.value ? shareImagePath(payload.value.entry.date) : undefined,
  imageAlt: () => (payload.value ? wordTitle(payload.value.entry) : undefined),
});

const howItWorks = [
  {
    title: "1 · Today's word",
    text: "The front page opens one word, new every day at midnight in Japan. Today's is above.",
  },
  {
    title: "2 · Read what is known",
    text: "Open it to see its reading, pitch and examples and, where the sources record it, its parts and origin.",
  },
  {
    title: "3 · Explore the rest",
    text: "Search and filter every word that has opened, or browse its patterns, parts and kanji. Once all have had a day, the front page goes round again.",
  },
];

const entryParts = [
  {
    title: "The Basics",
    wide: true,
    description:
      "On every word: its reading, meaning, JLPT level and part of speech, from JMdict. Where the sources have them, a pitch accent, example sentences from Tatoeba and the kanji it is written with. The rest of the entry is shown only where a source records it.",
  },
  {
    title: "Taken Apart",
    description:
      "Where recorded, the word split into its parts, each with its reading and the meaning Wiktionary gives it — shown only when the source's own split spells the word and joins to its reading. If it doesn't, no split is shown.",
  },
  {
    title: "Which Layer",
    description:
      "Native 和語, Sino-Japanese 漢語, loanword 外来語 or a hybrid: the layer of the vocabulary a word belongs to, where its kanji's KANJIDIC2 readings or JMdict's loan source establish it.",
  },
  {
    title: "The Process",
    description:
      "Compounding, rendaku, clipping, ateji, borrowing, sound change: where an entry's Wiktionary text or JMdict mentions one, it is named and defined.",
  },
  {
    title: "The Story",
    description:
      "Where Wiktionary has an Etymology section for this reading, the word's origin in its own words, quoted verbatim and never paraphrased.",
  },
  {
    title: "What's Not Settled",
    description:
      "Wherever Wiktionary hedges (“probably”, “unknown”, “alternatively”), the line is quoted as it stands and flagged “Not settled”, never turned into a confident guess.",
  },
  {
    title: "The Evidence",
    description: `The exact Wiktionary lines behind each claim, taken from one dated dump, with a link to the page and its ${LICENCES.ccBySa4.name} license.`,
  },
];
</script>
