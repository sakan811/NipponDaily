<template>
  <ul data-testid="word-examples" class="space-y-4">
    <li
      v-for="ex in examples"
      :key="ex.id"
      data-testid="word-example"
      class="border-l-2 border-primary-500/50 pl-3 space-y-1"
    >
      <p
        class="text-xl font-serif text-stone-900 dark:text-white [&_rt]:text-[0.6em] [&_rt]:text-stone-700 dark:[&_rt]:text-stone-300"
        :class="ex.furigana ? 'leading-loose' : ''"
        lang="ja"
      >
        <template
          v-for="(piece, i) in sentencePieces(ex.ja, ex.form, ex.furigana)"
          :key="i"
          ><component
            :is="piece.hit ? 'mark' : 'span'"
            :class="piece.hit ? 'bg-primary-500/15 text-inherit px-0.5' : ''"
            ><ruby v-if="piece.reading"
              >{{ piece.text }}<rp>(</rp><rt>{{ piece.reading }}</rt
              ><rp>)</rp></ruby
            ><template v-else>{{ piece.text }}</template></component
          ></template
        >
      </p>
      <p
        data-testid="word-example-en"
        class="text-base text-stone-700 dark:text-stone-300 font-body-serif"
      >
        {{ ex.en }}
      </p>
      <p class="text-xs text-stone-600 dark:text-stone-400">
        <a
          :href="tatoebaSentenceUrl(ex.id)"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >Tatoeba #{{ ex.id }}</a
        >,
        <a
          :href="tatoebaSentenceUrl(ex.enId)"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >translation #{{ ex.enId }}</a
        >
      </p>
    </li>
  </ul>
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
import { sentencePieces } from "../utils/sentence";
import { SOURCES, tatoebaSentenceUrl } from "~~/shared/sources";
import type { WordExample } from "~~/types/index";

/** The sentences that use a word, each with its Tatoeba credit, and the line
 *  that says where they come from: one copy for the word page and the cards. */
defineProps<{ examples: WordExample[] }>();
</script>
