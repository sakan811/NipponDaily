<template>
  <a
    :href="tatoebaSentenceUrl(example.id)"
    target="_blank"
    rel="noopener noreferrer"
    class="underline hover:text-primary-600 dark:hover:text-primary-400"
    >Tatoeba #{{ example.id }}</a
  >,
  <a
    :href="tatoebaSentenceUrl(example.enId)"
    target="_blank"
    rel="noopener noreferrer"
    class="underline hover:text-primary-600 dark:hover:text-primary-400"
    >translation #{{ example.enId }}</a
  >
</template>

<script setup lang="ts">
import { tatoebaSentenceUrl } from "~~/shared/sources";
import type { WordExample } from "~~/types/index";

/** An example sentence and its translation on Tatoeba. */
defineProps<{ example: Pick<WordExample, "id" | "enId"> }>();
</script>
