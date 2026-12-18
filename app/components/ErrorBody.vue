<template>
  <div
    class="relative z-10 container mx-auto page-gutter py-16 text-center max-w-lg flex-1"
  >
    <p
      aria-hidden="true"
      class="text-6xl font-serif font-bold text-primary-600 dark:text-primary-400 mb-4"
    >
      {{ status }}
    </p>
    <h1 class="text-2xl font-bold mb-3">{{ copy.heading }}</h1>
    <p class="text-stone-600 dark:text-stone-400 mb-6">
      {{ copy.detail }}
    </p>
    <div class="flex flex-wrap items-center justify-center gap-3">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  status: number | string;
  copy: { heading: string; detail: string };
}>();
</script>
