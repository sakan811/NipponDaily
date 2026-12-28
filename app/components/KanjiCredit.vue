<template>
  <p class="mt-4 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
    Readings, meanings, grades and stroke counts are KANJIDIC2's own. The shapes
    in a kanji are those KRADFILE lists.
    <RichText :text="SOURCES.edrdg.credit" />
  </p>
</template>

<script setup lang="ts">
import RichText from "./RichText.vue";
import { SOURCES } from "~~/shared/sources";

/** The source of what a kanji card says, under every deck of them. */
</script>
