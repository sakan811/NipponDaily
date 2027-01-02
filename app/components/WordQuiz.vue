<template>
  <FlashQuiz
    v-if="asks === 'type'"
    v-model:revealed="revealed"
    hint="Reading, in kana or romaji"
    :is-right="(typed) => isReading(typed, word.kana)"
    @answered="$emit('answered', $event)"
  />
  <FlashQuiz
    v-else-if="asks === 'choose' && mode === 'tiles'"
    v-model:revealed="revealed"
    :tiles="readingTiles(word, pool, seed)"
    :is-right="(built) => isReading(built, word.kana)"
    @answered="$emit('answered', $event)"
  />
  <FlashQuiz
    v-else-if="asks === 'choose' && choices.length"
    v-model:revealed="revealed"
    :choices="choices"
    :mix-ups="mixUps"
    :lang="mode === 'term' || mode === 'alike' ? undefined : 'ja'"
    @answered="(right, mixed) => $emit('answered', right, mixed)"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import FlashQuiz from "./FlashQuiz.vue";
import type { CardStyle, WordSide } from "../utils/learn";
import {
  isReading,
  readingTiles,
  wordChoices,
  type MixUp,
} from "../utils/quiz";
import type { ReviewWord } from "~~/types/index";

/** A word card's question in the style it asks in (`wordStyle`), or nothing
 *  for a card that is only turned. Mount it by word, side and style. */
const props = defineProps<{
  word: ReviewWord;
  mode: WordSide;
  asks: CardStyle;
  /** The words the wrong choices are drawn from. */
  pool: readonly ReviewWord[];
  /** Deals other choices when the same word is asked again. */
  seed?: string;
  /** What the word was mixed up with before. */
  mixUps?: readonly MixUp[];
}>();
defineEmits<{ answered: [right: boolean, mixUp?: MixUp] }>();
const revealed = defineModel<boolean>("revealed", { required: true });

const choices = computed(() =>
  wordChoices(props.word, props.mode, props.pool, props.seed),
);
</script>
