<template>
  <p
    data-testid="pitch-credit"
    class="text-xs text-stone-600 dark:text-stone-400 max-w-2xl"
  >
    <RichText :text="SOURCES.kanjium.credit" />
  </p>
</template>

<script setup lang="ts">
import RichText from "./RichText.vue";
import { SOURCES } from "~~/shared/sources";

/** The source of the pitch accents, on every page that shows one. */
</script>
