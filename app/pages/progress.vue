<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-8 sm:pt-6 flex-1"
    >
      <PageHero kicker="Learn" title="Your progress" compact>
        How far you have come with the words, kanji and kana, and what to study
        next.
        <template v-if="!leads && trouble !== 'closed'">
          <NuxtLink
            :to="LEARN_TODAY_PATH"
            class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >Go to today's reviews</NuxtLink
          >.
        </template>
      </PageHero>

      <div
        v-if="trouble === 'closed'"
        ref="content"
        tabindex="-1"
        data-testid="progress-closed"
        class="mt-6 space-y-5"
      >
        <div
          class="charm p-5 font-body-serif text-stone-700 dark:text-stone-300"
        >
          <template v-if="reviewsOn">
            Your progress builds up here from your answers.
            <SignInAgain /> to see it, or practise with the flashcards below;
            until then they save nothing.
          </template>
          <template v-else>
            Your progress builds up here from your answers. To save them,
            <NuxtLink
              :to="`${docPath('development')}#reviews`"
              class="underline underline-offset-2"
              >set up the reviews</NuxtLink
            >. Until then, practise with the flashcards below; they save
            nothing.
          </template>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <NuxtLink
            v-for="deck in DECK_LINKS"
            :key="deck.id"
            :to="deck.to"
            class="charm charm--tile p-4 flex flex-col gap-1 hover:border-primary-500 transition-colors"
          >
            <span
              class="font-serif font-semibold text-stone-900 dark:text-white"
              >{{ deck.label }}</span
            >
            <span class="text-sm text-stone-600 dark:text-stone-400">{{
              deck.note
            }}</span>
          </NuxtLink>
        </div>
      </div>
      <ReviewTrouble
        v-else-if="trouble"
        ref="troubleBox"
        :trouble="trouble"
        @retry="retry"
      />
      <PageSkeleton v-else-if="!progress" />

      <div
        v-else-if="!answered"
        ref="content"
        tabindex="-1"
        data-testid="progress-empty"
        class="mt-6 space-y-5"
      >
        <div
          class="charm p-5 font-body-serif text-stone-700 dark:text-stone-300"
        >
          Nothing answered yet. Review a few words or practise some cards, and
          your progress will build up here.
        </div>
        <div class="flex flex-wrap gap-2">
          <NuxtLink :to="LEARN_TODAY_PATH" :class="[CHIP, CHIP_ON]"
            >Start today's reviews</NuxtLink
          >
          <NuxtLink
            v-for="deck in DECK_LINKS"
            :key="deck.id"
            :to="deck.to"
            :class="[CHIP, CHIP_OFF]"
            >{{ deck.label }}</NuxtLink
          >
        </div>
      </div>

      <div
        v-else
        ref="content"
        tabindex="-1"
        data-testid="progress"
        class="mt-4 sm:mt-6 space-y-8"
      >
        <!-- The views, as links: the view is in the address and nowhere else.
             Columns here and below are counted in rem, so larger text takes
             fewer of them. -->
        <nav
          data-testid="progress-tabs"
          aria-label="Progress sections"
          class="grid grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-1.5 sm:gap-2 text-sm"
        >
          <NuxtLink
            v-for="choice in PROGRESS_VIEWS"
            :key="choice.id"
            :to="choice.to"
            :data-testid="`progress-tab-${choice.id}`"
            :aria-current="view === choice.id ? 'page' : undefined"
            :class="[
              CHIP,
              'justify-center text-center',
              view === choice.id ? CHIP_ON : CHIP_OFF,
            ]"
            >{{ choice.label }}</NuxtLink
          >
        </nav>

        <p
          v-if="staleSince"
          role="status"
          data-testid="progress-stale"
          class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-stone-700 dark:text-stone-300"
        >
          Counted at {{ timeText(staleSince) }}. Counting again failed, so these
          may be behind.
          <button
            type="button"
            class="tap-row underline underline-offset-2 cursor-pointer"
            @click="refresh"
          >
            Count again
          </button>
        </p>

        <template v-if="view === 'all'">
          <!-- What is left today -->
          <div
            data-testid="progress-next"
            class="charm p-5 flex flex-wrap items-center justify-between gap-3"
          >
            <div class="font-body-serif text-stone-700 dark:text-stone-300">
              <p class="text-lg">{{ next.text }}</p>
              <p data-testid="progress-today" class="mt-1 text-sm">
                So far today: {{ answersText(today) }}.
                <template v-if="practisedToday?.answers">
                  Flashcard practice: {{ answersText(practisedToday) }}.
                </template>
              </p>
            </div>
            <UButton v-if="next.deck" :to="todayPath(next.deck)" size="md"
              >Start today's reviews</UButton
            >
            <UButton v-else :to="LEARN_BROWSE_PATH" size="md" variant="outline"
              >Practise more</UButton
            >
          </div>

          <ProgressStreak :streak="progress.streak" />

          <!-- Which way it is going -->
          <section aria-labelledby="recent-heading" class="space-y-3">
            <h2 id="recent-heading" class="section-title below-header">
              Your last {{ PROGRESS_RECENT_DAYS }} days
            </h2>
            <dl
              data-testid="progress-recent"
              class="grid grid-cols-[repeat(auto-fit,minmax(max(8rem,50%-0.5rem),1fr))] sm:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2 sm:gap-3"
            >
              <StatTile
                v-for="stat in recentStats(reviewDays, progress.practice?.days)"
                :key="stat.label"
                :label="stat.label"
                :value="stat.value"
                :note="`Previous ${PROGRESS_RECENT_DAYS} days: ${stat.before}`"
              />
            </dl>
          </section>
        </template>

        <ProgressPath v-if="view === 'all'" :levels="progress.levels" />

        <!-- The words, all time -->
        <dl
          v-if="view === 'words'"
          data-testid="progress-totals"
          class="grid grid-cols-[repeat(auto-fit,minmax(max(8rem,50%-0.5rem),1fr))] sm:grid-cols-4 gap-2 sm:gap-3"
        >
          <div
            v-for="stat in totals"
            :key="stat.label"
            class="charm charm--tile px-4 py-3 flex flex-col justify-between"
          >
            <dt class="kicker text-stone-600 dark:text-stone-400">
              {{ stat.label }}
            </dt>
            <dd class="text-3xl font-serif font-bold tabular-nums">
              {{ stat.value }}
            </dd>
          </div>
        </dl>

        <!-- At-a-glance overview for Words, Kanji, and Kana -->
        <section
          v-if="view === 'all'"
          aria-labelledby="overview-heading"
          class="space-y-3"
        >
          <h2 id="overview-heading" class="section-title below-header">
            At a glance
          </h2>
          <ProgressKey />
          <div
            data-testid="progress-overview"
            class="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <article
              v-for="card in overviewCards"
              :key="card.id"
              :data-testid="`progress-overview-${card.id}`"
              class="charm charm--tile p-4 flex flex-col gap-3"
            >
              <div class="flex items-baseline justify-between gap-2">
                <h3
                  class="font-serif font-bold text-lg text-stone-900 dark:text-white"
                >
                  {{ card.label }}
                </h3>
                <span
                  class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
                >
                  {{ percent(card.begun, card.open) }}
                  {{ card.id === "words" ? "started" : "seen" }}
                </span>
              </div>
              <div class="space-y-1.5">
                <ProgressBar
                  :begun="card.begun"
                  :known="card.known"
                  :open="card.open"
                />
                <p
                  class="text-sm tabular-nums text-stone-700 dark:text-stone-300"
                >
                  <strong class="font-semibold">{{
                    formatCount(card.begun)
                  }}</strong>
                  of {{ formatCount(card.open) }}
                  {{ card.id === "words" ? "started" : "seen" }}
                  <span class="text-stone-600 dark:text-stone-400">
                    ({{ formatCount(card.known) }} well known)
                  </span>
                </p>
                <p
                  v-if="card.reviewed"
                  class="text-sm tabular-nums text-stone-600 dark:text-stone-400"
                >
                  {{ card.reviewed }} started in {{ card.id }} reviews
                </p>
                <p
                  v-if="card.practised"
                  class="text-sm tabular-nums text-stone-600 dark:text-stone-400"
                >
                  {{ card.practised }} practised as flashcards
                </p>
              </div>
              <NuxtLink
                :to="card.to"
                class="mt-auto tap-row text-sm underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
                >{{ card.cta }}</NuxtLink
              >
            </article>
          </div>
        </section>

        <!-- Words section -->
        <template v-if="view === 'words'">
          <section aria-labelledby="known-heading" class="space-y-3">
            <h2 id="known-heading" class="section-title below-header">
              How well you know them
            </h2>
            <ul data-testid="progress-stages" class="space-y-3">
              <li v-for="stage in stages" :key="stage.label">
                <div class="flex justify-between gap-3 font-body-serif">
                  <span
                    >{{ stage.label }}
                    <span class="text-sm text-stone-600 dark:text-stone-400">{{
                      stage.note
                    }}</span></span
                  >
                  <span class="tabular-nums font-semibold"
                    >{{ formatCount(stage.count) }}
                    <span
                      class="text-xs font-normal text-stone-600 dark:text-stone-400"
                      >({{ percent(stage.count, progress.words.begun) }})</span
                    ></span
                  >
                </div>
                <MeterBar
                  class="mt-1"
                  :value="stage.count"
                  :of="progress.words.begun"
                />
              </li>
            </ul>
            <p
              v-if="recallText('word', progress.recall)"
              data-testid="progress-recall"
              class="text-sm text-stone-700 dark:text-stone-300"
            >
              {{ recallText("word", progress.recall) }}
            </p>
          </section>

          <section aria-labelledby="levels-heading" class="space-y-3">
            <h2 id="levels-heading" class="section-title below-header">
              By JLPT level
            </h2>
            <ProgressKey />
            <ProgressTable
              data-testid="progress-levels"
              heading="Level"
              :rows="levelRows"
            />
          </section>

          <section aria-labelledby="days-heading" class="space-y-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="days-heading" class="section-title below-header">
                Reviews in the last {{ PROGRESS_DAYS }} days
              </h2>
              <span
                class="text-sm tabular-nums text-stone-600 dark:text-stone-400"
              >
                {{ recentSummary }}
              </span>
            </div>
            <ProgressChart :days="progress.days" />
          </section>
          <ProgressPractice
            deck="word"
            noun="word"
            :to="LEARN_BROWSE_PATH"
            :practice="progress.practice && progress.practice.word"
          />
        </template>

        <!-- What is coming, and what to look at again -->
        <template v-if="view === 'all'">
          <section aria-labelledby="due-heading" class="space-y-3">
            <h2 id="due-heading" class="section-title below-header">
              Reviews in the next {{ PROGRESS_AHEAD_DAYS }} days
            </h2>
            <p class="text-sm text-stone-600 dark:text-stone-400">
              How many words, kanji and kana are due for review each day. Today
              includes any left over from earlier days.
            </p>
            <ul data-testid="progress-due" class="space-y-1.5 text-sm">
              <li
                v-for="day in due"
                :key="day.label"
                class="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3"
              >
                <span>{{ day.label }}</span>
                <span aria-hidden="true" class="block h-2"
                  ><span
                    class="block h-full rounded-r bg-primary-500"
                    :style="{ width: day.width }"
                /></span>
                <span class="text-right tabular-nums">{{ day.count }}</span>
              </li>
            </ul>
          </section>

          <section
            v-if="progress.hard.length"
            aria-labelledby="hard-heading"
            class="space-y-3"
          >
            <h2 id="hard-heading" class="section-title below-header">
              Words you miss most
            </h2>
            <p class="text-sm text-stone-600 dark:text-stone-400">
              Counted since your first review, beside how well you know each
              word now.
            </p>
            <ul data-testid="progress-hard" class="space-y-2">
              <li
                v-for="{ word, times, days } in progress.hard"
                :key="word.date"
                class="flex items-baseline justify-between gap-3 border-b border-stone-300/70 dark:border-stone-700/70 pb-2"
              >
                <span class="min-w-0 break-words"
                  ><NuxtLink
                    :to="`/words/${word.date}`"
                    lang="ja"
                    class="tap-target font-serif text-lg underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                    >{{ word.term }}</NuxtLink
                  >
                  <span class="ml-2 font-body-serif text-sm"
                    ><JaText :text="word.meaning" /></span
                ></span>
                <span
                  class="shrink-0 text-sm tabular-nums text-stone-600 dark:text-stone-400"
                  >{{ forgottenText(times, days) }}</span
                >
              </li>
            </ul>
            <UButton
              :to="revisePath('word')"
              data-testid="progress-revise"
              size="md"
              variant="outline"
              >Revise your weakest words</UButton
            >
          </section>

          <ProgressStamps :stamps="stamps" />
        </template>

        <!-- The kanji's and the kana's own reviews, then what the words show -->
        <ProgressDeck
          v-if="view === 'kanji' || view === 'kana'"
          :deck="view"
          :reviews="progress.decks && progress.decks[view]"
        />

        <!-- Kanji section -->
        <section
          v-if="view === 'kanji'"
          data-testid="progress-kanji"
          aria-labelledby="kanji-heading"
          class="space-y-3"
        >
          <h2 id="kanji-heading" class="section-title below-header">
            Kanji in your words
          </h2>
          <div class="charm charm--tile p-4 space-y-3">
            <p
              class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
            >
              The kanji in the words you have reviewed. One counts as well known
              once a word using it stays away {{ REVIEW_KNOWN_DAYS }} days or
              longer.
            </p>
            <ProgressKey />
            <div class="space-y-1.5">
              <div class="flex justify-between gap-3 text-sm tabular-nums">
                <span class="font-semibold">
                  {{ formatCount(progress.kanji.begun) }} of
                  {{ formatCount(progress.kanji.open) }} kanji seen
                </span>
                <span class="text-stone-600 dark:text-stone-400">
                  {{ percent(progress.kanji.begun, progress.kanji.open) }}
                </span>
              </div>
              <ProgressBar
                :begun="progress.kanji.begun"
                :known="progress.kanji.known"
                :open="progress.kanji.open"
                height-class="h-2.5"
              />
              <p
                class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
              >
                {{ formatCount(progress.kanji.known) }} well known ·
                {{ formatCount(progress.kanji.open - progress.kanji.begun) }}
                not seen yet
              </p>
            </div>
            <div class="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm">
              <NuxtLink
                :to="KANJI_CARDS_PATH"
                class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >Practise kanji flashcards</NuxtLink
              >
              <NuxtLink
                :to="SECTION_PATHS.kanji"
                class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >Browse the kanji index</NuxtLink
              >
            </div>
          </div>
          <h2 id="grades-heading" class="section-title below-header pt-5">
            By school grade
          </h2>
          <ProgressTable
            data-testid="progress-grades"
            heading="Grade"
            :rows="gradeRows"
          />
          <ProgressPractice
            class="pt-5"
            deck="kanji"
            noun="kanji"
            :to="KANJI_CARDS_PATH"
            :practice="progress.practice && progress.practice.kanji"
          />
        </section>

        <!-- Kana section -->
        <section
          v-if="view === 'kana'"
          data-testid="progress-kana"
          aria-labelledby="kana-heading"
          class="space-y-3"
        >
          <h2 id="kana-heading" class="section-title below-header">
            Kana in your words
          </h2>
          <div class="charm charm--tile p-4 space-y-4">
            <p
              class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
            >
              The kana in the spellings and readings of the words you have
              reviewed. One counts as well known once a word using it stays away
              {{ REVIEW_KNOWN_DAYS }} days or longer.
            </p>
            <ProgressKey />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                v-for="script in kanaScripts"
                :key="script.id"
                :data-testid="`progress-kana-${script.id}`"
                class="space-y-1.5"
              >
                <div class="flex justify-between gap-2 text-sm tabular-nums">
                  <span class="font-semibold">{{ script.label }}</span>
                  <span class="text-stone-600 dark:text-stone-400">
                    {{ script.begun }} / {{ script.open }} ({{
                      percent(script.begun, script.open)
                    }})
                  </span>
                </div>
                <ProgressBar
                  :begun="script.begun"
                  :known="script.known"
                  :open="script.open"
                />
                <p
                  class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
                >
                  {{ script.known }} well known
                </p>
                <p
                  v-if="script.unseen.length"
                  :data-testid="`progress-unseen-${script.id}`"
                  class="text-sm text-stone-700 dark:text-stone-300"
                >
                  Not seen yet:
                  <span lang="ja" class="font-serif text-base">{{
                    script.unseen.join(" ")
                  }}</span>
                </p>
              </div>
            </div>
            <div class="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm">
              <NuxtLink
                :to="KANA_CARDS_PATH"
                class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >Practise kana flashcards</NuxtLink
              >
              <NuxtLink
                :to="`${KANA_CARDS_PATH}&script=katakana`"
                class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >Katakana flashcards</NuxtLink
              >
              <NuxtLink
                :to="SECTION_PATHS.kana"
                class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >Open the kana chart</NuxtLink
              >
            </div>
          </div>
          <ProgressPractice
            class="pt-5"
            deck="kana"
            noun="kana"
            :to="KANA_CARDS_PATH"
            :practice="progress.practice && progress.practice.kana"
          />
        </section>
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { formatCount } from "~~/shared/count";
import { computed, nextTick, ref } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import JaText from "../components/JaText.vue";
import MeterBar from "../components/MeterBar.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import ProgressBar from "../components/ProgressBar.vue";
import ProgressChart from "../components/ProgressChart.vue";
import ProgressDeck from "../components/ProgressDeck.vue";
import ProgressKey from "../components/ProgressKey.vue";
import ProgressPractice from "../components/ProgressPractice.vue";
import ProgressPath from "../components/ProgressPath.vue";
import ProgressStamps from "../components/ProgressStamps.vue";
import ProgressStreak from "../components/ProgressStreak.vue";
import ProgressTable from "../components/ProgressTable.vue";
import StatTile from "../components/StatTile.vue";
import SignInAgain from "../components/SignInAgain.vue";
import ReviewTrouble from "../components/ReviewTrouble.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useReviewsOn } from "../composables/useReviews";
import { useProgress } from "../composables/useProgress";
import { nothingFocused } from "../utils/keys";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { KANJI_DECKS } from "../utils/learn";
import {
  STAGE_LABELS,
  addDaysUp,
  addDueUp,
  answersText,
  dayLabel,
  everyDeck,
  forgottenText,
  nextStep,
  percent,
  recallText,
  recentStats,
  share,
} from "../utils/progress";
import { learnPath, revisePath, todayPath } from "../utils/seo";
import { docPath } from "~~/shared/docs";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_RECENT_DAYS,
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
} from "~~/shared/limits";
import {
  KANA_CARDS_PATH,
  KANJI_CARDS_PATH,
  LEARN_BROWSE_PATH,
  LEARN_TODAY_PATH,
  PROGRESS_PATH,
  PROGRESS_VIEWS,
  SECTION_PATHS,
} from "~~/shared/nav";
import { CARD_DECKS } from "~~/shared/review";
import { stampsOf } from "~~/shared/streak";

/**
 * What your saved answers add up to across words, kanji, and kana. The
 * page's HTML holds no numbers: the browser asks for them, and only you, signed in,
 * is answered.
 */
const reviewsOn = useReviewsOn();
const { progress, trouble, staleSince, load, refresh } = useProgress();

/** “Try again” leaves the page when pressed, so what it brought takes the
 *  focus, unless the reader has moved it meanwhile; if it failed again, the
 *  button does. */
const content = ref<HTMLElement | null>(null);
const troubleBox = ref<{ $el: HTMLElement } | null>(null);
const retry = async () => {
  await load();
  await nextTick();
  if (!nothingFocused()) return;
  const target =
    content.value ?? troubleBox.value?.$el.querySelector<HTMLElement>("button");
  target?.focus({ preventScroll: true });
};

const route = useRoute();
/** The view in the address (`?view=kanji`); anything else is all of them. */
const view = computed(
  () => PROGRESS_VIEWS.find((v) => v.id === route?.query?.view)?.id ?? "all",
);
/** Any answer is saved, in the reviews or on the free cards. */
const answered = computed(() => {
  const p = progress.value;
  const decks = p?.practice;
  return (
    !!p?.answers ||
    !!p?.decks?.kanji.answers ||
    !!p?.decks?.kana.answers ||
    (!!decks && CARD_DECKS.some((deck) => decks[deck].answers > 0))
  );
});
/** The page opens with the next step, whose link the introduction then drops. */
const leads = computed(
  () => view.value === "all" && !trouble.value && answered.value,
);

const stamps = computed(() => {
  const p = progress.value!;
  const { word, kanji, kana } = p.practice ?? {};
  const practised = [word, kanji, kana].map((deck) => deck?.answers ?? 0);
  const answers = [
    p.answers,
    p.decks?.kanji.answers ?? 0,
    p.decks?.kana.answers ?? 0,
    ...practised,
  ].reduce((n, count) => n + count, 0);
  return stampsOf({
    streak: p.streak.longest,
    answers,
    word: p.words.known,
    kanji: p.decks?.kanji.known ?? 0,
    kana: p.decks?.kana.known ?? 0,
  });
});

const DECK_LINKS = [
  {
    id: "words",
    label: "Words flashcards",
    note: "Practise open words by JLPT level.",
    to: LEARN_BROWSE_PATH,
  },
  {
    id: "kanji",
    label: "Kanji flashcards",
    note: "Recall readings and meanings by grade.",
    to: KANJI_CARDS_PATH,
  },
  {
    id: "kana",
    label: "Kana flashcards",
    note: "Drill hiragana and katakana sounds.",
    to: KANA_CARDS_PATH,
  },
] as const;

const reviewed = computed(() => everyDeck(progress.value!));
const next = computed(() => nextStep(reviewed.value));
const reviewDays = computed(() => addDaysUp(reviewed.value.map((d) => d.days)));
const today = computed(
  () => reviewDays.value.at(-1) ?? { answers: 0, knew: 0 },
);
const practisedToday = computed(() => progress.value!.practice?.days.at(-1));
const timeText = (at: Date) =>
  at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const levelRows = computed(() =>
  progress.value!.levels.map((l) => ({
    ...l,
    label: l.level,
    to: learnPath({ level: [l.level] }),
  })),
);
const gradeRows = computed(() =>
  progress.value!.kanji.grades.flatMap((grade) => {
    const deck = KANJI_DECKS.find((d) => d.group === grade.group);
    return deck
      ? [
          {
            ...grade,
            label: deck.numbered ? `Grade ${deck.label}` : deck.label,
            to: deck.to,
          },
        ]
      : [];
  }),
);

const totals = computed(() => {
  const p = progress.value!;
  return [
    { label: "Words started", value: p.words.begun },
    { label: "Words well known", value: p.words.known },
    { label: "Reviews", value: p.answers },
    { label: "Days studied", value: p.studiedDays },
  ];
});

const overviewCards = computed(() => {
  const p = progress.value!;
  const openWords = p.levels.reduce((sum, l) => sum + l.open, 0);
  const kanaBegun = p.kana.hiragana.begun + p.kana.katakana.begun;
  const kanaKnown = p.kana.hiragana.known + p.kana.katakana.known;
  const kanaOpen = p.kana.hiragana.open + p.kana.katakana.open;
  return [
    {
      id: "words",
      label: "Words",
      begun: p.words.begun,
      known: p.words.known,
      open: openWords,
      reviewed: 0,
      practised: p.practice?.word.cards,
      to: LEARN_BROWSE_PATH,
      cta: "Practise words",
    },
    {
      id: "kanji",
      label: "Kanji",
      begun: p.kanji.begun,
      known: p.kanji.known,
      open: p.kanji.open,
      reviewed: p.decks?.kanji.begun,
      practised: p.practice?.kanji.cards,
      to: KANJI_CARDS_PATH,
      cta: "Practise kanji",
    },
    {
      id: "kana",
      label: "Kana",
      begun: kanaBegun,
      known: kanaKnown,
      open: kanaOpen,
      reviewed: p.decks?.kana.begun,
      practised: p.practice?.kana.cards,
      to: KANA_CARDS_PATH,
      cta: "Practise kana",
    },
  ];
});

const kanaScripts = computed(() => {
  const { hiragana, katakana } = progress.value!.kana;
  return [
    { id: "hiragana", label: "Hiragana", ...hiragana },
    { id: "katakana", label: "Katakana", ...katakana },
  ];
});

const stages = computed(() => {
  const { learning, growing, known } = progress.value!.words;
  return [
    {
      label: STAGE_LABELS.learning,
      note: `back within ${REVIEW_GROWING_DAYS} days`,
      count: learning,
    },
    {
      label: STAGE_LABELS.growing,
      note: `back within ${REVIEW_KNOWN_DAYS} days`,
      count: growing,
    },
    {
      label: STAGE_LABELS.known,
      note: `away ${REVIEW_KNOWN_DAYS} days or longer`,
      count: known,
    },
  ];
});

const recentSummary = computed(() => {
  const { days } = progress.value!;
  const answers = days.reduce((n, d) => n + d.answers, 0);
  const knew = days.reduce((n, d) => n + d.knew, 0);
  if (!answers) return `No answers in these ${PROGRESS_DAYS} days`;
  return `${answers} ${answers === 1 ? "answer" : "answers"} · ${percent(knew, answers)} remembered`;
});

const due = computed(() => {
  const list = addDueUp(reviewed.value.map((d) => d.due));
  const most = Math.max(1, ...list.map((d) => d.count));
  return list.map((d, i) => ({
    label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d.date),
    count: d.count,
    width: share(d.count, most),
  }));
});

usePageSeo({
  title: "Your progress",
  description: "What your answers add up to.",
  path: PROGRESS_PATH,
  noindex: true,
});
</script>
