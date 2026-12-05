<template>
  <div data-testid="trending-fallback-container" class="w-full space-y-6">
    <!-- Failed Trending Fetching Card -->
    <UCard
      data-testid="error-state"
      class="w-full text-center bg-white dark:bg-stone-900/80"
      :ui="{ body: 'p-6 sm:p-8' }"
    >
      <div class="max-w-md mx-auto space-y-4">
        <!-- Error Icon -->
        <div
          class="w-14 h-14 mx-auto rounded-full bg-error-500/10 dark:bg-error-500/20 text-error-600 dark:text-error-400 flex items-center justify-center"
        >
          <UIcon
            name="i-heroicons-cloud-arrow-down"
            class="w-7 h-7 animate-pulse"
            aria-hidden="true"
          />
        </div>

        <!-- Header & Explanation -->
        <div class="space-y-1.5">
          <h2
            class="text-xl font-serif font-bold text-stone-900 dark:text-white"
          >
            {{ title }}
          </h2>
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
          {{ detail }}
        </p>

        <!-- Retry Action -->
        <div class="pt-2 flex justify-center gap-3">
          <UButton
            color="primary"
            size="md"
            icon="i-heroicons-arrow-path"
            :loading="loading"
            :disabled="loading"
            label="Try Again"
            class="px-5 shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
            @click="$emit('retry')"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    error?: string | null;
    loading?: boolean;
    title?: string;
    detail?: string;
  }>(),
  {
    error: null,
    loading: false,
    title: "Unable to Load This Page",
    detail: "The page could not fetch its data. This is usually temporary.",
  },
);

defineEmits<{
  (e: "retry"): void;
}>();
</script>
