<template>
  <template v-for="(piece, i) in pieces" :key="i"
    ><span
      v-if="gap && piece.hit"
      data-testid="sentence-gap"
      class="mx-1 inline-block h-[1em] border-b-2 border-primary-500 align-baseline"
      :class="one ? 'w-[1em]' : 'w-[3em]'"
      ><span class="sr-only">{{ GAP }}</span></span
    ><component
      :is="piece.hit ? 'mark' : 'span'"
      v-else
      :class="piece.hit ? 'bg-primary-500/15 text-inherit px-0.5' : ''"
      ><ruby v-if="piece.reading"
        >{{ piece.text }}<rp>(</rp><rt>{{ piece.reading }}</rt
        ><rp>)</rp></ruby
      ><template v-else>{{ piece.text }}</template></component
    ></template
  >
</template>

<script setup lang="ts">
import { computed } from "vue";
import { GAP, sentencePieces } from "../utils/sentence";
import type { WordExample } from "~~/types/index";

/** An example sentence with its readings, the word in it marked or, with `gap`,
 *  left out; `one` when that is a single character and not a word. */
const props = defineProps<{
  example: Pick<WordExample, "ja" | "form" | "furigana">;
  gap?: boolean;
  one?: boolean;
}>();
const pieces = computed(() => {
  const { ja, form, furigana } = props.example;
  const all = sentencePieces(ja, form, furigana);
  // A word in several pieces (each kanji with its reading) leaves one gap.
  return props.gap ? all.filter((p, i) => !p.hit || !all[i - 1]?.hit) : all;
});
</script>
