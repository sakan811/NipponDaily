<template>
  <span
    aria-hidden="true"
    class="relative block charm-bar w-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
    :class="heightClass"
  >
    <span
      class="absolute inset-y-0 left-0 bg-primary-500/35"
      :style="{ width: share(begun, open) }"
    />
    <span
      class="absolute inset-y-0 left-0 bg-primary-500"
      :style="{ width: share(known, open) }"
    />
  </span>
</template>

<script setup lang="ts">
import { share } from "../utils/progress";

/** Dual-layer progress bar showing seen items under well-known ones. */
withDefaults(
  defineProps<{
    begun: number;
    known: number;
    open: number;
    heightClass?: string;
  }>(),
  { heightClass: "h-2" },
);
</script>
