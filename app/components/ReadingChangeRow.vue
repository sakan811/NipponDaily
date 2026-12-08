<template>
  <NuxtLink
    :to="partPath(reading.part)"
    lang="ja"
    class="font-serif font-bold text-primary-600 dark:text-primary-400 hover:underline"
    >{{ reading.part }}</NuxtLink
  >
  <span lang="ja">{{ reading.base }} → {{ reading.reading }}</span>
  <span
    v-if="showPosition && reading.position === 'first'"
    class="text-stone-600 dark:text-stone-400"
    >(the first part)</span
  >
  ·
  <template v-for="(ex, i) in reading.examples" :key="ex.date"
    ><NuxtLink
      :to="`/words/${ex.date}`"
      lang="ja"
      class="font-serif hover:underline"
      >{{ ex.term }}</NuxtLink
    ><span v-if="i < reading.examples.length - 1" lang="ja">、</span></template
  ><span v-if="more > 0" class="text-stone-600 dark:text-stone-400">
    and {{ more }} more</span
  >
</template>

<script setup lang="ts">
/** One row of a changed reading on Patterns: the part, its base and reading,
 *  and the words it shows. `more` counts the words not listed. */
import { partPath } from "../utils/seo";
import type { RendakuReading } from "~~/types/index";

defineProps<{
  reading: RendakuReading;
  more: number;
  showPosition?: boolean;
}>();
</script>
