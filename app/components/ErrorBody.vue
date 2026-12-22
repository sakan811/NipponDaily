<template>
  <div
    :class="
      !sample &&
      'relative z-10 container mx-auto page-gutter py-16 max-w-lg flex-1'
    "
  >
    <div class="charm charm--featured px-5 py-10 text-center">
      <CharmCord />
      <p
        aria-hidden="true"
        class="text-6xl font-serif font-bold text-primary-600 dark:text-primary-400 mb-4"
      >
        {{ status }}
      </p>
      <component :is="sample ? 'p' : 'h1'" class="text-2xl font-bold mb-3">
        {{ copy.heading }}
      </component>
      <p class="text-stone-600 dark:text-stone-400 mb-6! max-w-md mx-auto!">
        {{ copy.detail }}
      </p>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import CharmCord from "./CharmCord.vue";

defineProps<{
  status: number | string;
  copy: { heading: string; detail: string };
  /** Shown inside a page that has its own headings and margins. */
  sample?: boolean;
}>();
</script>
