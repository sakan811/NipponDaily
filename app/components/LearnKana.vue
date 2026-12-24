<template>
  <div>
    <div class="mt-1.5 sm:mt-2 space-y-1.5 sm:space-y-2 text-sm">
      <LinkRow
        testid="kana-scripts"
        label="Cards by script"
        kicker="Script"
        :choices="scriptChoices(script, scriptLink)"
      />
      <CardOptions :modes="KANA_MODES" :mode="mode">
        <ModePicker
          name="mode"
          label="Face up"
          group="Which side faces up"
          :modes="KANA_MODES"
          :mode="mode"
          @pick="setMode"
        />
        <StylePicker />
      </CardOptions>
    </div>

    <FlashDeck
      v-if="card"
      ref="deck"
      v-model:revealed="revealed"
      :position="position"
      :total="order.length"
      :shuffled="!!shuffled"
      :prompt-label="promptLabel"
      :prompt-text="mode === 'kana' ? card.kana : card.romaji"
      :prompt-lang="mode === 'kana' ? 'ja' : undefined"
      @step="step"
      @shuffle="shuffle"
      @in-order="inOrder"
    >
      <template #prompt>
        <p
          data-testid="learn-prompt"
          :lang="mode === 'kana' ? 'ja' : undefined"
          class="term-title text-6xl sm:text-7xl leading-tight"
        >
          {{ mode === "kana" ? card.kana : card.romaji }}
        </p>
      </template>
      <template v-if="asks !== 'flip'" #ask>
        <FlashQuiz
          v-if="asks === 'type'"
          :key="`${card.kana}:type`"
          v-model:revealed="revealed"
          hint="Sound, in romaji"
          :is-right="(typed) => isSound(typed, card!.kana)"
          @answered="record"
        />
        <FlashQuiz
          v-else
          :key="`${card.kana}:${mode}`"
          v-model:revealed="revealed"
          :choices="choices"
          :lang="mode === 'kana' ? undefined : 'ja'"
          @answered="record"
        />
      </template>
      <template #answer>
        <KanaAnswer :card="card" :mode="mode" />
      </template>
      <template v-if="asksKnew" #grade>
        <PracticeGrade @graded="grade" />
      </template>
    </FlashDeck>

    <FlashHelp keys :choices="asks === 'choose'" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "#app";
import CardOptions from "./CardOptions.vue";
import FlashDeck from "./FlashDeck.vue";
import FlashHelp from "./FlashHelp.vue";
import FlashQuiz from "./FlashQuiz.vue";
import KanaAnswer from "./KanaAnswer.vue";
import LinkRow from "./LinkRow.vue";
import ModePicker from "./ModePicker.vue";
import PracticeGrade from "./PracticeGrade.vue";
import StylePicker from "./StylePicker.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useFlashDeck } from "../composables/useFlashDeck";
import { usePractice } from "../composables/usePractice";
import { KANA_SCRIPTS, kanaCards, type KanaScript } from "../data/kana-guide";
import { scriptChoices } from "../utils/deck-picks";
import { KANA_MODES, type KanaMode } from "../utils/learn";
import { isSound, kanaCardChoices } from "../utils/quiz";
import { KANA_CARDS_PATH } from "~~/shared/nav";

/** The Learn page's kana cards: the kana or its sound. The owner's
 *  answers are saved for the progress page; no one else's are. */
const route = useRoute();
/** The script in the address (`?script=katakana`); anything else is both. */
const script = computed(() =>
  KANA_SCRIPTS.find((s) => s === route?.query?.script),
);
const scriptLink = (to?: KanaScript) =>
  to ? `${KANA_CARDS_PATH}&script=${to}` : KANA_CARDS_PATH;

const cards = computed(() => kanaCards(script.value));
const {
  mode,
  shuffled,
  revealed,
  order,
  position,
  index,
  setMode,
  step,
  shuffle,
  inOrder,
} = useFlashDeck<KanaMode>({
  state: "kana-decks",
  key: () => script.value ?? "both",
  first: "kana",
  size: () => cards.value.length,
});
const card = computed(() => cards.value[index.value]);
const { record, asksKnew } = usePractice(
  "kana",
  () => card.value?.kana,
  () => mode.value,
);
const deck = ref<{ focusTurn: () => void } | null>(null);
/** Saves what the reader says of a card they only turned, and moves on. */
const grade = (knew: boolean) => {
  record(knew);
  step(1);
  deck.value?.focusTurn();
};
// A sound is written in both scripts, so the front says which it asks for.
const promptLabel = computed(() =>
  mode.value === "kana"
    ? "How does it sound?"
    : `Which ${card.value?.script ?? "kana"}?`,
);

const style = useCardStyle();
/** A sound cannot be typed as kana on every keyboard, so it offers choices. */
const asks = computed(() =>
  style.value === "type" && mode.value === "sound" ? "choose" : style.value,
);
const choices = computed(() =>
  card.value ? kanaCardChoices(card.value, mode.value, cards.value) : [],
);
</script>
