<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-4xl py-12 sm:py-16 flex-1"
    >
      <NuxtLink
        :to="backTo"
        class="inline-flex tap-row items-center gap-1.5 text-sm text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400 mb-8"
      >
        <UIcon name="i-heroicons-arrow-left" class="w-4 h-4" />
        {{ backLabel }}
      </NuxtLink>

      <TrendingFallback
        v-if="error"
        :error="error"
        :loading="loading"
        :title="errorTitle"
        :not-found="notFound"
        :heading-level="1"
        @retry="$emit('retry')"
      />

      <slot v-else-if="ready" />

      <PageSkeleton v-else detail />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import AppShell from "./AppShell.vue";
import PageSkeleton from "./PageSkeleton.vue";
import TrendingFallback from "./TrendingFallback.vue";

// The frame of a word, part or kanji page: back link, then the error card, the
// body once it has loaded, or the placeholder.
defineProps<{
  backTo: string;
  backLabel: string;
  errorTitle: string;
  error?: string | null;
  loading?: boolean;
  /** The failure was a 400/404: no retry, a not-found card. */
  notFound?: boolean;
  ready: boolean;
}>();
defineEmits<{ retry: [] }>();
</script>
