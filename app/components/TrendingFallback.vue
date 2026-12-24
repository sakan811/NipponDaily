<template>
  <div data-testid="trending-fallback-container" class="w-full pt-5">
    <!-- Failed Trending Fetching Card -->
    <UCard
      data-testid="error-state"
      class="charm--featured text-center"
      :ui="{ body: 'p-6 sm:p-8' }"
    >
      <CharmCord />
      <div class="max-w-md mx-auto space-y-4">
        <!-- Error Icon -->
        <div
          class="w-14 h-14 mx-auto charm charm--tile text-error-600 dark:text-error-400 flex items-center justify-center"
        >
          <UIcon
            :name="
              notFound
                ? 'i-heroicons-magnifying-glass'
                : 'i-heroicons-cloud-arrow-down'
            "
            class="w-7 h-7"
            :class="{ 'animate-pulse motion-reduce:animate-none': !notFound }"
            aria-hidden="true"
          />
        </div>

        <!-- Header & Explanation -->
        <div class="space-y-1.5">
          <component
            :is="`h${headingLevel}`"
            class="text-xl font-serif font-bold text-stone-900 dark:text-white"
          >
            {{ notFound ? "Nothing here" : title }}
          </component>
          <p
            role="alert"
            class="text-xs text-error-600 dark:text-error-400 font-medium bg-error-500/10 dark:bg-error-500/20 px-3 py-1.5 season-chip inline-block break-words max-w-full"
          >
            {{ error || "Service temporarily unavailable. Please try again." }}
          </p>
        </div>

        <p
          class="text-xs text-stone-600 dark:text-stone-400 leading-relaxed font-sans"
        >
          {{
            notFound
              ? "There is no such page. Today's word and Explore are good places to look."
              : detail
          }}
        </p>

        <div
          v-if="notFound"
          class="pt-2 flex flex-wrap justify-center gap-3 font-sans"
        >
          <NuxtLink
            to="/"
            class="tap-row inline-flex items-center justify-center min-h-11 px-5 season-chip border border-primary-500 bg-primary-500 text-on-primary text-sm font-medium"
            >Today's word</NuxtLink
          >
          <NuxtLink
            :to="SECTION_PATHS.explore"
            class="tap-row inline-flex items-center justify-center min-h-11 px-5 season-chip border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-sm font-medium hover:border-primary-500"
            >Explore the words</NuxtLink
          >
        </div>

        <!-- Retry Action -->
        <div v-else class="pt-2 flex justify-center gap-3">
          <UButton
            color="primary"
            size="md"
            icon="i-heroicons-arrow-path"
            :loading="loading"
            :disabled="loading"
            label="Try Again"
            class="px-5 shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
            @click="retry"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted } from "vue";
import { SECTION_PATHS } from "~~/shared/nav";
import CharmCord from "./CharmCord.vue";

withDefaults(
  defineProps<{
    error?: string | null;
    loading?: boolean;
    title?: string;
    detail?: string;
    /** A 400/404: the page does not exist, so there is nothing to retry. */
    notFound?: boolean;
    /** The title's heading level: 1 where the card is the whole page. */
    headingLevel?: 1 | 2;
  }>(),
  {
    error: null,
    loading: false,
    notFound: false,
    headingLevel: 2,
    title: "Unable to Load This Page",
    detail: "The page could not fetch its data. This is usually temporary.",
  },
);

const emit = defineEmits<{
  (e: "retry"): void;
}>();

/** The card leaves the page while the answer is asked for again, and the button
 *  with it, so focus moves to the page's content, not to the top of the
 *  document. */
let pressed = false;
const retry = () => {
  pressed = true;
  emit("retry");
};
onUnmounted(() => {
  if (!pressed) return;
  const focused = document.activeElement;
  if (focused && focused !== document.body) return;
  document.getElementById("main")?.focus({ preventScroll: true });
});
</script>
