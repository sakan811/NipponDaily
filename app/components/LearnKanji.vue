<template>
  <div>
    <CardOptions
      class="mt-1.5 sm:mt-2 text-sm"
      :modes="KANJI_MODES"
      :mode="mode"
      :also="gradeLabel"
    >
      <LinkRow
        testid="kanji-grades"
        label="Kanji by school grade"
        kicker="Grade"
        named
        :choices="gradeChoices(gradeId, gradeLink)"
        wrap
      />
      <ModePicker
        name="mode"
        label="Face up"
        group="Which side faces up"
        :modes="KANJI_MODES"
        :mode="mode"
        @pick="setMode"
      />
    </CardOptions>

    <TrendingFallback
      v-if="indexError"
      class="mt-10"
      :error="indexError"
      :loading="indexLoading"
      title="Unable to Load the Kanji"
      @retry="refreshIndex()"
    />

    <PageSkeleton v-else-if="!index || indexLoading" deck />

    <div
      v-else-if="!filtered.length"
      data-testid="kanji-empty"
      class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-600 dark:text-stone-400"
    >
      <p v-if="mode === 'shape' && graded.length">
        No kanji from this grade has a shape to ask for.
      </p>
      <p v-else>No kanji from this grade has appeared in an open word yet.</p>
      <NuxtLink
        :to="KANJI_CARDS_PATH"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        >Show every kanji</NuxtLink
      >
    </div>

    <FlashDeck
      v-else-if="summary"
      ref="deck"
      v-model:revealed="revealed"
      :position="position"
      :total="order.length"
      :shuffled="!!shuffled"
      :prompt-label="promptLabel"
      :prompt-text="promptText"
      :prompt-lang="face ? 'ja' : undefined"
      @step="step"
      @shuffle="shuffle"
      @in-order="inOrder"
    >
      <template #prompt>
        <p
          v-if="face"
          data-testid="learn-prompt"
          lang="ja"
          class="term-title text-6xl sm:text-7xl leading-tight"
        >
          {{ face }}
        </p>
        <p
          v-else-if="detail && !detailLoading"
          data-testid="learn-prompt"
          class="text-xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere] max-w-full"
        >
          {{ detail.meanings.join(", ") || "No meaning listed" }}
        </p>
        <KanjiRetry
          v-else-if="detailError"
          data-testid="kanji-detail-error"
          what="meanings"
          @retry="refreshDetail()"
        />
        <USkeleton v-else class="h-10 w-48 max-w-full" />
      </template>

      <template v-if="quiz" #ask>
        <FlashQuiz
          v-if="choices.length"
          :key="`${summary.char}:${mode}`"
          v-model:revealed="revealed"
          :choices="choices"
          lang="ja"
          large
          @answered="record"
        />
        <KanjiRetry
          v-else-if="detailError && face"
          data-testid="kanji-choices-error"
          what="choices"
          @retry="refreshDetail()"
        />
        <USkeleton v-else-if="detailLoading" class="h-32 w-full max-w-lg" />
      </template>

      <template #answer>
        <KanjiAnswer
          v-if="detail && !detailLoading"
          :kanji="detail"
          :mode="mode"
        />
        <div v-else>
          <dt class="sr-only">Details</dt>
          <dd>
            <KanjiRetry
              v-if="detailError"
              what="details"
              @retry="refreshDetail()"
            />
            <template v-else>
              <span class="sr-only">Loading…</span>
              <USkeleton class="h-14 w-64 max-w-full" />
            </template>
          </dd>
        </div>
      </template>

      <template
        v-if="asksKnew && mode !== 'shape' && detail && !detailLoading"
        #grade
      >
        <PracticeGrade @graded="grade" />
      </template>
    </FlashDeck>

    <FlashHelp
      :keys="!!summary"
      :choices="!!quiz"
      :unsaved="mode === 'shape'"
    />

    <KanjiCredit />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "#app";
import CardOptions from "./CardOptions.vue";
import FlashDeck from "./FlashDeck.vue";
import FlashHelp from "./FlashHelp.vue";
import FlashQuiz from "./FlashQuiz.vue";
import KanjiAnswer from "./KanjiAnswer.vue";
import KanjiCredit from "./KanjiCredit.vue";
import KanjiRetry from "./KanjiRetry.vue";
import LinkRow from "./LinkRow.vue";
import ModePicker from "./ModePicker.vue";
import PageSkeleton from "./PageSkeleton.vue";
import PracticeGrade from "./PracticeGrade.vue";
import { usePractice } from "../composables/usePractice";
import TrendingFallback from "./TrendingFallback.vue";
import { useFlashDeck } from "../composables/useFlashDeck";
import { useKanji, useKanjiIndex } from "../composables/useKanji";
import { gradeChoices } from "../utils/deck-picks";
import { KANJI_DECKS, KANJI_MODES, type KanjiMode } from "../utils/learn";
import { lookAlikeChoices } from "../utils/quiz";
import { KANJI_CARDS_PATH } from "~~/shared/nav";
import { kanjiGradeGroup } from "~~/shared/word-labels";

/** The Learn page's kanji cards: the character or its meaning face up, or a
 *  choice between kanji that look alike. The answers are saved for the progress
 *  page where the reviews are set up, except those to a shape: seeing one in a
 *  kanji is not knowing the kanji. */
const route = useRoute();
const {
  index,
  loading: indexLoading,
  error: indexError,
  refresh: refreshIndex,
} = useKanjiIndex();

const gradeId = computed(() => {
  const raw = route?.query?.grade;
  const text = Array.isArray(raw) ? raw[0] : raw;
  return KANJI_DECKS.find((g) => g.id === text)?.id ?? "all";
});

const gradeLabel = computed(() => {
  const c = gradeChoices(gradeId.value, gradeLink).find((g) => g.current);
  if (!c || c.id === "all") return "Every grade";
  return c.before ? `${c.before} ${c.label}` : c.label;
});

const gradeLink = (grade = "all") =>
  KANJI_DECKS.find((g) => g.id === grade)!.to;

/** The kanji of the grade in the address. */
const graded = computed(() => {
  const list = index.value?.kanji ?? [];
  const group = KANJI_DECKS.find((g) => g.id === gradeId.value)?.group;
  return group ? list.filter((k) => kanjiGradeGroup(k.grade) === group) : list;
});

/** The kanji a mode deals: for a shape, those with one to ask for. */
const cardsIn = (m: KanjiMode) =>
  m === "shape" ? graded.value.filter((k) => k.shape) : graded.value;

const {
  mode,
  shuffled,
  revealed,
  order,
  position,
  index: cardIndex,
  setMode,
  step,
  shuffle,
  inOrder,
} = useFlashDeck<KanjiMode>({
  state: "kanji-decks",
  key: () => gradeId.value,
  first: "kanji",
  size: (): number => cardsIn(mode.value).length,
  sameCards: (a, b) => (a === "shape") === (b === "shape"),
});
const filtered = computed(() => cardsIn(mode.value));

const summary = computed(() => filtered.value[cardIndex.value]);
const { record, asksKnew, deck, grade } = usePractice(
  "kanji",
  () => (mode.value === "shape" ? undefined : summary.value?.char),
  () => mode.value,
  () => step(1),
);
const {
  kanji: detail,
  loading: detailLoading,
  error: detailError,
  refresh: refreshDetail,
} = useKanji(() => summary.value?.char ?? "");

/** The character face up, or nothing when the meanings are. */
const face = computed(() =>
  mode.value === "kanji"
    ? summary.value?.char
    : mode.value === "shape"
      ? summary.value?.shape
      : undefined,
);
/** The way of asking, when it is one that offers choices. */
const quiz = computed(() =>
  mode.value === "alike" || mode.value === "shape" ? mode.value : null,
);
const choices = computed(() =>
  quiz.value && detail.value && !detailLoading.value
    ? lookAlikeChoices(detail.value, quiz.value)
    : [],
);

const promptLabel = computed(
  () => KANJI_MODES.find((m) => m.id === mode.value)!.prompt,
);
const promptText = computed(() => {
  if (face.value) return face.value;
  // Until the new kanji's detail is in, `detail` is still the last one's.
  if (detailLoading.value || detailError.value) return "";
  return detail.value?.meanings.join(", ") ?? "";
});
</script>
