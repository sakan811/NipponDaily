<template>
  <div
    data-testid="streak-strip"
    role="group"
    aria-label="Your day"
    class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-700 dark:text-stone-300"
  >
    <span class="inline-flex items-center gap-1.5 font-semibold tabular-nums">
      <UIcon
        name="i-heroicons-fire"
        class="h-4 w-4"
        :class="
          streak.today.answers
            ? 'text-primary-600 dark:text-primary-400'
            : 'text-stone-600 dark:text-stone-400'
        "
      />
      {{ streakText(streak) }}
    </span>
    <MeterBar
      class="min-w-16 flex-1"
      :value="streak.today.answers"
      :of="DAILY_GOAL"
    />
    <span class="tabular-nums">{{ goalText(streak) }}</span>
  </div>
</template>

<script setup lang="ts">
import MeterBar from "./MeterBar.vue";
import { goalText, streakText } from "../utils/progress";
import { DAILY_GOAL } from "~~/shared/limits";
import type { Streak } from "~~/shared/streak";

/** The streak and today's goal in one line, over the reviews. */
defineProps<{ streak: Streak }>();
</script>
