<template>
  <span
    aria-hidden="true"
    class="block charm-bar h-2 bg-stone-200/70 dark:bg-stone-800"
    ><span
      class="block h-full bg-primary-500 transition-[width] duration-300 motion-reduce:transition-none"
      :style="{ width: share(Math.min(value, of), of) }"
  /></span>
</template>

<script setup lang="ts">
import { share } from "../utils/progress";

/** How far a count is towards a number. The words beside it say the same. */
defineProps<{ value: number; of: number }>();
</script>
