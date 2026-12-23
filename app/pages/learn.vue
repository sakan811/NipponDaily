<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-6 sm:pt-6 flex-1"
    >
      <PageHero v-if="today" kicker="Learn" title="Today's reviews" compact>
        Say what the word means, turn the card, then say how well you knew it.
      </PageHero>
      <PageHero v-else kicker="Learn" title="Flashcards" compact>
        Say the answer, then turn the card to check.
      </PageHero>

      <!-- Only where the reviews are set up: for everyone else there is one
           kind of card, and nothing to choose. -->
      <nav
        v-if="today || reviewsOn"
        data-testid="learn-views"
        aria-label="Which cards"
        class="mt-2 sm:mt-4 text-sm sm:flex sm:items-center sm:gap-3"
      >
        <span
          class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
          >Cards</span
        >
        <div class="grid grid-cols-2 gap-1.5 sm:gap-2 sm:flex-1">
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
      <LearnBrowse v-else />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import LearnBrowse from "../components/LearnBrowse.vue";
import LearnToday from "../components/LearnToday.vue";
import PageHero from "../components/PageHero.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useReviewsOn, type ReviewTrouble } from "../composables/useReviews";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { learnPath, learnTodayPath } from "../utils/seo";
import { isJlptLevel } from "~~/shared/jlpt";
import { LEARN_BROWSE_PATH, SECTION_PATHS } from "~~/shared/nav";

const route = useRoute();
const reviewsOn = useReviewsOn();

/** The reviews turned this visitor away: the cards for everyone take over. */
const closed = ref(false);
/** The reviews have been on screen; trouble after that is told in place. */
let opened = false;
/** The reviews never answered at the plain address, which may be a visitor who
 *  is not signed in: they get the free cards, and can still pick Today. */
const away = ref(false);

/** The plain address opens the reviews where they are set up. A deck in the
 *  address (a level, a set, an Explore search) is free practice. */
const today = computed(() => {
  const query = route?.query ?? {};
  if (closed.value || query.view === "browse") return false;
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

/** The two views, keeping the level when it is a single one. */
const views = computed(() => {
  const raw = route?.query?.level;
  const level = isJlptLevel(raw) ? raw : undefined;
  return [
    {
      id: "today",
      label: "Today",
      to: learnTodayPath(level),
      current: today.value,
    },
    {
      id: "browse",
      label: "Browse",
      to: level ? learnPath({ level: [level] }) : LEARN_BROWSE_PATH,
      current: !today.value,
    },
  ];
});

usePageSeo({
  title: "Learn with flashcards",
  description:
    "Flashcards of the words NipponDaily has opened, by JLPT level: the word, its reading or its meaning face up, and the rest on the back. Nothing is saved.",
  path: SECTION_PATHS.learn,
});
</script>
