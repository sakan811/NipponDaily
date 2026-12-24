<template>
  <UFooter class="charm-hem relative z-10">
    <template #left>
      <p class="text-xs text-stone-600 dark:text-stone-400 font-sans">
        &copy; {{ FIRST_YEAR }} - {{ year }} NipponDaily. One person's study
        app, its source released under the Apache-2.0 License.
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
          >{{ SOURCES.wiktionary.via.name }}</a>; meanings &amp; kanji from
        {{ SOURCES.edrdg.short }} ({{ SOURCES.edrdg.holderShort }},
        {{ SOURCES.edrdg.licence.name }}); JLPT levels from
        <a
          :href="LEVELS.origin.url"
          target="_blank"
          rel="noopener noreferrer"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ LEVELS.origin.name }}</a
        >
        ({{ LEVELS.origin.licence.name }}) via
        <a
          :href="LEVELS.url"
          target="_blank"
          rel="noopener noreferrer"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ LEVELS.name }}</a
        >
        ({{ LEVELS.licence.name }}) —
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

/** Every page may show a word's level, so the footer credits the lists. */
const LEVELS = SOURCES["jlpt-word-list"];

// The site's year is Japan's, as its day is, so the server and the browser agree.
const year = jstDate().slice(0, 4);
</script>
