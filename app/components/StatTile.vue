<template>
  <div class="charm charm--tile px-3 sm:px-4 py-3 flex flex-col">
    <dt class="text-sm text-stone-600 dark:text-stone-400">{{ label }}</dt>
    <dd class="text-2xl font-serif font-bold tabular-nums">{{ value }}</dd>
    <dd
      v-if="note"
      class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
    >
      {{ note }}
    </dd>
  </div>
</template>

<script setup lang="ts">
/** One number of the progress page, in a `<dl>`: its name, the number and, if
 *  there is one, what it is set beside. */
defineProps<{ label: string; value: string | number; note?: string }>();
</script>
