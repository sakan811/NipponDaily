<template>
  <button
    type="button"
    data-testid="show-all"
    class="mt-2 text-sm underline text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400 min-h-11"
    :aria-expanded="open"
    @click="emit('toggle')"
  >
    {{ open ? "Show fewer" : `Show all ${total} ${noun}` }}
  </button>
</template>

<script setup lang="ts">
/** Opens a long list in place, or folds it back. The state is the page's
 *  own and is not kept, so nothing about a reader is stored. */
defineProps<{ open: boolean; total: number; noun: string }>();
const emit = defineEmits<{ (e: "toggle"): void }>();
</script>
