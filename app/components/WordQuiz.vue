<template>
  <FlashQuiz
    v-if="asks === 'type'"
    v-model:revealed="revealed"
    hint="Reading, in kana or romaji"
    :is-right="(typed) => isReading(typed, word.kana)"
    @answered="$emit('answered', $event)"
  />
  <FlashQuiz
    v-else-if="asks === 'choose' && choices.length"
    v-model:revealed="revealed"
    :choices="choices"
    :lang="mode === 'term' ? undefined : 'ja'"
    @answered="$emit('answered', $event)"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import FlashQuiz from "./FlashQuiz.vue";
import type { CardStyle, LearnMode } from "../utils/learn";
import { isReading, wordChoices } from "../utils/quiz";
import type { ReviewWord } from "~~/types/index";

/** A word card's question in the style it asks in (`wordStyle`), or nothing
 *  for a card that is only turned. Mount it by word, side and style. */
const props = defineProps<{
  word: ReviewWord;
  mode: LearnMode;
  asks: CardStyle;
  /** The words the wrong choices are drawn from. */
  pool: readonly ReviewWord[];
  /** Deals other choices when the same word is asked again. */
  seed?: string;
}>();
defineEmits<{ answered: [right: boolean] }>();
const revealed = defineModel<boolean>("revealed", { required: true });

const choices = computed(() =>
  wordChoices(props.word, props.mode, props.pool, props.seed),
);
</script>
