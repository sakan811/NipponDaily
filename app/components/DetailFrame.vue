<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-4xl py-8 sm:py-12 flex-1"
    >
      <NuxtLink
        :to="back"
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
import { computed, onMounted, ref } from "vue";
import { SECTION_PATHS } from "~~/shared/nav";
import { takeExplorePath } from "../composables/useExplore";
import AppShell from "./AppShell.vue";
import PageSkeleton from "./PageSkeleton.vue";
import TrendingFallback from "./TrendingFallback.vue";

// The frame of a word, part or kanji page: back link, then the error card, the
// body once it has loaded, or the placeholder.
const props = defineProps<{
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

// A reader who came from Explore results goes back to those results, not to a
// plain Explore. Known in the browser only, after hydration, so the server
// render and a shared link both carry the plain address.
const fromExplore = ref<string | null>(null);
onMounted(() => {
  fromExplore.value = takeExplorePath();
});
const back = computed(() =>
  props.backTo === SECTION_PATHS.explore && fromExplore.value
    ? fromExplore.value
    : props.backTo,
);
</script>
