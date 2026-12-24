<template>
  <div
    class="min-h-dvh bg-(--canvas) text-stone-900 dark:text-stone-100 selection:bg-primary-500/20 flex flex-col"
  >
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-neutral-50 dark:focus:bg-neutral-950 focus:text-stone-900 dark:focus:text-stone-100 focus:font-medium"
      >Skip to content</a
    >

    <!-- Season-patterned backdrop (shoji grid / ripples / hishi lattice / snow) -->
    <div class="season-backdrop" />

    <AppHeader />

    <!-- Focusable from a script: the skip link and a retried fetch land here. -->
    <main
      id="main"
      tabindex="-1"
      class="relative z-10 flex-1 flex flex-col overflow-x-clip"
    >
      <slot />
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import AppHeader from "./AppHeader.vue";
import AppFooter from "./AppFooter.vue";
</script>
