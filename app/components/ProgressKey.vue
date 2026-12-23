<template>
  <ul
    data-testid="progress-key"
    aria-hidden="true"
    class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600 dark:text-stone-400"
  >
    <li
      v-for="tone in TONES"
      :key="tone.label"
      class="flex items-center gap-1.5"
    >
      <span class="charm-bar block h-2.5 w-5" :class="tone.fill" />{{
        tone.label
      }}
    </li>
  </ul>
</template>

<script setup lang="ts">
/** What the tones of a `ProgressBar` mean, for each view that draws them. Not
 *  read aloud: the bars are not either, and each has its numbers beside it. */
const TONES = [
  { label: "Well known", fill: "bg-primary-500" },
  { label: "Seen", fill: "bg-primary-500/35" },
  { label: "Not seen yet", fill: "bg-stone-200/70 dark:bg-stone-800" },
] as const;
</script>
