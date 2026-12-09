<template>
  <AppShell>
    <div class="relative z-10 container mx-auto px-4 max-w-3xl py-16 flex-1">
      <PageHero kicker="Learn" title="Flashcards of the open words">
        Pick a level and a side to face up, say the answer to yourself, then
        turn the card to check. The cards are the words that have opened, with
        the reading and meaning their sources give.
      </PageHero>

      <!-- The level is in the address, so nothing about the reader is stored. -->
      <nav
        data-testid="learn-levels"
        aria-label="Cards by JLPT level"
        class="mt-8 flex flex-wrap items-center gap-2 text-sm"
      >
        <span class="kicker mr-1 text-stone-600 dark:text-stone-400"
          >Level</span
        >
        <NuxtLink
          v-for="choice in levelChoices"
          :key="choice.label"
          :to="choice.to"
          :data-testid="`learn-level-${choice.label}`"
          :aria-current="choice.current ? 'page' : undefined"
          :class="[
            CHIP,
            'touch:min-w-11 justify-center',
            choice.current ? CHIP_ON : CHIP_OFF,
          ]"
          >{{ choice.label }}</NuxtLink
        >
      </nav>

      <div
        role="group"
        aria-label="Which side faces up"
        data-testid="learn-modes"
        class="mt-4 flex flex-wrap items-center gap-2 text-sm"
      >
        <span class="kicker mr-1 text-stone-600 dark:text-stone-400"
          >Face up</span
        >
        <button
          v-for="m in LEARN_MODES"
          :key="m.id"
          type="button"
          :data-testid="`learn-mode-${m.id}`"
          :aria-pressed="mode === m.id"
          :class="[CHIP, mode === m.id ? CHIP_ON : CHIP_OFF]"
          @click="setMode(m.id)"
        >
          {{ m.label }}
        </button>
      </div>

      <p
        data-testid="learn-help"
        class="text-sm text-stone-600 dark:text-stone-400 mt-4"
      >
        Nothing is saved: no score and no progress. Leave the page and the deck
        starts again.
      </p>
      <p
        v-if="fromExplore"
        data-testid="learn-filters"
        class="text-sm text-stone-600 dark:text-stone-400 mt-1"
      >
        This deck keeps the other filters you picked in Explore.
        <NuxtLink
          :to="explorePath(filters)"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >See these words in Explore</NuxtLink
        >
      </p>

      <TrendingFallback
        v-if="error"
        class="mt-10"
        :error="error"
        :loading="loading"
        title="Unable to Load the Cards"
        @retry="refresh()"
      />

      <!-- A level change waits for its own words, so no card from the old
           level sits under the new one. -->
      <PageSkeleton v-else-if="!result || loading" />

      <div
        v-else-if="!deck.length"
        data-testid="learn-empty"
        class="mt-10 space-y-3 font-body-serif text-stone-600 dark:text-stone-400"
      >
        <p>
          No word that has opened is in this deck yet. Try another level, or
          every level.
        </p>
        <NuxtLink
          :to="SECTION_PATHS.learn"
          data-testid="learn-empty-all"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >Use every word</NuxtLink
        >
      </div>

      <section
        v-else-if="card"
        data-testid="learn-deck"
        aria-label="Flashcards"
        class="mt-10 space-y-4"
        @keydown.left.exact.prevent="step(-1)"
        @keydown.right.exact.prevent="step(1)"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p
            data-testid="learn-position"
            aria-live="polite"
            class="text-sm text-stone-600 dark:text-stone-400"
          >
            Card {{ position + 1 }} of {{ deck.length }}
          </p>
          <p
            v-if="result.count > words.length"
            data-testid="learn-first"
            class="text-sm text-stone-600 dark:text-stone-400"
          >
            The first {{ words.length }} of {{ result.count }} words.
            <template v-if="!filters.level?.length"
              >Pick a level for a smaller deck.</template
            >
          </p>
        </div>

        <div
          data-testid="learn-card"
          class="season-box season-surface px-5 py-8 sm:px-10 sm:py-12 min-h-64 flex flex-col items-center justify-center gap-4 text-center"
        >
          <p class="kicker text-stone-600 dark:text-stone-400">
            {{ promptLabel }}
          </p>
          <p
            v-if="mode === 'meaning'"
            data-testid="learn-prompt"
            class="text-2xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words max-w-full"
          >
            <JaText :text="card.meaning" />
          </p>
          <p
            v-else
            data-testid="learn-prompt"
            lang="ja"
            class="term-title text-5xl sm:text-6xl leading-tight break-all max-w-full"
          >
            {{ mode === "reading" ? card.kana : card.term }}
          </p>

          <div
            id="learn-answer"
            aria-live="polite"
            class="w-full flex flex-col items-center gap-2"
          >
            <dl
              v-if="revealed"
              data-testid="learn-answer"
              class="card-reveal w-full border-t border-stone-200 dark:border-stone-800 pt-4 grid grid-cols-1 sm:grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-left max-w-md"
            >
              <dt class="kicker text-stone-600 dark:text-stone-400 sm:pt-1.5">
                Word
              </dt>
              <dd
                data-testid="learn-term"
                lang="ja"
                class="text-2xl font-serif text-stone-900 dark:text-white break-all mb-2 sm:mb-0"
              >
                {{ card.term }}
              </dd>
              <dt class="kicker text-stone-600 dark:text-stone-400 sm:pt-1">
                Reading
              </dt>
              <dd
                data-testid="learn-kana"
                lang="ja"
                class="text-xl font-serif text-primary-600 dark:text-primary-400 break-all mb-2 sm:mb-0"
              >
                {{ card.kana }}
              </dd>
              <dt class="kicker text-stone-600 dark:text-stone-400 sm:pt-1">
                Meaning
              </dt>
              <dd
                data-testid="learn-meaning"
                class="text-lg font-body-serif text-stone-800 dark:text-stone-200 break-words mb-2 sm:mb-0"
              >
                <JaText :text="card.meaning" />
              </dd>
              <dt class="kicker text-stone-600 dark:text-stone-400 sm:pt-0.5">
                Level
              </dt>
              <dd
                data-testid="learn-word-level"
                class="text-sm text-stone-800 dark:text-stone-200"
              >
                JLPT {{ card.level }}
              </dd>
            </dl>
            <NuxtLink
              v-if="revealed"
              :to="`/words/${card.date}`"
              data-testid="learn-word-link"
              class="hint tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
              >Open the word's page</NuxtLink
            >
          </div>

          <!-- One button that stays mounted, so focus stays on it. -->
          <UButton
            data-testid="learn-reveal"
            class="tap-target"
            :variant="revealed ? 'outline' : 'solid'"
            :color="revealed ? 'neutral' : 'primary'"
            size="md"
            aria-controls="learn-answer"
            :aria-expanded="revealed ? 'true' : 'false'"
            @click="revealed = !revealed"
          >
            {{ revealed ? "Hide the answer" : "Show the answer" }}
          </UButton>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <UButton
              data-testid="learn-prev"
              class="tap-target"
              color="neutral"
              variant="outline"
              icon="i-heroicons-arrow-left"
              @click="step(-1)"
            >
              Previous
            </UButton>
            <UButton
              data-testid="learn-next"
              class="tap-target"
              color="neutral"
              variant="outline"
              icon="i-heroicons-arrow-right"
              trailing
              @click="step(1)"
            >
              Next
            </UButton>
          </div>
          <UButton
            data-testid="learn-shuffle"
            class="tap-target"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-arrows-right-left"
            @click="shuffle()"
          >
            Shuffle
          </UButton>
        </div>
        <p class="text-sm text-stone-600 dark:text-stone-400">
          The arrow keys move between cards while focus is in the deck. After
          the last card comes the first again.
        </p>
      </section>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import JaText from "../components/JaText.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import TrendingFallback from "../components/TrendingFallback.vue";
import { useExplore } from "../composables/useExplore";
import { usePageSeo } from "../composables/usePageSeo";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { LEARN_MODES, type LearnMode } from "../utils/learn";
import { explorePath, learnPath } from "../utils/seo";
import { activeFilterKeys, filtersFromQuery } from "~~/shared/explore-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { SECTION_PATHS } from "~~/shared/nav";

const route = useRoute();

/** The deck's words: Explore's filters, read from the address and nowhere
 *  else (`/learn?level=N5`), so the page keeps nothing about a reader. */
const filters = computed(() => filtersFromQuery(route?.query ?? {}));
/** A filter other than the level came with the link (from Explore). */
const fromExplore = computed(() =>
  activeFilterKeys(filters.value).some((key) => key !== "level"),
);

const levelChoices = computed(() => {
  const picked = filters.value.level;
  return [
    {
      label: "All",
      to: learnPath({ ...filters.value, level: undefined }),
      current: !picked?.length,
    },
    ...JLPT_LEVELS.map((level) => ({
      label: level,
      to: learnPath({ ...filters.value, level: [level] }),
      current: picked?.length === 1 && picked[0] === level,
    })),
  ];
});

// Only open words come back: the API never returns an upcoming one.
const { result, loading, error, refresh } = useExplore(
  () => filters.value,
  MAX_EXPLORE_LIMIT,
  // The cards read five fields; the rest would only weigh down the page.
  ({ count, words }) => ({
    count,
    words: words.map(({ date, term, kana, meaning, level }) => ({
      date,
      term,
      kana,
      meaning,
      level,
    })),
  }),
);

// The practice state lives in this page only and is lost on leaving it.
const mode = ref<LearnMode>("term");
/** A shuffled order, as indexes into the answer's words; null keeps the API's
 *  order. Derived rather than copied in a watcher, so the server, where
 *  watchers do not run, renders the same deck the browser hydrates. */
const shuffled = ref<number[] | null>(null);
const position = ref(0);
const revealed = ref(false);

const words = computed(() => result.value?.words ?? []);
/** The cards in play: a word spelled in kana alone has no reading to ask for,
 *  so Reading → word leaves it out. */
const cards = computed(() =>
  mode.value === "reading"
    ? words.value.filter((w) => w.term !== w.kana)
    : words.value,
);
const deck = computed(
  () =>
    shuffled.value?.filter((i) => i < cards.value.length) ??
    cards.value.map((_, i) => i),
);
const card = computed(() => cards.value[deck.value[position.value] ?? -1]);
const promptLabel = computed(
  () => LEARN_MODES.find((m) => m.id === mode.value)!.prompt,
);

// A new deck (another level) starts at its first card, face down.
watch(words, () => {
  shuffled.value = null;
  position.value = 0;
  revealed.value = false;
});

const setMode = (next: LearnMode) => {
  mode.value = next;
  // The deck may differ in this mode, so its order and place start over.
  shuffled.value = null;
  position.value = 0;
  revealed.value = false;
};

/** The next (1) or previous (-1) card, round the end of the deck. */
const step = (by: 1 | -1) => {
  const n = deck.value.length;
  if (!n) return;
  position.value = (position.value + by + n) % n;
  revealed.value = false;
};

/** A new order (Fisher–Yates), from the first card, face down. */
const shuffle = () => {
  const next = [...deck.value];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  shuffled.value = next;
  position.value = 0;
  revealed.value = false;
};

usePageSeo({
  title: "Learn with flashcards",
  description:
    "Flashcards of the words NipponDaily has opened, by JLPT level: the word, its reading or its meaning face up, and the rest on the back. Nothing is saved.",
  path: SECTION_PATHS.learn,
});
</script>
