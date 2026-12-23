<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-8 sm:pt-6 flex-1"
    >
      <PageHero kicker="Learn" title="Your progress" compact>
        What your reviews add up to across words, kanji, and kana.
        <template v-if="!leads">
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
          There is no progress to show here: only the owner's reviews are saved,
          and they are not open to you or not set up.
          <NuxtLink :to="LEARN_BROWSE_PATH" class="underline underline-offset-2"
            >The flashcards are open to everyone</NuxtLink
          >.
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <NuxtLink
            v-for="deck in PRACTICE_DECKS"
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
        v-else-if="!progress.answers"
        ref="content"
        tabindex="-1"
        data-testid="progress-empty"
        class="mt-6 space-y-5"
      >
        <div
          class="charm p-5 font-body-serif text-stone-700 dark:text-stone-300"
        >
          No answers saved yet. Review a few words and your progress across
          words, kanji, and kana will be counted here.
        </div>
        <div class="flex flex-wrap gap-2">
          <NuxtLink :to="LEARN_TODAY_PATH" :class="[CHIP, CHIP_ON]"
            >Start today's reviews</NuxtLink
          >
          <NuxtLink
            v-for="deck in PRACTICE_DECKS"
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

        <!-- The next step -->
        <div
          v-if="view === 'all'"
          data-testid="progress-next"
          class="charm p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <p class="font-body-serif text-stone-700 dark:text-stone-300">
            {{ nextStep }}
          </p>
          <UButton :to="LEARN_TODAY_PATH" size="md"
            >Start today's reviews</UButton
          >
        </div>

        <!-- Primary stats -->
        <dl
          v-if="view === 'all' || view === 'words'"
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
                  {{ percent(card.begun, card.open) }} seen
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
                  <strong class="font-semibold">{{ card.begun }}</strong> of
                  {{ card.open }} seen
                  <span class="text-stone-600 dark:text-stone-400">
                    ({{ card.known }} well known)
                  </span>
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
                    >{{ stage.count }}
                    <span
                      class="text-xs font-normal text-stone-600 dark:text-stone-400"
                      >({{ percent(stage.count, progress.words.begun) }})</span
                    ></span
                  >
                </div>
                <span
                  aria-hidden="true"
                  class="mt-1 block charm-bar h-2 bg-stone-200/70 dark:bg-stone-800"
                  ><span
                    class="block h-full bg-primary-500"
                    :style="{
                      width: share(stage.count, progress.words.begun),
                    }"
                /></span>
              </li>
            </ul>
          </section>

          <section aria-labelledby="levels-heading" class="space-y-3">
            <h2 id="levels-heading" class="section-title below-header">
              By JLPT level
            </h2>
            <ProgressKey />
            <div class="charm charm--tile charm--scroll">
              <table
                data-testid="progress-levels"
                class="w-full border-collapse font-sans text-sm tabular-nums"
              >
                <thead>
                  <tr
                    class="text-left text-xs text-stone-600 dark:text-stone-400"
                  >
                    <th scope="col" class="px-2 sm:px-3 py-2 font-semibold">
                      Level
                    </th>
                    <th
                      scope="col"
                      class="px-2 sm:px-3 py-2 font-semibold w-28 sm:w-36"
                    >
                      Progress
                    </th>
                    <th
                      scope="col"
                      class="px-2 sm:px-3 py-2 font-semibold text-right"
                    >
                      Begun
                    </th>
                    <th
                      scope="col"
                      class="px-2 sm:px-3 py-2 font-semibold text-right"
                    >
                      Well known
                    </th>
                    <th
                      scope="col"
                      class="px-2 sm:px-3 py-2 font-semibold text-right"
                    >
                      Words open
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="row in progress.levels"
                    :key="row.level"
                    class="border-t border-stone-300/70 dark:border-stone-700/70"
                  >
                    <th
                      scope="row"
                      class="px-2 sm:px-3 py-2 text-left font-semibold"
                    >
                      {{ row.level }}
                    </th>
                    <td class="px-2 sm:px-3 py-2">
                      <ProgressBar
                        :begun="row.begun"
                        :known="row.known"
                        :open="row.open"
                      />
                    </td>
                    <td class="px-2 sm:px-3 py-2 text-right">
                      {{ row.begun }}
                    </td>
                    <td class="px-2 sm:px-3 py-2 text-right">
                      {{ row.known }}
                    </td>
                    <td class="px-2 sm:px-3 py-2 text-right">{{ row.open }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="days-heading" class="space-y-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="days-heading" class="section-title below-header">
                Answers in the last {{ PROGRESS_DAYS }} days
              </h2>
              <span
                class="text-sm tabular-nums text-stone-600 dark:text-stone-400"
              >
                {{ recentSummary }}
              </span>
            </div>
            <div class="charm charm--tile p-4">
              <p
                data-testid="progress-day"
                class="text-sm text-stone-700 dark:text-stone-300"
              >
                {{ daySummary(shownDay) }}
              </p>
              <template v-if="days.length">
                <!-- One control as wide as the chart, not a target per bar: a bar is
                     narrower than a finger. -->
                <div
                  data-testid="progress-chart"
                  role="slider"
                  tabindex="0"
                  :aria-label="`Daily answers for the last ${PROGRESS_DAYS} days`"
                  aria-valuemin="1"
                  :aria-valuemax="days.length"
                  :aria-valuenow="shownDay + 1"
                  :aria-valuetext="daySummary(shownDay)"
                  class="mt-2 flex h-28 touch-pan-y items-stretch cursor-pointer border-b border-stone-400 dark:border-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                  @pointerdown="onPress"
                  @pointermove="onMove"
                  @click="onTap"
                  @pointerleave="onLeave"
                  @keydown="onChartKey"
                >
                  <span
                    v-for="(day, i) in days"
                    :key="day.label"
                    class="flex min-w-0 flex-1 items-end px-px"
                    :class="pointed === i && 'bg-stone-500/15'"
                  >
                    <span
                      class="block w-full rounded-t bg-primary-500"
                      :style="{ height: day.height }"
                    />
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  class="mt-1 flex justify-between text-xs text-stone-600 dark:text-stone-400"
                >
                  <span>{{ days[0]!.label }}</span><span>Today</span>
                </div>
              </template>
              <details v-if="studied.length" class="mt-2 text-sm">
                <summary class="cursor-pointer touch:py-3 underline">
                  Show the numbers
                </summary>
                <table
                  class="mt-2 w-full border-collapse tabular-nums"
                  data-testid="progress-days"
                >
                  <thead>
                    <tr class="text-left text-xs">
                      <th scope="col" class="py-1">Day</th>
                      <th scope="col" class="py-1 text-right">Answers</th>
                      <th scope="col" class="py-1 text-right">Remembered</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="day in studied"
                      :key="day.label"
                      class="border-t border-stone-300/70 dark:border-stone-700/70"
                    >
                      <th scope="row" class="py-1 text-left font-normal">
                        {{ day.label }}
                      </th>
                      <td class="py-1 text-right">{{ day.answers }}</td>
                      <td class="py-1 text-right">{{ day.knew }}</td>
                    </tr>
                  </tbody>
                </table>
              </details>
            </div>
          </section>
        </template>

        <!-- What comes next and what is hard, on both views of the words -->
        <template v-if="view === 'all' || view === 'words'">
          <section aria-labelledby="due-heading" class="space-y-3">
            <h2 id="due-heading" class="section-title below-header">
              Due in the next {{ PROGRESS_AHEAD_DAYS }} days
            </h2>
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
              Forgotten most often
            </h2>
            <ul data-testid="progress-hard" class="space-y-2">
              <li
                v-for="{ word, times } in progress.hard"
                :key="word.date"
                class="flex items-baseline justify-between gap-3 border-b border-stone-300/70 dark:border-stone-700/70 pb-2"
              >
                <span class="min-w-0 break-words"
                  ><NuxtLink
                    :to="`/words/${word.date}`"
                    lang="ja"
                    class="tap-row font-serif text-lg underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                    >{{ word.term }}</NuxtLink
                  >
                  <span class="ml-2 font-body-serif text-sm"
                    ><JaText :text="word.meaning" /></span
                ></span>
                <span
                  class="shrink-0 text-sm tabular-nums text-stone-600 dark:text-stone-400"
                  >{{ times === 1 ? "1 time" : `${times} times` }}</span
                >
              </li>
            </ul>
          </section>
        </template>

        <!-- Kanji section -->
        <section
          v-if="view === 'kanji'"
          data-testid="progress-kanji"
          aria-labelledby="kanji-heading"
          class="space-y-3"
        >
          <h2 id="kanji-heading" class="section-title below-header">Kanji</h2>
          <div class="charm charm--tile p-4 space-y-3">
            <p
              class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
            >
              Distinct kanji appearing in the words you have reviewed. A kanji
              counts as well known once at least one word using it stays away
              {{ REVIEW_KNOWN_DAYS }} days or longer.
            </p>
            <ProgressKey />
            <div class="space-y-1.5">
              <div class="flex justify-between gap-3 text-sm tabular-nums">
                <span class="font-semibold">
                  {{ progress.kanji.begun }} of {{ progress.kanji.open }} kanji
                  seen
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
                {{ progress.kanji.known }} well known ·
                {{ Math.max(0, progress.kanji.begun - progress.kanji.known) }}
                in progress ·
                {{ Math.max(0, progress.kanji.open - progress.kanji.begun) }}
                not yet seen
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
        </section>

        <!-- Kana section -->
        <section
          v-if="view === 'kana'"
          data-testid="progress-kana"
          aria-labelledby="kana-heading"
          class="space-y-3"
        >
          <h2 id="kana-heading" class="section-title below-header">Kana</h2>
          <div class="charm charm--tile p-4 space-y-4">
            <p
              class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
            >
              Distinct hiragana and katakana appearing in the spellings and
              readings of the words you have reviewed. The kana flashcards
              themselves keep nothing.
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
        </section>
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import JaText from "../components/JaText.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import ProgressBar from "../components/ProgressBar.vue";
import ProgressKey from "../components/ProgressKey.vue";
import ReviewTrouble from "../components/ReviewTrouble.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useProgress } from "../composables/useProgress";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { percentText } from "~~/shared/catalogue";
import { wordNoun } from "~~/shared/count";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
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

/**
 * What the owner's saved reviews add up to across words, kanji, and kana. The
 * page itself is the same for everyone and holds no numbers: the browser asks
 * for them, and only the owner is answered.
 */
const { progress, trouble, load } = useProgress();

/** “Try again” leaves the page when pressed, so what it brought takes the
 *  focus, unless the reader has moved it meanwhile; if it failed again, the
 *  button does. */
const content = ref<HTMLElement | null>(null);
const troubleBox = ref<{ $el: HTMLElement } | null>(null);
const retry = async () => {
  await load();
  await nextTick();
  if (document.activeElement !== document.body) return;
  const target =
    content.value ?? troubleBox.value?.$el.querySelector<HTMLElement>("button");
  target?.focus({ preventScroll: true });
};

const route = useRoute();
/** The view in the address (`?view=kanji`); anything else is all of them. */
const view = computed(
  () => PROGRESS_VIEWS.find((v) => v.id === route?.query?.view)?.id ?? "all",
);
/** The page opens with the next step, whose link the introduction then drops. */
const leads = computed(
  () => view.value === "all" && !trouble.value && !!progress.value?.answers,
);

const PRACTICE_DECKS = [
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

const share = (n: number, of: number) => `${of ? (100 * n) / of : 0}%`;
const percent = (n: number, of: number) => percentText(n, of) || "0%";

const totals = computed(() => {
  const p = progress.value!;
  return [
    { label: "Words begun", value: p.words.begun },
    { label: "Words well known", value: p.words.known },
    { label: "Answers", value: p.answers },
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
      to: LEARN_BROWSE_PATH,
      cta: "Practise words",
    },
    {
      id: "kanji",
      label: "Kanji",
      begun: p.kanji.begun,
      known: p.kanji.known,
      open: p.kanji.open,
      to: KANJI_CARDS_PATH,
      cta: "Practise kanji",
    },
    {
      id: "kana",
      label: "Kana",
      begun: kanaBegun,
      known: kanaKnown,
      open: kanaOpen,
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
      label: "Learning",
      note: `back within ${REVIEW_GROWING_DAYS} days`,
      count: learning,
    },
    {
      label: "Growing",
      note: `back within ${REVIEW_KNOWN_DAYS} days`,
      count: growing,
    },
    {
      label: "Well known",
      note: `away ${REVIEW_KNOWN_DAYS} days or longer`,
      count: known,
    },
  ];
});

/** A day as "Dec 23"; its date is a day in Japan, so no time zone moves it. */
const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const dayLabel = (iso: string) => dayFormat.format(new Date(iso));

const days = computed(() => {
  const list = progress.value!.days;
  const most = Math.max(1, ...list.map((d) => d.answers));
  return list.map((d) => ({
    label: dayLabel(d.date),
    answers: d.answers,
    knew: d.knew,
    height: share(d.answers, most),
  }));
});
const studied = computed(() =>
  days.value.filter((d) => d.answers > 0).reverse(),
);
const NO_ANSWERS = `No answers in these ${PROGRESS_DAYS} days`;
const recentSummary = computed(() => {
  const totalAnswers = days.value.reduce((s, d) => s + d.answers, 0);
  const totalKnew = days.value.reduce((s, d) => s + d.knew, 0);
  if (!totalAnswers) return NO_ANSWERS;
  return `${totalAnswers} ${totalAnswers === 1 ? "answer" : "answers"} · ${percent(totalKnew, totalAnswers)} remembered`;
});

const daySummary = (at: number) => {
  const last = days.value.length - 1;
  const entry = days.value[at];
  if (!entry) return NO_ANSWERS;
  const { label, answers, knew } = entry;
  const said = answers
    ? `${answers} ${answers === 1 ? "answer" : "answers"}, ${knew} remembered`
    : "no answers";
  return `${at === last ? "Today" : label}: ${said}`;
};

/** How far a finger goes sideways before it is sliding, not tapping. */
const SLIDE_PX = 6;

/** The day picked on the chart, by pointer or key; today until then. */
const pointed = ref<number | null>(null);
const shownDay = computed(() => pointed.value ?? days.value.length - 1);
const point = (at: number) => {
  pointed.value = Math.min(days.value.length - 1, Math.max(0, at));
};
const pointAt = (event: MouseEvent) => {
  const { left, width } = (
    event.currentTarget as HTMLElement
  ).getBoundingClientRect();
  if (width)
    point(Math.floor(((event.clientX - left) / width) * days.value.length));
};
/** A finger may be here only to scroll the page, so it picks a day by a tap or
 *  by sliding more sideways than down; a mouse picks as it moves. */
const press = { x: 0, y: 0, slides: false };
const onPress = (event: PointerEvent) => {
  if (event.pointerType !== "touch") return pointAt(event);
  Object.assign(press, { x: event.clientX, y: event.clientY, slides: false });
};
const onMove = (event: PointerEvent) => {
  if (event.pointerType === "touch" && !press.slides) {
    const across = Math.abs(event.clientX - press.x);
    press.slides =
      across > SLIDE_PX && across > Math.abs(event.clientY - press.y);
    if (!press.slides) return;
  }
  pointAt(event);
};
/** A press made by a script or a screen reader has no place on the chart. */
const onTap = (event: MouseEvent) => {
  if (event.detail) pointAt(event);
};
/** A mouse that leaves gives today back; a lifted finger keeps its day. */
const onLeave = (event: PointerEvent) => {
  if (event.pointerType === "mouse") pointed.value = null;
};
const onChartKey = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const keys: Record<string, number> = {
    ArrowLeft: shownDay.value - 1,
    ArrowDown: shownDay.value - 1,
    ArrowRight: shownDay.value + 1,
    ArrowUp: shownDay.value + 1,
    Home: 0,
    End: days.value.length - 1,
  };
  const at = keys[event.key];
  if (at === undefined) return;
  event.preventDefault();
  point(at);
};

const due = computed(() => {
  const list = progress.value!.due;
  const most = Math.max(1, ...list.map((d) => d.count));
  return list.map((d, i) => ({
    label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d.date),
    count: d.count,
    width: share(d.count, most),
  }));
});

/** What to do now, from the words due today (those overdue included). New words
 *  are not in that count, so nothing due is never nothing to do. */
const nextStep = computed(() => {
  const list = progress.value!.due;
  const say = (n: number, when: string) =>
    `${n} ${wordNoun(n)} ${n === 1 ? "is" : "are"} due ${when}`;
  const now = list[0]?.count ?? 0;
  if (now) return `${say(now, "today")}.`;
  const at = list.findIndex((d) => d.count > 0);
  const next =
    at < 0
      ? ""
      : `; ${say(list[at]!.count, at === 1 ? "tomorrow" : `on ${dayLabel(list[at]!.date)}`)}`;
  return `Nothing is due today${next}. New words are not in this count.`;
});

usePageSeo({
  title: "Your progress",
  description: "What the owner's reviews add up to.",
  path: PROGRESS_PATH,
  noindex: true,
});
</script>
