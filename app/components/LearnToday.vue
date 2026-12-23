<template>
  <div>
    <ReviewTrouble v-if="shown" :trouble="shown" @retry="load" />

    <template v-else>
      <div class="mt-1.5 sm:mt-2 space-y-1.5 sm:space-y-2 text-sm">
        <LevelPicker
          label="New words by JLPT level"
          heading="New words from"
          :picked="level ? [level] : []"
          :link-to="learnTodayPath"
        />
        <StylePicker />
      </div>

      <PageSkeleton v-if="loading" deck />

      <FlashDeck
        v-else-if="word"
        ref="deck"
        v-model:revealed="revealed"
        :position="done"
        :total="total"
        :prompt-label="wordQuestion('term', asks)"
        :prompt-text="word.term"
        prompt-lang="ja"
      >
        <template #prompt>
          <p
            data-testid="learn-prompt"
            lang="ja"
            class="term-title text-5xl sm:text-6xl leading-tight break-all max-w-full"
          >
            {{ word.term }}
          </p>
        </template>
        <template v-if="asks !== 'flip'" #ask>
          <WordQuiz
            :key="`${word.date}:${done}:${asks}`"
            v-model:revealed="revealed"
            :word="word"
            mode="term"
            :asks="asks"
            :pool="pool"
            :seed="String(done)"
            @answered="onAnswered"
          />
        </template>
        <template #answer>
          <FlashAnswer :word="word" mode="term" />
        </template>
        <template #more>
          <FlashMore :key="word.date" :word="word" />
        </template>
        <template #steps>
          <!-- In the bar that stays on screen, over the button that tries again. -->
          <p
            v-if="saveTrouble"
            role="alert"
            data-testid="review-not-saved"
            class="col-span-full text-center text-sm text-error-600 dark:text-error-400"
          >
            Your answer was not saved.
            {{
              TROUBLE_TEXT[
                saveTrouble === "closed" ? "unreachable" : saveTrouble
              ]
            }}
            <SignInAgain
              v-if="saveTrouble === 'closed' || saveTrouble === 'unreachable'"
            />
          </p>
          <UButton
            v-if="right !== null"
            data-testid="review-next"
            class="tap-target justify-center col-span-full"
            color="primary"
            variant="solid"
            icon="i-heroicons-arrow-right"
            trailing
            :loading="!!saving"
            @click="next"
          >
            {{ saveTrouble ? "Try again" : "Next" }}
          </UButton>
          <template v-else>
            <UButton
              v-for="(grade, i) in REVIEW_BINARY_GRADES"
              :key="grade.id"
              :data-testid="`review-${grade.id}`"
              class="tap-target justify-center px-1!"
              :color="grade.id === 'good' ? 'primary' : 'neutral'"
              :variant="grade.id === 'good' ? 'solid' : 'outline'"
              :aria-keyshortcuts="String(i + 1)"
              :loading="saving === grade.id"
              :disabled="!!saving && saving !== grade.id"
              @click="give(grade.id)"
            >
              {{ grade.label }}
            </UButton>
          </template>
        </template>
        <template #end>This is the last card for now.</template>
      </FlashDeck>

      <div
        v-else
        ref="finished"
        tabindex="-1"
        data-testid="review-done"
        class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-700 dark:text-stone-300"
      >
        <p v-if="done">
          You answered {{ done }} {{ done === 1 ? "card" : "cards" }}.
        </p>
        <p v-if="later > 0">
          {{ later }} more {{ wordNoun(later) }}
          {{ later === 1 ? "is" : "are" }} waiting.
        </p>
        <p v-else-if="done">That is all for today.</p>
        <p v-else>
          Nothing to review now{{ nextText ? `. ${nextText}` : "" }}.
        </p>
        <UButton
          v-if="later > 0"
          data-testid="review-more"
          size="md"
          @click="load"
        >
          Review the rest
        </UButton>
        <p class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <NuxtLink
            :to="PROGRESS_PATH"
            data-testid="review-done-progress"
            class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >See your progress</NuxtLink
          >
          <NuxtLink
            :to="LEARN_BROWSE_PATH"
            data-testid="review-done-practise"
            class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >Practise more words, nothing saved</NuxtLink
          >
        </p>
      </div>

      <p v-if="loading || word" class="mt-4 text-sm">
        <NuxtLink
          :to="PROGRESS_PATH"
          data-testid="learn-progress-link"
          class="tap-row underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
          >See your progress</NuxtLink
        >
      </p>
      <p class="mt-2 text-sm text-stone-600 dark:text-stone-400">
        The level picks the new words, up to {{ REVIEW_NEW_PER_DAY }} a day; a
        word you have begun comes back whatever its level.
        <span class="touch:hidden"
          >Enter or Space: show the answer, or move on. Number keys: pick a
          choice, or choose {{ gradeNames }}.</span
        >
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "#app";
import FlashAnswer from "./FlashAnswer.vue";
import FlashDeck from "./FlashDeck.vue";
import FlashMore from "./FlashMore.vue";
import LevelPicker from "./LevelPicker.vue";
import PageSkeleton from "./PageSkeleton.vue";
import ReviewTrouble from "./ReviewTrouble.vue";
import SignInAgain from "./SignInAgain.vue";
import StylePicker from "./StylePicker.vue";
import WordQuiz from "./WordQuiz.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useReviews } from "../composables/useReviews";
import { wordQuestion, wordStyle } from "../utils/learn";
import {
  TROUBLE_TEXT,
  type ReviewTrouble as Trouble,
} from "../utils/review-trouble";
import { learnTodayPath } from "../utils/seo";
import { wordNoun } from "~~/shared/count";
import { isJlptLevel } from "~~/shared/jlpt";
import { REVIEW_NEW_PER_DAY } from "~~/shared/limits";
import { LEARN_BROWSE_PATH, PROGRESS_PATH } from "~~/shared/nav";
import { REVIEW_BINARY_GRADES, type ReviewGrade } from "~~/shared/review";

/**
 * The Learn page's reviews, for the site's owner: the words due today and the
 * day's new ones, each answer saved. Tells the page when they opened, or why
 * they did not.
 */
const emit = defineEmits<{ opened: []; trouble: [why: Trouble] }>();

const route = useRoute();
/** Which level new words come from: in the address, as on the Learn page. */
const level = computed(() => {
  const raw = route?.query?.level;
  return isJlptLevel(raw) ? raw : undefined;
});
const {
  loading,
  trouble,
  word,
  pool,
  done,
  total,
  later,
  nextInDays,
  saving,
  saveTrouble,
  load,
  answer,
  record,
  advance,
} = useReviews(() => level.value);

watch(loading, (now) => {
  if (now) return;
  if (trouble.value) emit("trouble", trouble.value);
  else emit("opened");
});
/** The trouble to tell. The page puts the free cards in place of closed reviews. */
const shown = computed(() =>
  trouble.value === "closed" ? null : trouble.value,
);

const revealed = ref(false);
/** Whether the card's question was answered right; null when it was only turned. */
const right = ref<boolean | null>(null);
/** Tracks the in-flight auto-save when a quiz question is answered. */
let autoSaving: Promise<boolean> | null = null;
watch([word, done], () => {
  revealed.value = false;
  autoSaving = null;
});
watch(revealed, (shown) => {
  if (!shown && autoSaving === null) right.value = null;
});
const style = useCardStyle();
const asks = computed(() =>
  word.value ? wordStyle(style.value, "term", word.value) : "flip",
);

const nextText = computed(() =>
  nextInDays.value === undefined
    ? ""
    : nextInDays.value === 1
      ? "The next word is due tomorrow"
      : `The next word is due in ${nextInDays.value} days`,
);

const gradeNames = REVIEW_BINARY_GRADES.map((g) => g.label).join(" / ");

const deck = ref<{ focusTurn: () => void } | null>(null);
const finished = ref<HTMLElement | null>(null);
const focusAfterMove = async () => {
  await nextTick();
  if (deck.value) deck.value.focusTurn();
  else finished.value?.focus();
};

/** Quiz answers auto-grade immediately (right → good, wrong → again) while
 *  keeping the answer visible until the reader advances. */
const onAnswered = (was: boolean) => {
  right.value = was;
  autoSaving = record(was ? "good" : "again");
};

/** Advances after an auto-graded quiz card, retrying if the save failed. */
const next = async () => {
  if (right.value === null) return;
  const grade: ReviewGrade = right.value ? "good" : "again";
  const ok = autoSaving ? await autoSaving : await record(grade);
  if (!ok) {
    autoSaving = record(grade);
    return;
  }
  autoSaving = null;
  if (!advance()) return;
  await focusAfterMove();
};

/** Saves a self-graded answer (flip mode); focus moves to the next card, or
 *  to the closing words. */
const give = async (grade: ReviewGrade) => {
  if (!(await answer(grade))) return;
  await focusAfterMove();
};

/** Whether a control has focus that Enter and Space already work. The quiz is
 *  not one once answered: focus rests there, and the same keys move on. */
const onControl = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  return (
    !!target?.closest?.("a, button, summary, input, select, textarea") &&
    !target.closest("[data-testid=quiz-choices], #quiz-typed")
  );
};

/** Keys: Enter/Space advances an auto-graded card; 1/2 grade a turned flip card. */
const onKey = (event: KeyboardEvent) => {
  if (
    !revealed.value ||
    event.defaultPrevented ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  if (right.value !== null) {
    if ((event.key === "Enter" || event.key === " ") && !onControl(event)) {
      event.preventDefault();
      void next();
    }
    return;
  }
  const grade = REVIEW_BINARY_GRADES[Number(event.key) - 1];
  if (!grade) return;
  event.preventDefault();
  void give(grade.id);
};
onMounted(() => document.addEventListener("keydown", onKey));
onUnmounted(() => document.removeEventListener("keydown", onKey));
</script>
