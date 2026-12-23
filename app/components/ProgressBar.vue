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
/** Dual-layer progress bar showing begun items under well-known items. */
withDefaults(
  defineProps<{
    begun: number;
    known: number;
    open: number;
    heightClass?: string;
  }>(),
  { heightClass: "h-2" },
);

const share = (n: number, of: number) => `${of ? (100 * n) / of : 0}%`;
</script>
