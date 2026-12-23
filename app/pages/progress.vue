<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-8 sm:pt-6 flex-1"
    >
      <PageHero kicker="Learn" title="Your progress" compact>
        What your reviews add up to.
        <NuxtLink
          :to="LEARN_TODAY_PATH"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >Go to today's reviews</NuxtLink
        >.
      </PageHero>

      <div
        v-if="trouble === 'closed'"
        data-testid="progress-closed"
        class="charm mt-6 p-5 font-body-serif text-stone-700 dark:text-stone-300"
      >
        There is no progress to show here: only the owner's reviews are saved,
        and they are not open to you or not set up.
        <NuxtLink :to="LEARN_BROWSE_PATH" class="underline underline-offset-2"
          >The flashcards are open to everyone</NuxtLink
        >.
      </div>
      <ReviewTrouble v-else-if="trouble" :trouble="trouble" @retry="load" />
      <PageSkeleton v-else-if="!progress" />

      <div
        v-else-if="!progress.answers"
        data-testid="progress-empty"
        class="charm mt-6 p-5 font-body-serif text-stone-700 dark:text-stone-300"
      >
        No answers saved yet. Review a few words and they will be counted here.
      </div>

      <div v-else data-testid="progress" class="mt-4 sm:mt-6 space-y-8">
        <dl class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <div
            v-for="stat in totals"
            :key="stat.label"
            class="charm charm--tile px-4 py-3"
          >
            <dt class="kicker text-stone-600 dark:text-stone-400">
              {{ stat.label }}
            </dt>
            <dd class="text-3xl font-serif font-bold">{{ stat.value }}</dd>
          </div>
        </dl>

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
                <span class="tabular-nums font-semibold">{{
                  stage.count
                }}</span>
              </div>
              <span
                aria-hidden="true"
                class="mt-1 block charm-bar h-2 bg-stone-200/70 dark:bg-stone-800"
                ><span
                  class="block h-full bg-primary-500"
                  :style="{ width: share(stage.count, progress.words.begun) }"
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
                  <td class="px-3 py-2 text-right">{{ row.begun }}</td>
                  <td class="px-3 py-2 text-right">{{ row.known }}</td>
                  <td class="px-3 py-2 text-right">{{ row.open }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="days-heading" class="space-y-3">
          <h2 id="days-heading" class="section-title below-header">
            Answers in the last {{ PROGRESS_DAYS }} days
          </h2>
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
                class="flex flex-1 items-end px-px hover:bg-stone-500/10"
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
              <span>{{ days[0]!.label }}</span
              ><span>Today</span>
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
import {
  PROGRESS_DAYS,
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
} from "~~/shared/limits";
import {
  LEARN_BROWSE_PATH,
  LEARN_TODAY_PATH,
  PROGRESS_PATH,
} from "~~/shared/nav";

/**
 * What the owner's saved reviews add up to. The page itself is the same for
 * everyone and holds no numbers: the browser asks for them, and only the owner
 * is answered.
 */
const { progress, trouble, load } = useProgress();

const share = (n: number, of: number) => `${of ? (100 * n) / of : 0}%`;

const totals = computed(() => {
  const p = progress.value!;
  return [
    { label: "Words begun", value: p.words.begun },
    { label: "Well known", value: p.words.known },
    { label: "Answers", value: p.answers },
    { label: "Days studied", value: p.studiedDays },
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
