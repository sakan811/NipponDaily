<template>
  <section aria-labelledby="streak-heading" class="space-y-3">
    <h2 id="streak-heading" class="section-title below-header">Your streak</h2>
    <div data-testid="progress-streak" class="charm p-5 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <p class="flex items-center gap-2 text-2xl font-serif font-bold">
            <UIcon
              name="i-heroicons-fire"
              class="h-6 w-6 text-primary-600 dark:text-primary-400"
            />
            {{ streakText(streak) }}
          </p>
          <p
            class="mt-1 text-sm tabular-nums text-stone-600 dark:text-stone-400"
          >
            Longest: {{ daysText(streak.longest) }}
          </p>
        </div>
        <ol
          data-testid="progress-week"
          aria-label="The last days"
          class="flex gap-1.5"
        >
          <li
            v-for="day in week"
            :key="day.date"
            class="flex w-8 flex-col items-center gap-1 text-xs text-stone-600 dark:text-stone-400"
          >
            <span aria-hidden="true">{{ day.label }}</span>
            <span
              aria-hidden="true"
              class="flex h-7 w-7 items-center justify-center charm-bar border"
              :class="day.look"
              ><UIcon v-if="day.icon" :name="day.icon" class="h-4 w-4"
            /></span>
            <span class="sr-only">{{ day.told }}</span>
          </li>
        </ol>
      </div>

      <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
        <div data-testid="progress-goal" class="space-y-1.5">
          <div class="flex justify-between gap-3">
            <dt class="font-semibold">Today's goal</dt>
            <dd class="tabular-nums">{{ goalText(streak) }}</dd>
          </div>
          <dd>
            <MeterBar :value="streak.today.answers" :of="DAILY_GOAL" />
          </dd>
        </div>
        <div data-testid="progress-rank" class="space-y-1.5">
          <div class="flex justify-between gap-3">
            <dt class="font-semibold">Rank {{ rank.rank }}</dt>
            <dd class="tabular-nums">
              {{ formatCount(rank.of - rank.into) }} points to the next
            </dd>
          </div>
          <dd><MeterBar :value="rank.into" :of="rank.of" /></dd>
        </div>
      </dl>
      <p class="text-sm text-stone-600 dark:text-stone-400">
        One answer keeps a day, in the reviews or on the flashcards. One missed
        day in {{ STREAK_REST_DAYS }} is a rest and breaks nothing.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import MeterBar from "./MeterBar.vue";
import {
  dayLabel,
  daysText,
  goalText,
  streakText,
  weekdayLabel,
} from "../utils/progress";
import { formatCount } from "~~/shared/count";
import { DAILY_GOAL, STREAK_REST_DAYS } from "~~/shared/limits";
import { rankOf, type Streak } from "~~/shared/streak";

/** The days studied in a row, today's goal and the rank, on the progress page. */
const props = defineProps<{ streak: Streak }>();

const rank = computed(() => rankOf(props.streak.points));

const DONE = {
  icon: "i-heroicons-check",
  look: "border-primary-600 bg-primary-600 text-white",
  says: "studied",
};
const REST = {
  icon: "i-heroicons-minus",
  look: "border-primary-500 border-dashed",
  says: "a rest",
};
const NONE = {
  icon: "",
  look: "border-stone-400 dark:border-stone-600",
  says: "no answers",
};
const week = computed(() =>
  props.streak.week.map(({ date, answers, rest }) => {
    const { icon, look, says } = answers ? DONE : rest ? REST : NONE;
    return {
      date,
      icon,
      look,
      label: weekdayLabel(date),
      told: `${dayLabel(date)}: ${says}`,
    };
  }),
);
</script>
