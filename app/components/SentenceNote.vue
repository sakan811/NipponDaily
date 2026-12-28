<template>
  <p class="text-xs text-stone-600 dark:text-stone-400 max-w-3xl">
    Sentences are from
    <a
      :href="SOURCES.tatoeba.url"
      target="_blank"
      rel="noopener noreferrer"
      class="underline hover:text-primary-600 dark:hover:text-primary-400"
      >{{ SOURCES.tatoeba.name }}</a
    >
    (<a
      :href="SOURCES.tatoeba.licence.url"
      target="_blank"
      rel="noopener noreferrer"
      class="underline hover:text-primary-600 dark:hover:text-primary-400"
      >{{ SOURCES.tatoeba.licence.name }}</a
    >), picked by fixed rules from a dated export and shown unchanged. Nobody
    has reviewed them one by one.
  </p>
</template>

<script setup lang="ts">
import { SOURCES } from "~~/shared/sources";

/** Where the example sentences come from, beside any page part that shows one. */
</script>
