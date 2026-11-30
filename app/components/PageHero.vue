<template>
  <div class="max-w-2xl space-y-4" :data-testid="testid">
    <p class="kicker text-primary-600 dark:text-primary-400">{{ kicker }}</p>
    <h1
      class="text-4xl sm:text-5xl font-serif font-bold tracking-tight text-stone-900 dark:text-white leading-tight"
    >
      {{ title }}
    </h1>
    <div class="rule-double max-w-[120px]" />
    <p
      class="text-base sm:text-lg leading-relaxed text-stone-600 dark:text-stone-400 font-body-serif"
    >
      <slot />
    </p>
  </div>
</template>

<script setup lang="ts">
/** The opening block of a page: kicker, title, rule and the lede in the slot. */
defineProps<{
  kicker: string;
  title: string;
  testid?: string;
}>();
</script>
