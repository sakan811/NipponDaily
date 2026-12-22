<template>
  <header class="charm charm--featured space-y-3 p-5 sm:p-7">
    <CharmCord />
    <p class="kicker text-primary-600 dark:text-primary-400">{{ kicker }}</p>
    <h1
      :data-testid="testid"
      lang="ja"
      :class="[size, 'term-title leading-none']"
    >
      {{ term }}
    </h1>
    <slot />
  </header>
</template>

<script setup lang="ts">
import CharmCord from "./CharmCord.vue";

/** The head of a term's page: the kicker, the term in Japanese, and the lines in the slot. */
defineProps<{
  kicker: string;
  term: string;
  /** Text size classes for the term, e.g. "text-7xl sm:text-8xl". */
  size: string;
  testid: string;
}>();
</script>
