<template>
  <section aria-labelledby="stamps-heading" class="space-y-3">
    <h2 id="stamps-heading" class="section-title below-header">Stamps</h2>
    <ul
      data-testid="progress-stamps"
      class="grid grid-cols-1 sm:grid-cols-2 gap-3"
    >
      <li
        v-for="stamp in stamps"
        :key="stamp.id"
        class="charm charm--tile p-4 space-y-2"
      >
        <p class="font-semibold">
          {{ formatCount(stamp.count) }} {{ stamp.unit }}
        </p>
        <p v-if="stamp.earned.length" class="flex flex-wrap gap-2">
          <span class="sr-only">Stamps earned at</span>
          <span
            v-for="n in stamp.earned"
            :key="n"
            class="inline-flex h-11 min-w-11 -rotate-6 items-center justify-center rounded-full border-2 border-primary-600 dark:border-primary-400 px-2 text-sm font-bold tabular-nums text-primary-700 dark:text-primary-300"
            >{{ formatCount(n) }}</span
          >
        </p>
        <template v-if="stamp.next">
          <MeterBar :value="stamp.count" :of="stamp.next" />
          <p class="text-xs tabular-nums text-stone-600 dark:text-stone-400">
            Next stamp at {{ formatCount(stamp.next) }}
          </p>
        </template>
        <p v-else class="text-xs text-stone-600 dark:text-stone-400">
          Every stamp earned.
        </p>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import MeterBar from "./MeterBar.vue";
import { formatCount } from "~~/shared/count";
import type { stampsOf } from "~~/shared/streak";

/** The milestones reached, as stamps in a book, and how far the next ones are. */
defineProps<{ stamps: ReturnType<typeof stampsOf> }>();
</script>
