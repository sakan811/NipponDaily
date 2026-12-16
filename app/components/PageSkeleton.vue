<template>
  <div v-if="deck" class="mt-2 sm:mt-4 space-y-2 sm:space-y-3" aria-busy="true">
    <p role="status" class="sr-only">Loading…</p>
    <USkeleton class="h-5 w-28" />
    <USkeleton class="h-44 sm:h-48 w-full" />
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
    <USkeleton class="h-20 w-72" />
    <USkeleton class="h-64 w-full" />
  </div>
  <div v-else class="mt-10 space-y-3" aria-busy="true">
    <p role="status" class="sr-only">Loading…</p>
    <USkeleton class="h-8 w-64" />
    <USkeleton class="h-48 w-full" />
  </div>
</template>

<script setup lang="ts">
// `detail` is the shape of a word, part or kanji page; `deck` matches a flashcard deck; the default is an index.
defineProps<{ detail?: boolean; deck?: boolean }>();
</script>
