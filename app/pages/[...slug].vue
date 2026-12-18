<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter py-16 text-center max-w-lg flex-1"
    >
      <h1
        class="text-6xl font-serif font-bold text-primary-600 dark:text-primary-400 mb-4"
      >
        404
      </h1>
      <h2 class="text-2xl font-bold mb-3">Nothing at this address</h2>
      <p class="text-stone-600 dark:text-stone-400 mb-6">
        The page may have moved, or the address may have a typo. Today's word
        and Explore are good places to look.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <UButton
          to="/"
          label="Today's word"
          color="primary"
          icon="i-heroicons-home"
        />
        <UButton
          :to="SECTION_PATHS.explore"
          label="Explore the words"
          color="gray"
          variant="outline"
          icon="i-heroicons-magnifying-glass"
        />
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import AppShell from "../components/AppShell.vue";
import { SECTION_PATHS } from "~~/shared/nav";
import { setResponseStatus, useRequestEvent, useSeoMeta } from "#app";

definePageMeta({
  layout: false,
});

// A real 404 for crawlers, not a 200 that happens to say "not found".
if (import.meta.server) {
  const event = useRequestEvent();
  if (event) setResponseStatus(event, 404);
}
useSeoMeta({ title: "Page not found", robots: "noindex, nofollow" });
</script>
