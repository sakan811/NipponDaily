<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-6 sm:pt-6 flex-1"
    >
      <PageHero kicker="The Kana Guide" title="Kana flashcards" compact>
        Say the sound, then turn the card to check.
        <NuxtLink
          :to="SECTION_PATHS.kana"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >See them all in the chart</NuxtLink
        >.
      </PageHero>

      <div class="mt-2 sm:mt-4 space-y-1.5 sm:space-y-2 text-sm">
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
        <FaceUpPicker :modes="KANA_MODES" :mode="mode" @pick="setMode" />
      </div>

      <FlashDeck
        v-if="card"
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
      </FlashDeck>

      <FlashHelp keys />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "#app";
import AppShell from "../../components/AppShell.vue";
import FaceUpPicker from "../../components/FaceUpPicker.vue";
import FlashDeck from "../../components/FlashDeck.vue";
import FlashHelp from "../../components/FlashHelp.vue";
import JaText from "../../components/JaText.vue";
import PageHero from "../../components/PageHero.vue";
import { useFlashDeck } from "../../composables/useFlashDeck";
import { usePageSeo } from "../../composables/usePageSeo";
import { KANA_SCRIPTS, kanaCards } from "../../data/kana-guide";
import { CHIP, CHIP_OFF, CHIP_ON } from "../../utils/chip";
import { KANA_MODES, type KanaMode } from "../../utils/learn";
import { KANA_CARDS_PATH, SECTION_PATHS } from "~~/shared/nav";

const route = useRoute();
/** The script in the address (`?script=katakana`); anything else is both. */
const script = computed(() =>
  KANA_SCRIPTS.find((s) => s === route?.query?.script),
);
const scriptChoices = computed(() => [
  { label: "Both", to: KANA_CARDS_PATH, current: !script.value },
  ...KANA_SCRIPTS.map((s) => ({
    label: s === "hiragana" ? "Hiragana" : "Katakana",
    to: `${KANA_CARDS_PATH}?script=${s}`,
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
// A sound is written in both scripts, so the front says which it asks for.
const promptLabel = computed(() =>
  mode.value === "kana"
    ? "How does it sound?"
    : `Which ${card.value?.script ?? "kana"}?`,
);

usePageSeo({
  title: "Kana flashcards",
  description:
    "Flashcards of the hiragana and katakana: the kana or its sound face up, and the other on the back with a way to remember it. Nothing is saved.",
  path: KANA_CARDS_PATH,
});
</script>
