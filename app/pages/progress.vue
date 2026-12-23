<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-8 sm:pt-6 flex-1"
    >
      <PageHero kicker="Learn" title="Your progress" compact>
        What your reviews add up to across words, kanji, and kana.
        <NuxtLink
          :to="LEARN_TODAY_PATH"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >Go to today's reviews</NuxtLink
        >.
      </PageHero>

      <div
        v-if="trouble === 'closed'"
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
      <ReviewTrouble v-else-if="trouble" :trouble="trouble" @retry="load" />
      <PageSkeleton v-else-if="!progress" />

      <div
        v-else-if="!progress.answers"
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

      <div v-else data-testid="progress" class="mt-4 sm:mt-6 space-y-8">
        <!-- Section filter tabs -->
        <nav
          data-testid="progress-tabs"
          aria-label="Progress sections"
          class="grid grid-cols-4 gap-1.5 sm:gap-2 text-sm"
        >
          <button
            v-for="tab in TABS"
            :key="tab.id"
            type="button"
            :data-testid="`progress-tab-${tab.id}`"
            :aria-pressed="activeTab === tab.id"
            :class="[
              CHIP,
              'justify-center text-center',
              activeTab === tab.id ? CHIP_ON : CHIP_OFF,
            ]"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </nav>

        <!-- Primary stats -->
        <dl class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <div
            v-for="stat in totals"
            :key="stat.label"
            class="charm charm--tile px-4 py-3"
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
          v-if="activeTab === 'all'"
          aria-labelledby="overview-heading"
          class="space-y-3"
        >
          <h2 id="overview-heading" class="section-title below-header">
            At a glance
          </h2>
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
                </span>
              </div>
              <div class="space-y-1.5">
                <div
                  aria-hidden="true"
                  class="relative charm-bar h-2 w-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
                >
                  <span
                    class="absolute inset-y-0 left-0 bg-primary-500/35"
                    :style="{ width: share(card.begun, card.open) }"
                  />
                  <span
                    class="absolute inset-y-0 left-0 bg-primary-500"
                    :style="{ width: share(card.known, card.open) }"
                  />
                </div>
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
        <template v-if="activeTab === 'all' || activeTab === 'words'">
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
            <div class="charm charm--tile charm--scroll">
              <table
                data-testid="progress-levels"
                class="w-full border-collapse font-sans text-sm tabular-nums"
              >
                <thead>
                  <tr
                    class="text-left text-xs text-stone-600 dark:text-stone-400"
                  >
                    <th scope="col" class="px-3 py-2 font-semibold">Level</th>
                    <th
                      scope="col"
                      class="px-3 py-2 font-semibold w-28 sm:w-36"
                    >
                      Progress
                    </th>
                    <th scope="col" class="px-3 py-2 font-semibold text-right">
                      Begun
                    </th>
                    <th scope="col" class="px-3 py-2 font-semibold text-right">
                      Well known
                    </th>
                    <th scope="col" class="px-3 py-2 font-semibold text-right">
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
                    <th scope="row" class="px-3 py-2 text-left font-semibold">
                      {{ row.level }}
                    </th>
                    <td class="px-3 py-2">
                      <span
                        aria-hidden="true"
                        class="relative block charm-bar h-2 bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
                      >
                        <span
                          class="absolute inset-y-0 left-0 bg-primary-500/35"
                          :style="{ width: share(row.begun, row.open) }"
                        />
                        <span
                          class="absolute inset-y-0 left-0 bg-primary-500"
                          :style="{ width: share(row.known, row.open) }"
                        />
                      </span>
                    </td>
                    <td class="px-3 py-2 text-right">{{ row.begun }}</td>
                    <td class="px-3 py-2 text-right">{{ row.known }}</td>
                    <td class="px-3 py-2 text-right">{{ row.open }}</td>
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
                {{ shownDay.text }}
              </p>
              <!-- The table below says the same to a screen reader. -->
              <div
                aria-hidden="true"
                data-testid="progress-chart"
                class="mt-2 flex h-28 items-stretch border-b border-stone-400 dark:border-stone-600"
                @pointerleave="pointed = null"
              >
                <span
                  v-for="(day, i) in days"
                  :key="day.label"
                  class="flex flex-1 items-end px-px cursor-pointer hover:bg-stone-500/10"
                  :class="pointed === i && 'bg-stone-500/15'"
                  @pointerenter="pointed = i"
                  @click="pointed = i"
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
              <details class="mt-2 text-sm">
                <summary class="tap-row cursor-pointer underline">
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

          <section aria-labelledby="due-heading" class="space-y-3">
            <h2 id="due-heading" class="section-title below-header">
              Coming back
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
                  >{{ times }} times</span
                >
              </li>
            </ul>
          </section>
        </template>

        <!-- Kanji section -->
        <section
          v-if="activeTab === 'all' || activeTab === 'kanji'"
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
              <div
                aria-hidden="true"
                class="relative charm-bar h-2.5 w-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
              >
                <span
                  class="absolute inset-y-0 left-0 bg-primary-500/35"
                  :style="{
                    width: share(progress.kanji.begun, progress.kanji.open),
                  }"
                />
                <span
                  class="absolute inset-y-0 left-0 bg-primary-500"
                  :style="{
                    width: share(progress.kanji.known, progress.kanji.open),
                  }"
                />
              </div>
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
          v-if="activeTab === 'all' || activeTab === 'kana'"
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
                <div
                  aria-hidden="true"
                  class="relative charm-bar h-2 w-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
                >
                  <span
                    class="absolute inset-y-0 left-0 bg-primary-500/35"
                    :style="{ width: share(script.begun, script.open) }"
                  />
                  <span
                    class="absolute inset-y-0 left-0 bg-primary-500"
                    :style="{ width: share(script.known, script.open) }"
                  />
                </div>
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
import { computed, ref } from "vue";
import AppShell from "../components/AppShell.vue";
import JaText from "../components/JaText.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import ReviewTrouble from "../components/ReviewTrouble.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useProgress } from "../composables/useProgress";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import {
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
  SECTION_PATHS,
} from "~~/shared/nav";

/**
 * What the owner's saved reviews add up to across words, kanji, and kana. The
 * page itself is the same for everyone and holds no numbers: the browser asks
 * for them, and only the owner is answered.
 */
const { progress, trouble, load } = useProgress();

type ProgressTab = "all" | "words" | "kanji" | "kana";
const TABS: readonly { id: ProgressTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "words", label: "Words" },
  { id: "kanji", label: "Kanji" },
  { id: "kana", label: "Kana" },
];
const activeTab = ref<ProgressTab>("all");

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
const percent = (n: number, of: number) =>
  `${of ? Math.round((100 * n) / of) : 0}%`;

const totals = computed(() => {
  const p = progress.value!;
  return [
    { label: "Words begun", value: p.words.begun },
    { label: "Well known", value: p.words.known },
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
const recentSummary = computed(() => {
  const totalAnswers = days.value.reduce((s, d) => s + d.answers, 0);
  const totalKnew = days.value.reduce((s, d) => s + d.knew, 0);
  if (!totalAnswers) return "No answers in this window";
  return `${totalAnswers} answers · ${percent(totalKnew, totalAnswers)} remembered`;
});

/** The day under the pointer, or today. */
const pointed = ref<number | null>(null);
const shownDay = computed(() => {
  const last = days.value.length - 1;
  const at = pointed.value ?? last;
  const { label, answers, knew } = days.value[at]!;
  const said = answers
    ? `${answers} ${answers === 1 ? "answer" : "answers"}, ${knew} remembered`
    : "no answers";
  return { text: `${at === last ? "Today" : label}: ${said}` };
});

const due = computed(() => {
  const list = progress.value!.due;
  const most = Math.max(1, ...list.map((d) => d.count));
  return list.map((d, i) => ({
    label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d.date),
    count: d.count,
    width: share(d.count, most),
  }));
});

usePageSeo({
  title: "Your progress",
  description: "What the owner's reviews add up to.",
  path: PROGRESS_PATH,
  noindex: true,
});
</script>
