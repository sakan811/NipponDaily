<template>
  <div v-if="detail" class="space-y-4" aria-busy="true">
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
// `detail` is the shape of a word, part or kanji page; the default is an index.
defineProps<{ detail?: boolean }>();
</script>
