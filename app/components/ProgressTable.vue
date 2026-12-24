<template>
  <div class="charm charm--tile charm--scroll">
    <table class="w-full border-collapse font-sans text-sm tabular-nums">
      <thead>
        <tr class="text-left text-xs text-stone-600 dark:text-stone-400">
          <th scope="col" class="px-2 sm:px-3 py-2 font-semibold">
            {{ heading }}
          </th>
          <th scope="col" class="px-2 sm:px-3 py-2 font-semibold w-24 sm:w-40">
            Progress
          </th>
          <th
            v-for="column in ['Seen', 'Well known', 'Open']"
            :key="column"
            scope="col"
            class="px-2 sm:px-3 py-2 font-semibold text-right"
          >
            {{ column }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.label"
          class="border-t border-stone-300/70 dark:border-stone-700/70"
        >
          <th scope="row" class="px-2 sm:px-3 py-2 text-left font-semibold">
            <NuxtLink
              :to="row.to"
              :aria-label="`${row.label} flashcards`"
              class="tap-target underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
              >{{ row.label }}</NuxtLink
            >
          </th>
          <td class="px-2 sm:px-3 py-2">
            <ProgressBar
              :begun="row.begun"
              :known="row.known"
              :open="row.open"
            />
          </td>
          <td class="px-2 sm:px-3 py-2 text-right">{{ row.begun }}</td>
          <td class="px-2 sm:px-3 py-2 text-right">{{ row.known }}</td>
          <td class="px-2 sm:px-3 py-2 text-right">{{ row.open }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import ProgressBar from "./ProgressBar.vue";
import type { ScriptCoverage } from "~~/types/index";

/** How much of each group (a level, a school grade) is seen and well known;
 *  each group's name leads to its flashcards. */
defineProps<{
  heading: string;
  rows: readonly (ScriptCoverage & { label: string; to: string })[];
}>();
</script>
