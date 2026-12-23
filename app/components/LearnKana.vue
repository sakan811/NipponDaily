<template>
  <div>
    <div class="mt-1.5 sm:mt-2 space-y-1.5 sm:space-y-2 text-sm">
      <nav
        data-testid="kana-scripts"
        aria-label="Cards by script"
        class="sm:flex sm:items-center sm:gap-3"
      >
        <span
          class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
          >Script</span
        >
        <div class="grid grid-cols-3 gap-1.5 sm:gap-2 sm:flex-1">
          <NuxtLink
            v-for="choice in scriptChoices"
            :key="choice.label"
            :to="choice.to"
            :aria-current="choice.current ? 'page' : undefined"
            :class="[
              CHIP,
              'justify-center text-center',
              choice.current ? CHIP_ON : CHIP_OFF,
            ]"
            >{{ choice.label }}</NuxtLink
          >
        </div>
      </nav>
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
        <div>
          <dt class="kicker text-stone-600 dark:text-stone-400">
            {{ mode === "kana" ? "Sound" : "Kana" }}
          </dt>
          <dd
            data-testid="kana-answer"
            :lang="mode === 'kana' ? undefined : 'ja'"
            class="text-4xl font-serif text-stone-900 dark:text-white"
          >
            {{ mode === "kana" ? card.romaji : card.kana }}
          </dd>
        </div>
        <div class="max-w-sm">
          <dt class="kicker text-stone-600 dark:text-stone-400">
            To remember it
          </dt>
          <dd class="font-body-serif text-stone-900 dark:text-white">
            <JaText :text="card.mnemonic" />
          </dd>
        </div>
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
import JaText from "./JaText.vue";
import ModePicker from "./ModePicker.vue";
import PracticeGrade from "./PracticeGrade.vue";
import StylePicker from "./StylePicker.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useFlashDeck } from "../composables/useFlashDeck";
import { usePractice } from "../composables/usePractice";
import { KANA_SCRIPTS, kanaCards } from "../data/kana-guide";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { KANA_MODES, type KanaMode } from "../utils/learn";
import { isSound, kanaChoices } from "../utils/quiz";
import { KANA_CARDS_PATH } from "~~/shared/nav";

/** The Learn page's kana cards: the kana or its sound. The owner's
 *  answers are saved for the progress page; no one else's are. */
const route = useRoute();
/** The script in the address (`?script=katakana`); anything else is both. */
const script = computed(() =>
  KANA_SCRIPTS.find((s) => s === route?.query?.script),
);
const scriptChoices = computed(() => [
  { label: "Both", to: KANA_CARDS_PATH, current: !script.value },
  ...KANA_SCRIPTS.map((s) => ({
    label: s === "hiragana" ? "Hiragana" : "Katakana",
    to: `${KANA_CARDS_PATH}&script=${s}`,
    current: script.value === s,
  })),
]);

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
const choices = computed(() => {
  const now = card.value;
  if (!now) return [];
  const face = mode.value === "kana" ? "romaji" : "kana";
  return kanaChoices(
    now[face],
    cards.value.filter((c) => c.script === now.script).map((c) => c[face]),
  );
});
</script>
