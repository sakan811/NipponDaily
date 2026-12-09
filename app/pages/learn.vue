<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl py-6 flex-1"
    >
      <PageHero kicker="Learn" title="Flashcards of the open words">
        Say the answer to yourself, then turn the card to check.
      </PageHero>

      <!-- The level is in the address, so nothing about the reader is stored. -->
      <div class="mt-4 space-y-2 text-sm">
        <nav
          data-testid="learn-levels"
          aria-label="Cards by JLPT level"
          class="space-y-1.5"
        >
          <span class="kicker block text-stone-600 dark:text-stone-400"
            >Level</span
          >
          <!-- Six equal cells on a phone keep every chip at touch size inside
               the narrowest screen; wider screens let them sit at their own width. -->
          <div class="grid grid-cols-6 gap-1 sm:flex sm:gap-2">
            <NuxtLink
              v-for="choice in levelChoices"
              :key="choice.label"
              :to="choice.to"
              :data-testid="`learn-level-${choice.label}`"
              :aria-current="choice.current ? 'page' : undefined"
              :class="[
                CHIP,
                'min-w-0 sm:flex-1 justify-center text-center sm:max-w-16 px-1',
                choice.current ? CHIP_ON : CHIP_OFF,
              ]"
              >{{ choice.label }}</NuxtLink
            >
          </div>
        </nav>

        <div
          role="group"
          aria-label="Which side faces up"
          data-testid="learn-modes"
          class="space-y-1.5"
        >
          <span class="kicker block text-stone-600 dark:text-stone-400"
            >Face up</span
          >
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="m in LEARN_MODES"
              :key="m.id"
              type="button"
              :data-testid="`learn-mode-${m.id}`"
              :aria-pressed="mode === m.id"
              :class="[
                CHIP,
                'flex items-center justify-center text-center leading-tight',
                mode === m.id ? CHIP_ON : CHIP_OFF,
              ]"
              @click="setMode(m.id)"
            >
              {{ m.label }}
            </button>
          </div>
        </div>
      </div>

      <p
        v-if="fromExplore"
        data-testid="learn-filters"
        class="text-sm text-stone-600 dark:text-stone-400 mt-3"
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
        <p v-if="words.length">
          Every word here is spelled in kana alone, so it has no reading to ask
          for. Pick another side to face up, or another level.
        </p>
        <p v-else>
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
        class="mt-4 space-y-3"
        @keydown.left.exact.prevent="step(-1)"
        @keydown.right.exact.prevent="step(1)"
      >
        <p
          class="text-sm text-stone-600 dark:text-stone-400"
          data-testid="learn-caption"
        >
          <span data-testid="learn-position"
            >Card {{ position + 1 }} of {{ deck.length }}</span
          ><span v-if="shuffled" data-testid="learn-shuffled">, shuffled</span
          ><span v-if="result.count > words.length" data-testid="learn-first"
            >. The first {{ words.length }} of
            {{ result.count }} words.<template v-if="!filters.level?.length">
              Pick a level for a smaller deck.</template
            ></span
          >
        </p>
        <p role="status" class="sr-only" data-testid="learn-status">
          Card {{ position + 1 }} of {{ deck.length }}. {{ promptLabel }}
          <span :lang="mode === 'meaning' ? undefined : 'ja'">{{
            promptText
          }}</span>
        </p>

        <div
          data-testid="learn-card"
          class="season-box season-surface px-5 py-4 sm:px-10 sm:py-5 min-h-44 flex flex-col items-center justify-center gap-3 text-center"
        >
          <p class="kicker text-stone-600 dark:text-stone-400">
            {{ promptLabel }}
          </p>
          <p
            v-if="mode === 'meaning'"
            data-testid="learn-prompt"
            class="text-2xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere] max-w-full"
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

          <!-- One button that stays mounted and in place, so focus stays on it. -->
          <UButton
            ref="revealButton"
            data-testid="learn-reveal"
            class="tap-target"
            :variant="revealed ? 'outline' : 'solid'"
            :color="revealed ? 'neutral' : 'primary'"
            size="md"
            aria-controls="learn-answer"
            :aria-expanded="revealed"
            @click="revealed = !revealed"
          >
            {{ revealed ? "Hide the answer" : "Show the answer" }}
          </UButton>

          <div id="learn-answer" aria-live="polite" class="w-full">
            <dl
              v-if="revealed"
              data-testid="learn-answer"
              class="card-reveal w-full border-t border-stone-200 dark:border-stone-800 pt-3 flex flex-col sm:flex-row sm:flex-wrap items-center sm:items-start justify-center gap-2 sm:gap-x-10 text-center"
            >
              <div v-if="mode !== 'term'" class="min-w-0 max-w-full">
                <dt class="kicker text-stone-600 dark:text-stone-400">Word</dt>
                <dd
                  data-testid="learn-term"
                  lang="ja"
                  class="text-4xl font-serif text-stone-900 dark:text-white break-all"
                >
                  {{ card.term }}
                </dd>
              </div>
              <div v-if="mode !== 'reading'" class="min-w-0 max-w-full">
                <dt class="kicker text-stone-600 dark:text-stone-400">
                  Reading
                </dt>
                <dd
                  data-testid="learn-kana"
                  lang="ja"
                  class="text-xl font-serif text-primary-600 dark:text-primary-400 break-all"
                >
                  {{ card.kana }}
                </dd>
              </div>
              <div v-if="mode !== 'meaning'" class="min-w-0 max-w-full">
                <dt class="kicker text-stone-600 dark:text-stone-400">
                  Meaning
                </dt>
                <dd
                  data-testid="learn-meaning"
                  :class="[
                    'font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere]',
                    mode === 'term' ? 'text-2xl' : 'text-lg',
                  ]"
                >
                  <JaText :text="card.meaning" />
                </dd>
              </div>
            </dl>
          </div>

          <div
            v-if="revealed"
            class="flex flex-wrap items-center justify-center gap-x-4"
          >
            <span
              data-testid="learn-word-level"
              class="season-chip border border-stone-300 dark:border-stone-700 px-2 py-0.5 text-xs text-stone-700 dark:text-stone-300"
              >JLPT {{ card.level }}</span
            >
            <NuxtLink
              :to="`/words/${card.date}`"
              data-testid="learn-word-link"
              class="hint tap-row text-sm underline hover:text-primary-600 dark:hover:text-primary-400"
              >Open the word's page</NuxtLink
            >
          </div>
        </div>

        <!-- On a phone the answer can push these below the fold, so they stick
             to the bottom of the screen, clear of the home bar. -->
        <div
          data-testid="learn-steps"
          class="grid grid-cols-2 gap-3 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:bg-(--canvas) max-sm:pt-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <UButton
            data-testid="learn-prev"
            class="tap-target justify-center"
            color="neutral"
            variant="outline"
            icon="i-heroicons-arrow-left"
            @click="step(-1)"
          >
            Previous
          </UButton>
          <UButton
            data-testid="learn-next"
            class="tap-target justify-center"
            color="primary"
            variant="solid"
            icon="i-heroicons-arrow-right"
            trailing
            @click="step(1)"
          >
            Next
          </UButton>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <UButton
            data-testid="learn-shuffle"
            class="tap-target"
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-heroicons-arrows-right-left"
            @click="shuffle()"
          >
            Shuffle
          </UButton>
          <UButton
            v-if="shuffled"
            data-testid="learn-in-order"
            class="tap-target"
            color="neutral"
            variant="outline"
            size="sm"
            @click="inOrder()"
          >
            In order
          </UButton>
        </div>
      </section>

      <p
        data-testid="learn-help"
        class="text-sm text-stone-600 dark:text-stone-400 mt-4"
      >
        Nothing is saved: no score and no progress. Leave the page and the deck
        starts again.
        <span v-if="card" class="touch:hidden"
          >Arrow keys: previous and next. Enter or Space: show the answer.</span
        >
      </p>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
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

/** Start the deck over in an order (null: the API's), at its first card,
 *  face down. */
const restart = (order: number[] | null) => {
  shuffled.value = order;
  position.value = 0;
  revealed.value = false;
};

// A new deck (another level) starts at its first card, face down.
watch(words, () => restart(null));

/** Focus goes to the turn button after a move (not after a mode change,
 *  which leaves it on the mode buttons), so Enter or Space turns the
 *  card and the arrow keys still reach the deck. */
const revealButton = ref<{ $el?: HTMLElement } | null>(null);
const focusReveal = () =>
  nextTick(() => revealButton.value?.$el?.focus({ preventScroll: true }));

const promptText = computed(() =>
  !card.value
    ? ""
    : mode.value === "meaning"
      ? card.value.meaning
      : mode.value === "reading"
        ? card.value.kana
        : card.value.term,
);

const setMode = (next: LearnMode) => {
  // The deck differs only to or from Reading → word (kana-only words leave
  // it); then its order and place start over, otherwise they are kept.
  if ((next === "reading") !== (mode.value === "reading")) restart(null);
  mode.value = next;
  revealed.value = false;
};

/** The next (1) or previous (-1) card, round the end of the deck. */
const step = (by: 1 | -1) => {
  const n = deck.value.length;
  if (!n) return;
  position.value = (position.value + by + n) % n;
  revealed.value = false;
  focusReveal();
};

/** A new order (Fisher–Yates), from the first card, face down. */
const shuffle = () => {
  const next = [...deck.value];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  restart(next);
  focusReveal();
};

/** Back to the API's order, from the first card, face down. */
const inOrder = () => {
  restart(null);
  focusReveal();
};

usePageSeo({
  title: "Learn with flashcards",
  description:
    "Flashcards of the words NipponDaily has opened, by JLPT level: the word, its reading or its meaning face up, and the rest on the back. Nothing is saved.",
  path: SECTION_PATHS.learn,
});
</script>
