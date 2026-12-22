<template>
  <div v-if="deck" class="mt-2 sm:mt-4 space-y-2 sm:space-y-3" aria-busy="true">
    <p role="status" class="sr-only">Loading…</p>
    <USkeleton class="h-5 w-28" />
    <div
      class="charm charm--featured mt-5! min-h-44 flex flex-col items-center justify-center gap-4 px-5"
    >
      <CharmCord />
      <USkeleton class="h-4 w-36" />
      <USkeleton class="h-14 w-40" />
      <USkeleton class="h-9 w-32" />
    </div>
    <div class="grid grid-cols-2 gap-3">
      <USkeleton class="h-11 w-full" />
      <USkeleton class="h-11 w-full" />
    </div>
    <div class="flex justify-center">
      <USkeleton class="h-9 w-24" />
    </div>
    <USkeleton class="h-10 w-full" />
  </div>
  <div v-else-if="detail" class="space-y-4" aria-busy="true">
    <p role="status" class="sr-only">Loading…</p>
    <USkeleton class="h-6 w-48" />
    <div class="charm charm--featured mt-8! space-y-4 p-5 sm:p-7">
      <CharmCord />
      <USkeleton class="h-20 w-72" />
      <USkeleton class="h-6 w-full max-w-sm" />
      <USkeleton class="h-32 w-full" />
    </div>
  </div>
  <div v-else class="mt-10 space-y-3" aria-busy="true">
    <p role="status" class="sr-only">Loading…</p>
    <USkeleton class="h-8 w-64" />
    <div class="charm space-y-3 p-5">
      <USkeleton class="h-6 w-full" />
      <USkeleton class="h-6 w-3/4" />
      <USkeleton class="h-6 w-1/2" />
    </div>
  </div>
</template>

<script setup lang="ts">
import CharmCord from "./CharmCord.vue";

// `detail` is the shape of a word, part or kanji page; `deck` matches a flashcard deck; the default is an index.
defineProps<{ detail?: boolean; deck?: boolean }>();
</script>
