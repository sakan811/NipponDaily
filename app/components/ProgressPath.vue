<template>
  <section aria-labelledby="path-heading" class="space-y-3">
    <h2 id="path-heading" class="section-title below-header">Your path</h2>
    <p class="text-sm text-stone-600 dark:text-stone-400">
      New words come from the easiest level that still has some. Pick a level to
      take its new words first.
    </p>
    <ol
      data-testid="progress-path"
      class="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2 sm:gap-3"
    >
      <li v-for="step in steps" :key="step.level">
        <NuxtLink
          :to="learnTodayPath(step.level)"
          :aria-current="step.here ? 'step' : undefined"
          class="charm charm--tile h-full p-3 flex flex-col gap-1.5"
          :class="step.here && 'charm--here'"
        >
          <span class="flex items-center justify-between gap-2">
            <span class="font-serif font-bold text-lg">{{ step.level }}</span>
            <UIcon
              v-if="step.done"
              name="i-heroicons-check"
              class="h-4 w-4 text-primary-600 dark:text-primary-400"
            />
          </span>
          <ProgressBar
            :begun="step.begun"
            :known="step.known"
            :open="step.open"
          />
          <span
            class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
            >{{ step.text }}</span
          >
          <span v-if="step.here" class="text-xs font-semibold"
            >You are here</span
          >
        </NuxtLink>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ProgressBar from "./ProgressBar.vue";
import { learnTodayPath } from "../utils/seo";
import { formatCount } from "~~/shared/count";
import type { ProgressPayload } from "~~/types/index";

/** The JLPT levels as steps, easiest first, and the one new words come from. */
const props = defineProps<{ levels: ProgressPayload["levels"] }>();

const steps = computed(() => {
  const open = props.levels.filter((l) => l.open > 0);
  const here = open.find((l) => l.begun < l.open)?.level;
  return open.map((l) => ({
    ...l,
    here: l.level === here,
    done: l.begun >= l.open,
    text: `${formatCount(l.begun)} of ${formatCount(l.open)} started`,
  }));
});
</script>
