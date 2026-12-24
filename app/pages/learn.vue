<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 sideways:pt-1.5 pb-6 sm:upright:pt-6 flex-1"
    >
      <PageHero v-if="today" kicker="Learn" title="Today's reviews" compact>
        Say the answer, then check. Each answer sets when the card comes back.
      </PageHero>
      <PageHero
        v-else-if="kanji"
        kicker="Learn"
        title="Kanji flashcards"
        compact
      >
        Recall the readings and meaning, then check.
        <NuxtLink
          :to="SECTION_PATHS.kanji"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >Browse the kanji index</NuxtLink
        >.
      </PageHero>
      <PageHero v-else-if="kana" kicker="Learn" title="Kana flashcards" compact>
        Say the sound, then check.
        <NuxtLink
          :to="SECTION_PATHS.kana"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >See them all in the chart</NuxtLink
        >.
      </PageHero>
      <PageHero v-else kicker="Learn" title="Flashcards" compact>
        Say the answer, then check.
        <template v-if="reviewsOn">
          <NuxtLink
            :to="PROGRESS_PATH"
            class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >See your progress</NuxtLink
          >.
        </template>
      </PageHero>

      <!-- “Today” is there only where the reviews are set up. -->
      <nav
        data-testid="learn-views"
        aria-label="Which cards"
        class="mt-2 sm:upright:mt-4 text-sm sm:flex sm:items-center sm:gap-3"
      >
        <span
          class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
          >Cards</span
        >
        <div
          class="grid gap-1.5 sm:gap-2 sm:flex-1"
          :class="
            views.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          "
        >
          <NuxtLink
            v-for="choice in views"
            :key="choice.id"
            :to="choice.to"
            :data-testid="`learn-view-${choice.id}`"
            :aria-current="choice.current ? 'page' : undefined"
            :class="[
              CHIP,
              'justify-center text-center',
              choice.current ? CHIP_ON : CHIP_OFF,
            ]"
            >{{ choice.label }}</NuxtLink
          >
        </div>
      </nav>

      <LearnToday v-if="today" @opened="onOpened" @trouble="onTrouble" />
      <LearnKanji v-else-if="kanji" />
      <LearnKana v-else-if="kana" />
      <LearnBrowse v-else />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import LearnBrowse from "../components/LearnBrowse.vue";
import LearnKana from "../components/LearnKana.vue";
import LearnKanji from "../components/LearnKanji.vue";
import LearnToday from "../components/LearnToday.vue";
import PageHero from "../components/PageHero.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useReviewsOn } from "../composables/useReviews";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import type { ReviewTrouble } from "../utils/review-trouble";
import { learnPath, learnTodayPath } from "../utils/seo";
import { isJlptLevel } from "~~/shared/jlpt";
import {
  KANA_CARDS_PATH,
  KANJI_CARDS_PATH,
  LEARN_BROWSE_PATH,
  PROGRESS_PATH,
  SECTION_PATHS,
} from "~~/shared/nav";

const route = useRoute();
const reviewsOn = useReviewsOn();

/** The reviews turned this visitor away: the cards for everyone take over. */
const closed = ref(false);
/** The reviews have been on screen; trouble after that is told in place. */
let opened = false;
/** The reviews never answered at the plain address, which may be a visitor who
 *  is not signed in: they get the free cards, and can still pick Today. */
const away = ref(false);

const kanji = computed(() => route?.query?.view === "kanji");
const kana = computed(() => route?.query?.view === "kana");

/** The plain address opens the reviews where they are set up. A deck in the
 *  address (a level, a set, an Explore search) is free practice. */
const today = computed(() => {
  const query = route?.query ?? {};
  if (closed.value || kanji.value || kana.value || query.view === "browse")
    return false;
  if (query.view === "today") return true;
  return reviewsOn.value && !away.value && !Object.keys(query).length;
});

const onOpened = () => {
  opened = true;
  reviewsOn.value = true;
};
const onTrouble = (why: ReviewTrouble) => {
  if (why === "closed") {
    closed.value = true;
    reviewsOn.value = false;
  } else if (why === "unreachable" && !opened && !route?.query?.view)
    away.value = true;
};

/** The views, the two of words keeping the level when it is a single one. */
const views = computed(() => {
  const raw = route?.query?.level;
  const level = isJlptLevel(raw) ? raw : undefined;
  const offered = today.value || reviewsOn.value;
  // The plain address is the reviews' where there are any.
  const every = offered ? LEARN_BROWSE_PATH : SECTION_PATHS.learn;
  return [
    ...(offered
      ? [
          {
            id: "today",
            label: "Today",
            to: learnTodayPath(level),
            current: today.value,
          },
        ]
      : []),
    {
      id: "browse",
      label: "Words",
      to: level ? learnPath({ level: [level] }) : every,
      current: !today.value && !kanji.value && !kana.value,
    },
    {
      id: "kanji",
      label: "Kanji",
      to: KANJI_CARDS_PATH,
      current: kanji.value,
    },
    {
      id: "kana",
      label: "Kana",
      to: KANA_CARDS_PATH,
      current: kana.value,
    },
  ];
});

usePageSeo({
  title: () =>
    kanji.value
      ? "Kanji flashcards"
      : kana.value
        ? "Kana flashcards"
        : "Learn with flashcards",
  description: () =>
    kanji.value
      ? "Flashcards of the kanji the open words use, by school grade: recall the readings and meanings, then check against KANJIDIC2."
      : kana.value
        ? "Flashcards of the hiragana and katakana: choose or type the sound, or turn the card for it, with a way to remember each."
        : "Flashcards of the words NipponDaily has opened, by JLPT level: choose, type or turn the card for the meaning, the reading or the word.",
  path: () =>
    kanji.value
      ? KANJI_CARDS_PATH
      : kana.value
        ? KANA_CARDS_PATH
        : SECTION_PATHS.learn,
});
</script>
