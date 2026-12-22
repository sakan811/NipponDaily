<template>
  <div
    :class="[
      'u-skeleton season-chip max-w-full animate-pulse bg-stone-200 dark:bg-stone-800',
      $attrs.class,
    ]"
  />
</template>

<script setup lang="ts">
// Simple loading skeleton element
defineOptions({
  inheritAttrs: false,
});
</script>
