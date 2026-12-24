<template>
  <div class="error-state charm charm--tile px-4 py-3">
    <div class="flex items-baseline gap-2 flex-wrap">
      <span class="text-xs font-mono text-stone-600 dark:text-stone-400">{{
        index
      }}</span>
      <h2 class="error-state-title !m-0">
        {{ title }}
      </h2>
    </div>
    <p
      class="text-xs font-mono text-primary-600 dark:text-primary-400 mt-1 mb-1 wrap-anywhere"
    >
      {{ component }}
    </p>
    <p class="text-xs text-stone-600 dark:text-stone-400 m-0 max-w-2xl">
      <span class="font-semibold">Trigger:</span>
      {{ " " }}
      <!-- eslint-disable-next-line vue/no-v-html -->
      <span v-html="trigger" />
    </p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  index: string;
  title: string;
  component: string;
  trigger: string;
}>();
</script>

<style scoped>
/* A section heading of the chapter (h2, so headings stay in order), drawn
   like the book's h3: the index above already numbers it. */
.error-state .error-state-title {
  counter-increment: none;
  padding: 0;
  border: 0;
  font-family: var(--font-serif);
  font-size: 1.2rem;
  font-weight: 700;
}
.error-state .error-state-title::before {
  content: none;
}
</style>
