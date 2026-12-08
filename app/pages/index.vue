<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto px-4 max-w-6xl py-16 sm:py-24 flex-1"
    >
      <!-- Hero -->
      <div class="text-center max-w-3xl mx-auto space-y-6">
        <p class="kicker text-primary-600 dark:text-primary-400">
          Linguistic Data on JLPT Words
        </p>

        <h1
          class="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight text-stone-900 dark:text-white leading-tight"
        >
          The data behind{{ " " }}<br class="hidden sm:inline" />
          <span
            class="text-primary-600 dark:text-primary-400 italic font-normal"
            >every JLPT word.</span
          >
        </h1>
      </div>

      <!-- Today's word -->
      <section class="mt-14 max-w-3xl mx-auto" aria-labelledby="today-heading">
        <h2 id="today-heading" class="sr-only">Today's word</h2>

        <TrendingFallback
          v-if="error"
          :error="error"
          :loading="loading"
          title="Unable to Load Today's Word"
          @retry="refresh()"
        />

        <!-- A level change keeps the old word until the new one arrives, so the
             card waits for `loading` too: a stale word never sits under the new level. -->
        <template v-else-if="payload && !loading">
          <NuxtLink
            :to="`/words/${payload.entry.date}`"
            data-testid="today-word"
            class="group season-box block border border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-900/60 p-6 sm:p-8 hover:border-primary-500 transition-colors"
          >
            <p
              v-if="payload.lap > 1"
              data-testid="today-lap"
              class="kicker text-primary-600 dark:text-primary-400"
            >
              {{ payload.entry.level }} · Lap {{ payload.lap }} (<span lang="ja"
                >周</span
              >)
            </p>
            <p v-else class="kicker text-primary-600 dark:text-primary-400">
              {{ payload.entry.level }}
            </p>
            <div class="mt-3 flex flex-wrap items-end gap-x-5 gap-y-1">
              <span
                data-testid="today-term"
                lang="ja"
                class="text-5xl sm:text-6xl font-serif font-bold text-stone-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-none"
                >{{ payload.entry.term }}</span
              >
              <span
                lang="ja"
                class="text-xl sm:text-2xl font-serif text-primary-600 dark:text-primary-400 pb-0.5"
                >{{ payload.entry.kana }}</span
              >
            </div>
            <p class="mt-2 text-stone-600 dark:text-stone-400 font-body-serif">
              {{ payload.entry.meaning }}
            </p>
            <p
              v-if="payload.entry.headline"
              class="mt-4 text-lg sm:text-xl font-serif italic leading-snug text-stone-800 dark:text-stone-200"
            >
              <JaText :text="payload.entry.headline" />
            </p>
            <p
              class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 dark:text-primary-400"
            >
              Read how it's built
              <UIcon name="i-heroicons-arrow-right" class="w-4 h-4" />
            </p>
          </NuxtLink>
          <p
            v-if="payload.lap > 1"
            data-testid="today-lap-help"
            class="hint mt-2"
          >
            Every word has had its day, so the front page has started again from
            the first.
            <NuxtLink
              to="/docs/reading#lap"
              class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
              >What a lap is</NuxtLink
            >
          </p>
        </template>

        <div v-else class="space-y-3" aria-busy="true">
          <USkeleton class="h-4 w-40" />
          <USkeleton class="h-16 w-64" />
          <USkeleton class="h-6 w-full" />
        </div>

        <!-- The level is in the address, so nothing about the reader is stored. -->
        <nav
          data-testid="level-picker"
          aria-label="Word of the day by JLPT level"
          class="mt-6 flex flex-wrap items-center justify-center gap-2 font-sans"
        >
          <span class="kicker text-stone-600 dark:text-stone-400"
            >At my level</span
          >
          <NuxtLink
            v-for="choice in levelChoices"
            :key="choice.label"
            :to="choice.to"
            :data-testid="`level-${choice.label}`"
            :aria-current="choice.current ? 'true' : undefined"
            :class="[
              'tap-row inline-flex items-center justify-center min-h-11 min-w-11 px-3 border text-sm font-medium transition-colors',
              choice.current
                ? 'border-primary-500 bg-primary-500 text-on-primary'
                : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-primary-500',
            ]"
            >{{ choice.label }}</NuxtLink
          >
        </nav>

        <div class="flex flex-wrap gap-4 justify-center pt-8">
          <UButton
            data-testid="hero-explore-cta"
            label="Explore the Words"
            :to="SECTION_PATHS.explore"
            color="primary"
            size="lg"
            icon="i-heroicons-arrow-right"
            trailing
            class="px-6 py-3 font-medium tracking-wide"
          />
          <UButton
            data-testid="hero-kana-cta"
            label="Browse the Kana"
            :to="SECTION_PATHS.kana"
            color="gray"
            variant="outline"
            size="lg"
            class="px-6 py-3 font-medium tracking-wide"
          />
        </div>

        <!-- Search asks Explore for its answer; nothing is sent or stored here. -->
        <form
          data-testid="front-search"
          role="search"
          aria-label="Search the words"
          class="max-w-xl mx-auto pt-8 flex flex-col sm:flex-row gap-3"
          @submit.prevent="searchWords"
        >
          <SearchField
            id="front-search-q"
            v-model="query"
            name="q"
            label="Search the words"
            testid="front-search-input"
            placeholder="A word, its reading (kana or romaji) or its meaning"
          />
          <UButton
            data-testid="front-search-submit"
            type="submit"
            label="Search"
            color="primary"
            variant="outline"
            class="min-h-11"
          />
        </form>
      </section>

      <!-- Longer explanation, below the day's word -->
      <div class="mt-14 text-center max-w-3xl mx-auto">
        <p
          class="text-base sm:text-lg leading-relaxed text-stone-600 dark:text-stone-400 max-w-2xl mx-auto font-body-serif"
        >
          NipponDaily is a web app of linguistic data on the JLPT
          {{ JLPT_RANGE }} words, to browse a little each day. Every word shows
          what its sources say: the reading, meaning and pitch accent, example
          sentences, and the kanji it is written with. Where a dictionary
          records how the word was built, such as its parts, its layer of the
          vocabulary and the sound changes behind it, that is shown too, quoted
          and linked. Where the sources are silent, the page says so instead of
          guessing.
        </p>
      </div>

      <!-- How it works -->
      <ol
        data-testid="how-it-works"
        class="mt-10 max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4 text-center font-sans"
        aria-label="How it works"
      >
        <li v-for="(step, idx) in howItWorks" :key="idx" class="space-y-1">
          <p class="kicker text-primary-600 dark:text-primary-400">
            {{ step.title }}
          </p>
          <p class="text-sm text-stone-600 dark:text-stone-400">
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
          <li v-for="section in SITE_MAP_SECTIONS" :key="section.to">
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

      <div class="rule-double my-16 sm:my-24" />

      <!-- What's in every entry -->
      <section class="space-y-10">
        <div class="text-center max-w-lg mx-auto space-y-3">
          <h2
            class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
          >
            Inside an Entry
          </h2>
          <div class="rule-double max-w-[120px] mx-auto" />
          <p class="text-sm text-stone-600 dark:text-stone-400 font-sans">
            Read one slowly — about as long as a cup of tea. Every entry has the
            basics; the rest appears where the sources record it.
          </p>
        </div>

        <!-- Season-shaped tiles (petal / pebble / cut-leaf / ice) — see
             .season-box in tailwind.css. -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="(part, idx) in entryParts"
            :key="idx"
            :class="[
              'group season-box flex items-start gap-4 p-5 border border-stone-200 dark:border-stone-800 bg-white/70 dark:bg-stone-900/50 hover:border-primary-500/40 transition-colors duration-200',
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
                class="text-xs leading-relaxed text-stone-600 dark:text-stone-400 font-sans"
              >
                <JaText :text="part.description" />
              </p>
            </div>
          </div>
        </div>
      </section>

      <div class="rule-double my-16 sm:my-24" />

      <!-- Honesty about evidence -->
      <section class="space-y-6 max-w-2xl mx-auto text-center">
        <h2
          class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
        >
          Where the Claims Come From
        </h2>
        <div class="rule-double max-w-[120px] mx-auto" />
        <p
          class="text-sm sm:text-base leading-relaxed text-stone-600 dark:text-stone-400 font-body-serif"
        >
          Etymology is full of tidy stories that turn out to be wrong, so
          nothing about a word's origin here is written by a person or a model:
          it is quoted from a dated dump of Wiktionary, and the build fails if a
          quote isn't really in it. Readings, meanings and parts of speech come
          from JMdict, and kanji readings from KANJIDIC2. When the sources
          disagree — or nobody knows — the entry says so instead of picking a
          winner. The words are the JLPT {{ JLPT_RANGE }} vocabulary, and a
          section with no source behind it says so instead of guessing. The
          site's colors and shapes follow the seasons — {{ seasonsText }} — and
          the season button in the header lets you pick your own. Nothing about
          you is sent or saved on a server.
        </p>
      </section>

      <div class="rule-double my-16 sm:my-24" />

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
          <p class="text-sm text-stone-600 dark:text-stone-400 font-sans">
            A short book on everything behind the front page: the idea, how the
            site is built, how every entry is made and checked, and how to work
            on it.
          </p>
        </div>

        <ol
          class="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-2 max-w-2xl mx-auto font-serif"
        >
          <li v-for="chapter in DOC_CHAPTERS" :key="chapter.slug">
            <NuxtLink
              :to="docPath(chapter.slug)"
              class="flex items-baseline gap-3 py-1 touch:py-3 no-underline hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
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
import SearchField from "../components/SearchField.vue";
import TrendingFallback from "../components/TrendingFallback.vue";
import { useRoute, useRouter } from "#app";
import { useDailyWord } from "../composables/useDailyWord";
import { usePageSeo } from "../composables/usePageSeo";
import { explorePath, shareImagePath, wordTitle } from "../utils/seo";
import JaText from "../components/JaText.vue";
import { isJlptLevel, JLPT_LEVELS, JLPT_RANGE } from "~~/shared/jlpt";
import { filtersFromQuery } from "~~/shared/explore-query";
import { seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { LICENCES } from "~~/shared/sources";
import { DOC_CHAPTERS, chapterNumber, docPath } from "~~/shared/docs";
import { SECTION_PATHS, SITE_MAP_SECTIONS } from "~~/shared/nav";

const seasonsText = seasonsTextOf();
const route = useRoute();
/** `/?level=N5` shows today's word from that level; any other value is ignored. */
const level = computed(() => {
  const value = route?.query?.level;
  return isJlptLevel(value) ? value : undefined;
});
const { payload, loading, error, refresh } = useDailyWord(undefined, level);

const levelChoices = computed(() => [
  { label: "All", to: "/", current: !level.value },
  ...JLPT_LEVELS.map((l) => ({
    label: l,
    to: { path: "/", query: { level: l } },
    current: level.value === l,
  })),
]);

const router = useRouter();
const query = ref("");

/** Sends the reader to Explore's answer for the text; nothing is fetched or kept here. */
const searchWords = (): void => {
  const { q } = filtersFromQuery({ q: query.value });
  if (q) void router.push(explorePath({ q }));
};

usePageSeo({
  title: "Linguistic data on JLPT words, with its sources",
  description: () =>
    payload.value
      ? `Today: ${wordTitle(payload.value.entry)}. NipponDaily is a web app of linguistic data on JLPT words: reading, meaning, pitch accent and examples and, where the sources record it, parts, layer and origin, quoted from Wiktionary.`
      : "NipponDaily is a web app of linguistic data on JLPT words: reading, meaning, pitch accent and examples and, where the sources record it, parts, layer and origin, quoted from Wiktionary.",
  path: "/",
  // The word shown may be on a later lap, but its own day has always opened.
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
