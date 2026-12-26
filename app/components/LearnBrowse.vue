<template>
  <div>
    <!-- The level is in the address, so nothing about the reader is stored. -->
    <div
      class="mt-1.5 sm:mt-2 space-y-1.5 sm:space-y-2 sideways:flex sideways:flex-wrap sideways:gap-2 sideways:space-y-0 sideways:*:grow text-sm"
    >
      <LevelPicker
        label="Cards by JLPT level"
        :picked="filters.level"
        :link-to="levelLink"
      />

      <CardOptions :modes="LEARN_MODES" :mode="mode">
        <ModePicker
          name="mode"
          label="Face up"
          group="Which side faces up"
          :modes="LEARN_MODES"
          :mode="mode"
          @pick="setMode"
        />
        <StylePicker />
      </CardOptions>
    </div>

    <p
      v-if="fromExplore"
      data-testid="learn-filters"
      class="text-sm text-stone-700 dark:text-stone-300 mt-2"
    >
      Only words matching: <JaText :text="filterSummary(filters)" />.
      <NuxtLink
        :to="explorePath(filters)"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        >See them in Explore</NuxtLink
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
    <PageSkeleton v-else-if="!result || loading" deck />

    <div
      v-else-if="!order.length"
      data-testid="learn-empty"
      class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-600 dark:text-stone-400"
    >
      <p v-if="beyond" data-testid="learn-beyond">
        There is no set {{ setNo }}: this deck has {{ sets }}
        {{ sets === 1 ? "set" : "sets" }}.
      </p>
      <p v-else-if="words.length">
        Every word here is spelled in kana alone, so it has no reading to ask
        for. Pick another side to face up, or another level.
      </p>
      <p v-else>
        No word that has opened is in this deck yet. Try another level, or every
        level.
      </p>
      <NuxtLink
        v-if="beyond"
        :to="setLink(1)"
        data-testid="learn-empty-first"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        >Back to the first set</NuxtLink
      >
      <NuxtLink
        v-else
        :to="browse({})"
        data-testid="learn-empty-all"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        >Use every word</NuxtLink
      >
    </div>

    <FlashDeck
      v-else-if="card"
      ref="deck"
      v-model:revealed="revealed"
      :position="position"
      :total="order.length"
      :shuffled="!!shuffled"
      :prompt-label="promptLabel"
      :prompt-text="promptText"
      :prompt-lang="mode === 'meaning' ? undefined : 'ja'"
      @step="step"
      @shuffle="shuffle"
      @in-order="inOrder"
    >
      <template #prompt>
        <p
          v-if="mode === 'meaning'"
          data-testid="learn-prompt"
          class="text-xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere] max-w-full"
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
      </template>
      <template v-if="asks !== 'flip'" #ask>
        <WordQuiz
          :key="`${card.date}:${mode}:${asks}`"
          v-model:revealed="revealed"
          :word="card"
          :mode="mode"
          :asks="asks"
          :pool="words"
          @answered="record"
        />
      </template>
      <template #answer>
        <FlashAnswer :word="card" :mode="mode" />
      </template>
      <template v-if="asksKnew" #grade>
        <PracticeGrade @graded="grade" />
      </template>
      <template #more>
        <FlashMore :key="card.date" :word="card" />
      </template>
      <template v-if="sets > 1" #end>
        <span data-testid="learn-set-end"
          >This is the last card of this set. “Next” starts it again<template
            v-if="setNo < sets"
            >, or go on to
            <NuxtLink
              :to="setLink(setNo + 1)"
              aria-current-value="false"
              class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
              @click="onSetLink"
              >set {{ setNo + 1 }}</NuxtLink
            ></template
          ><template v-else>; this is the last set</template>.</span
        >
      </template>

      <!-- A deck of more than one set says which set this is, and how to go on. -->
      <div
        v-if="sets > 1"
        data-testid="learn-sets"
        class="space-y-1 text-center text-sm text-stone-600 dark:text-stone-400"
      >
        <p data-testid="learn-set">
          Set {{ setNo }} of {{ sets }}, words {{ formatCount(firstWord) }} to
          {{ formatCount(lastWord) }} of {{ formatCount(result.count) }}
        </p>
        <form
          class="flex flex-wrap items-center justify-center gap-x-3"
          @submit.prevent="jump"
        >
          <label for="learn-set-jump">Go to set</label>
          <input
            id="learn-set-jump"
            v-model="jumpTo"
            data-testid="learn-set-jump"
            type="number"
            inputmode="numeric"
            min="1"
            :max="sets"
            step="1"
            aria-describedby="learn-set-jump-note"
            :aria-invalid="jumpInvalid"
            class="tap-target w-20 px-2 text-center text-base"
            :class="FIELD_CLASS"
            @input="clearJumpNote"
          />
          <UButton
            type="submit"
            data-testid="learn-set-go"
            class="tap-target"
            color="neutral"
            variant="outline"
            size="sm"
          >
            Go
          </UButton>
          <span
            id="learn-set-jump-note"
            role="status"
            data-testid="learn-set-note"
            class="basis-full"
            >{{ jumpNote || `A number from 1 to ${sets}.` }}</span
          >
        </form>
        <p class="flex flex-wrap items-center justify-center gap-x-6">
          <NuxtLink
            v-if="setNo > 1"
            :to="setLink(setNo - 1)"
            aria-current-value="false"
            data-testid="learn-set-prev"
            rel="prev"
            class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
            @click="onSetLink"
            >Previous set</NuxtLink
          >
          <NuxtLink
            v-if="setNo < sets"
            :to="setLink(setNo + 1)"
            aria-current-value="false"
            data-testid="learn-set-next"
            rel="next"
            class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
            @click="onSetLink"
            >Next set</NuxtLink
          >
        </p>
      </div>
    </FlashDeck>

    <FlashHelp :keys="!!card" :choices="asks === 'choose'" />
  </div>
</template>

<script setup lang="ts">
import { formatCount } from "~~/shared/count";
import { computed, nextTick, ref, watch } from "vue";
import { navigateTo, useRoute } from "#app";
import CardOptions from "./CardOptions.vue";
import FlashAnswer from "./FlashAnswer.vue";
import FlashDeck from "./FlashDeck.vue";
import FlashHelp from "./FlashHelp.vue";
import FlashMore from "./FlashMore.vue";
import JaText from "./JaText.vue";
import LevelPicker from "./LevelPicker.vue";
import ModePicker from "./ModePicker.vue";
import PageSkeleton from "./PageSkeleton.vue";
import PracticeGrade from "./PracticeGrade.vue";
import StylePicker from "./StylePicker.vue";
import TrendingFallback from "./TrendingFallback.vue";
import WordQuiz from "./WordQuiz.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useExplore } from "../composables/useExplore";
import { useFlashDeck } from "../composables/useFlashDeck";
import { usePractice } from "../composables/usePractice";
import { useReviewsOn } from "../composables/useReviews";
import { FIELD_CLASS } from "../utils/chip";
import { filterSummary } from "../utils/filter-summary";
import {
  LEARN_MODES,
  wordQuestion,
  wordStyle,
  type LearnMode,
} from "../utils/learn";
import { explorePath, learnPath } from "../utils/seo";
import { activeFilterKeys, filtersFromQuery } from "~~/shared/explore-query";
import { LEARN_SET_SIZE } from "~~/shared/limits";
import { LEARN_BROWSE_PATH, SECTION_PATHS } from "~~/shared/nav";
import type { ExploreFilters, JlptLevel } from "~~/types/index";

/**
 * The Learn page's free practice: any deck of the open words, in any order.
 * The answers are saved for the progress page where the reviews are set up.
 */
const route = useRoute();
const reviewsOn = useReviewsOn();
/** A link to a deck. Where the plain address opens the reviews, the deck of
 *  every word is named. */
const browse = (filters: ExploreFilters, set = 1) => {
  const path = learnPath(filters, set);
  return reviewsOn.value && path === SECTION_PATHS.learn
    ? LEARN_BROWSE_PATH
    : path;
};

/** The deck's words: Explore's filters, read from the address and nowhere
 *  else (`/learn?level=N5`), so the page keeps nothing about a reader. */
const filters = computed(() => filtersFromQuery(route?.query ?? {}));
/** A filter other than the level came with the link (from Explore). */
const fromExplore = computed(() =>
  activeFilterKeys(filters.value).some(
    (key) => key !== "level" && key !== "match",
  ),
);

/** The set asked for (`?set=2`): a whole number from 1, anything else the first. */
const setNo = computed(() => {
  const raw = route?.query?.set;
  const text = Array.isArray(raw) ? raw[0] : raw;
  const n = typeof text === "string" && /^\d{1,6}$/.test(text) ? +text : 1;
  return Math.max(1, n);
});
/** A link to a set of this deck, keeping the filters. */
const setLink = (n: number) => browse(filters.value, n);

// Choosing a level starts that level's first set; every level in the address
// counts as picked, as Explore can send several.
const levelLink = (level?: JlptLevel) =>
  browse({ ...filters.value, level: level && [level] });

// Only open words come back: the API never returns an upcoming one.
const { result, loading, error, refresh } = useExplore(
  () => filters.value,
  LEARN_SET_SIZE,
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
  () => (setNo.value - 1) * LEARN_SET_SIZE,
);

/** The set number typed into "Go to set": nothing is kept, it only builds the
 *  address of that set (the first or last when out of range). */
const jumpTo = ref<number | string>("");
/** A jump is waiting for its set's first card, to move focus there. */
let jumped = false;
/** A plain click on a link to another set; one that opens a tab stays here. */
const onSetLink = (event: MouseEvent) => {
  if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))
    jumped = true;
};
const jumpNote = ref("");
const jumpInvalid = ref(false);
const clearJumpNote = () => {
  jumpNote.value = "";
  jumpInvalid.value = false;
};
const jump = () => {
  const n = Number(jumpTo.value);
  if (jumpTo.value === "" || !Number.isInteger(n) || n < 1) {
    jumpNote.value = `Enter a whole number from 1 to ${sets.value}.`;
    jumpInvalid.value = true;
    return;
  }
  jumpInvalid.value = false;
  const target = Math.min(n, sets.value);
  jumpTo.value = "";
  // The same set stays as it is; only another one brings new cards.
  if (target === setNo.value) {
    jumpNote.value = `You are on set ${target}.`;
    return;
  }
  jumpNote.value =
    target < n ? `There are ${sets.value} sets: opening the last.` : "";
  jumped = true;
  return Promise.resolve(navigateTo(setLink(target))).catch(() => {
    jumped = false;
  });
};

const words = computed(() => result.value?.words ?? []);
/** The cards in play: a word spelled in kana alone has no reading to ask for,
 *  so Reading → word leaves it out. */
const cardsIn = (m: LearnMode) =>
  m === "reading" ? words.value.filter((w) => w.term !== w.kana) : words.value;
const {
  mode,
  shuffled,
  revealed,
  order,
  position,
  index,
  setMode,
  step,
  shuffle,
  inOrder,
} = useFlashDeck<LearnMode>({
  state: "learn-decks",
  // The deck is its filters and set.
  key: () => `${JSON.stringify(filters.value)}:${setNo.value}`,
  first: "term",
  size: (): number => cardsIn(mode.value).length,
  // Only Reading → word deals other cards.
  sameCards: (a, b) => (a === "reading") === (b === "reading"),
});
const card = computed(() => cardsIn(mode.value)[index.value]);
const { record, asksKnew, deck, grade } = usePractice(
  "word",
  () => card.value?.date,
  () => mode.value,
  () => step(1),
);
// After "Go to set" or a set's link the page changes under the reader's focus: put it on the
// new set's caption once its first card is in.
watch(card, async (now) => {
  if (!jumped || !now) return;
  jumped = false;
  await nextTick();
  document.querySelector<HTMLElement>('[data-testid="learn-caption"]')?.focus();
});

/** The sets the deck is dealt in, and where this one lies in it. */
const sets = computed(() =>
  Math.max(1, Math.ceil((result.value?.count ?? 0) / LEARN_SET_SIZE)),
);
const firstWord = computed(() => (setNo.value - 1) * LEARN_SET_SIZE + 1);
const lastWord = computed(() => firstWord.value + words.value.length - 1);
/** A set past the last: the deck has words, but none in this set. */
const beyond = computed(() => !words.value.length && !!result.value?.count);
const style = useCardStyle();
const asks = computed(() =>
  card.value ? wordStyle(style.value, mode.value, card.value) : "flip",
);
const promptLabel = computed(() => wordQuestion(mode.value, asks.value));

const promptText = computed(() =>
  !card.value
    ? ""
    : mode.value === "meaning"
      ? card.value.meaning
      : mode.value === "reading"
        ? card.value.kana
        : card.value.term,
);
</script>
