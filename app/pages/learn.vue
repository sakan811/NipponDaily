<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-6 sm:pt-6 flex-1"
    >
      <PageHero kicker="Learn" title="Flashcards" compact>
        Say the answer, then turn the card to check.
      </PageHero>

      <!-- The level is in the address, so nothing about the reader is stored. -->
      <div class="mt-2 sm:mt-4 space-y-1.5 sm:space-y-2 text-sm">
        <nav
          data-testid="learn-levels"
          aria-label="Cards by JLPT level"
          class="sm:flex sm:items-center sm:gap-3"
        >
          <span
            class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
            >Level</span
          >
          <!-- Six equal cells on a phone keep every chip at touch size inside
               the narrowest screen; wider screens let them sit at their own width. -->
          <div class="grid grid-cols-6 gap-1 sm:flex sm:flex-1 sm:gap-2">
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

        <FaceUpPicker :modes="LEARN_MODES" :mode="mode" @pick="setMode" />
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
        class="mt-10 space-y-3 font-body-serif text-stone-600 dark:text-stone-400"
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
          No word that has opened is in this deck yet. Try another level, or
          every level.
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
          :to="SECTION_PATHS.learn"
          data-testid="learn-empty-all"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >Use every word</NuxtLink
        >
      </div>

      <FlashDeck
        v-else-if="card"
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
        <template #answer>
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
            <dt class="kicker text-stone-600 dark:text-stone-400">Reading</dt>
            <dd
              data-testid="learn-kana"
              lang="ja"
              class="text-xl font-serif text-primary-600 dark:text-primary-400 break-all"
            >
              {{ card.kana }}
            </dd>
          </div>
          <div v-if="mode !== 'meaning'" class="min-w-0 max-w-full">
            <dt class="kicker text-stone-600 dark:text-stone-400">Meaning</dt>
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
        </template>
        <template #more>
          <div class="flex flex-wrap items-center justify-center gap-x-4">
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
          <UButton
            v-if="sentenceFor !== card.date"
            data-testid="learn-sentence-show"
            class="tap-target"
            color="neutral"
            variant="outline"
            size="sm"
            @click="sentenceFor = card.date"
          >
            Show a sentence
          </UButton>
          <LearnSentence v-else :key="card.date" :date="card.date" />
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
            Set {{ setNo }} of {{ sets }}, words {{ firstWord }} to
            {{ lastWord }} of {{ result.count }}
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
              class="tap-target w-20 rounded-md px-2 text-center"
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
              >Previous set</NuxtLink
            >
            <NuxtLink
              v-if="setNo < sets"
              :to="setLink(setNo + 1)"
              aria-current-value="false"
              data-testid="learn-set-next"
              rel="next"
              class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
              >Next set</NuxtLink
            >
          </p>
        </div>
      </FlashDeck>

      <FlashHelp :keys="!!card" />
      <p class="mt-2 text-sm text-stone-700 dark:text-stone-300">
        New to kana?
        <NuxtLink
          :to="KANA_CARDS_PATH"
          data-testid="learn-kana-link"
          class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >Start with the kana cards</NuxtLink
        >
      </p>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { navigateTo, useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import FaceUpPicker from "../components/FaceUpPicker.vue";
import FlashDeck from "../components/FlashDeck.vue";
import FlashHelp from "../components/FlashHelp.vue";
import JaText from "../components/JaText.vue";
import LearnSentence from "../components/LearnSentence.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import TrendingFallback from "../components/TrendingFallback.vue";
import { useExplore } from "../composables/useExplore";
import { useFlashDeck } from "../composables/useFlashDeck";
import { usePageSeo } from "../composables/usePageSeo";
import { CHIP, CHIP_OFF, CHIP_ON, FIELD_CLASS } from "../utils/chip";
import { filterSummary } from "../utils/filter-summary";
import { LEARN_MODES, type LearnMode } from "../utils/learn";
import { explorePath, learnPath } from "../utils/seo";
import { activeFilterKeys, filtersFromQuery } from "~~/shared/explore-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { LEARN_SET_SIZE } from "~~/shared/limits";
import { KANA_CARDS_PATH, SECTION_PATHS } from "~~/shared/nav";

const route = useRoute();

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
const setLink = (n: number) => learnPath(filters.value, n);

// Choosing a level starts that level's first set; every level in the address
// counts as picked, as Explore can send several.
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
      current: !!picked?.includes(level),
    })),
  ];
});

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

/** The card whose sentence the reader asked for; turning to another card hides it. */
const sentenceFor = ref("");

/** The set number typed into "Go to set": nothing is kept, it only builds the
 *  address of that set (the first or last when out of range). */
const jumpTo = ref<number | string>("");
/** A jump is waiting for its set's first card, to move focus there. */
let jumped = false;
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
// A sentence is asked for card by card: hiding the answer or turning to another
// card forgets the request, so it never comes back unasked.
watch([revealed, () => card.value?.date], () => {
  sentenceFor.value = "";
});
// After "Go to set" the page changes under the reader's focus: put it on the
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
const promptLabel = computed(
  () => LEARN_MODES.find((m) => m.id === mode.value)!.prompt,
);

const promptText = computed(() =>
  !card.value
    ? ""
    : mode.value === "meaning"
      ? card.value.meaning
      : mode.value === "reading"
        ? card.value.kana
        : card.value.term,
);

usePageSeo({
  title: "Learn with flashcards",
  description:
    "Flashcards of the words NipponDaily has opened, by JLPT level: the word, its reading or its meaning face up, and the rest on the back. Nothing is saved.",
  path: SECTION_PATHS.learn,
});
</script>
