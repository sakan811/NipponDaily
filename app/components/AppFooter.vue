<template>
  <UFooter
    class="relative z-10 border-t border-stone-200 dark:border-stone-800 bg-(--canvas)"
  >
    <template #left>
      <p class="text-xs text-stone-600 dark:text-stone-400 font-sans">
        &copy; {{ FIRST_YEAR }} - {{ year }} NipponDaily. Released under the
        Apache-2.0 License.
      </p>
    </template>
    <template #right>
      <p class="text-xs text-stone-600 dark:text-stone-400 font-sans">
        Origins quoted from
        <a
          :href="SOURCES.wiktionary.url"
          target="_blank"
          rel="noopener noreferrer"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.wiktionary.short }}</a
        >
        ({{ SOURCES.wiktionary.licence.name }}) via
        <a
          :href="SOURCES.wiktionary.via.url"
          target="_blank"
          rel="noopener noreferrer"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.wiktionary.via.name }}</a
        >; meanings &amp; kanji from {{ SOURCES.edrdg.short }} ({{
          SOURCES.edrdg.holderShort
        }}, {{ SOURCES.edrdg.licence.name }}) —
        <NuxtLink
          to="/docs/data-integrity"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >how we check it</NuxtLink
        >
        ·
        <NuxtLink
          to="/docs/reading"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >reading a word page</NuxtLink
        >
      </p>
    </template>
  </UFooter>
</template>

<script setup lang="ts">
import { FIRST_YEAR } from "~~/shared/limits";
import { jstDate } from "~~/shared/jst";
import { SOURCES } from "~~/shared/sources";

// The site's year is Japan's, as its day is, so the server and the browser agree.
const year = jstDate().slice(0, 4);
</script>
