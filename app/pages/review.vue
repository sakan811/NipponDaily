<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-3xl pt-3 pb-6 sm:pt-6 flex-1"
    >
      <PageHero kicker="Review" title="Today's reviews" compact>
        Say what the word means, turn the card, then say how well you knew it.
      </PageHero>

      <div
        v-if="trouble"
        data-testid="review-trouble"
        role="status"
        class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-700 dark:text-stone-300"
      >
        <template v-if="trouble === 'closed'">
          <p>This page is private to the site's owner.</p>
          <NuxtLink
            :to="SECTION_PATHS.learn"
            class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
            >Open the flashcards for everyone</NuxtLink
          >
        </template>
        <template v-else>
          <p>{{ TROUBLE_TEXT[trouble] }}</p>
          <UButton
            data-testid="review-retry"
            size="md"
            @click="trouble === 'unreachable' ? reloadPage() : load()"
          >
            Try again
          </UButton>
        </template>
      </div>

      <template v-else>
        <div class="mt-2 sm:mt-4 text-sm">
          <LevelPicker
            label="New words by JLPT level"
            :picked="level ? [level] : []"
            :link-to="levelLink"
          />
        </div>

        <PageSkeleton v-if="loading" deck />

        <FlashDeck
          v-else-if="word"
          ref="deck"
          v-model:revealed="revealed"
          :position="done"
          :total="total"
          :prompt-label="PROMPT"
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
          <template #answer>
            <FlashAnswer :word="word" mode="term" />
          </template>
          <template #more>
            <div class="flex flex-wrap items-center justify-center gap-x-4">
              <span
                class="season-chip border border-stone-300 dark:border-stone-700 px-2 py-0.5 text-xs text-stone-700 dark:text-stone-300"
                >JLPT {{ word.level }}</span
              >
              <NuxtLink
                :to="`/words/${word.date}`"
                class="hint tap-row text-sm underline hover:text-primary-600 dark:hover:text-primary-400"
                >Open the word's page</NuxtLink
              >
            </div>
          </template>
          <template #steps>
            <UButton
              v-for="(grade, i) in REVIEW_GRADES"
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
          <template #end>This is the last card for now.</template>

          <p
            v-if="saveTrouble"
            role="alert"
            data-testid="review-not-saved"
            class="text-center text-sm text-error-600 dark:text-error-400"
          >
            Your answer was not saved.
            {{
              TROUBLE_TEXT[
                saveTrouble === "closed" ? "unreachable" : saveTrouble
              ]
            }}
          </p>
        </FlashDeck>

        <div
          v-else
          ref="finished"
          tabindex="-1"
          data-testid="review-done"
          class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-700 dark:text-stone-300"
        >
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
            Go on
          </UButton>
        </div>

        <p class="mt-4 text-sm text-stone-600 dark:text-stone-400">
          The level picks the new words, up to {{ REVIEW_NEW_PER_DAY }} a day; a
          word you have begun comes back whatever its level.
          <span class="touch:hidden"
            >Enter or Space: show the answer. 1 to {{ REVIEW_GRADES.length }}:
            answer.</span
          >
        </p>
      </template>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "#app";
import AppShell from "../components/AppShell.vue";
import FlashAnswer from "../components/FlashAnswer.vue";
import FlashDeck from "../components/FlashDeck.vue";
import LevelPicker from "../components/LevelPicker.vue";
import PageHero from "../components/PageHero.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import { usePageSeo } from "../composables/usePageSeo";
import { useReviews } from "../composables/useReviews";
import { LEARN_MODES } from "../utils/learn";
import { wordNoun } from "~~/shared/count";
import { isJlptLevel } from "~~/shared/jlpt";
import { REVIEW_NEW_PER_DAY } from "~~/shared/limits";
import { REVIEW_PATH, SECTION_PATHS } from "~~/shared/nav";
import { REVIEW_GRADES, type ReviewGrade } from "~~/shared/review";
import type { JlptLevel } from "~~/types/index";

const PROMPT = LEARN_MODES.find((m) => m.id === "term")!.prompt;
const TROUBLE_TEXT = {
  unreachable:
    "The reviews could not be reached. You may be offline, or need to sign in again.",
  failed:
    "The review database did not answer. It may be paused; try again shortly.",
  refused:
    "The review database refused this site's key. Check the secret key in the hosting settings, then deploy again.",
} as const;

const route = useRoute();
/** Which level new words come from: in the address, as on the Learn page. */
const level = computed(() => {
  const raw = route?.query?.level;
  return isJlptLevel(raw) ? raw : undefined;
});
const levelLink = (to?: JlptLevel) =>
  to ? `${REVIEW_PATH}?level=${to}` : REVIEW_PATH;

const {
  loading,
  trouble,
  word,
  done,
  total,
  later,
  nextInDays,
  saving,
  saveTrouble,
  load,
  answer,
} = useReviews(() => level.value);

const revealed = ref(false);
watch([word, done], () => (revealed.value = false));

const nextText = computed(() =>
  nextInDays.value === undefined
    ? ""
    : nextInDays.value === 1
      ? "The next word is due tomorrow"
      : `The next word is due in ${nextInDays.value} days`,
);

/** A full load, so a sign-in that ran out is asked for again. */
const reloadPage = () => window.location.reload();

const deck = ref<{ focusTurn: () => void } | null>(null);
const finished = ref<HTMLElement | null>(null);
/** Saves the answer; the buttons then go, so focus moves to the next card, or
 *  to the closing words. */
const give = async (grade: ReviewGrade) => {
  if (!(await answer(grade))) return;
  await nextTick();
  if (deck.value) deck.value.focusTurn();
  else finished.value?.focus();
};

/** The number keys answer a turned card. */
const onKey = (event: KeyboardEvent) => {
  if (
    !revealed.value ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  const grade = REVIEW_GRADES[Number(event.key) - 1];
  if (!grade) return;
  event.preventDefault();
  void give(grade.id);
};
onMounted(() => document.addEventListener("keydown", onKey));
onUnmounted(() => document.removeEventListener("keydown", onKey));

usePageSeo({
  title: "Reviews",
  description: "The site owner's own word reviews.",
  path: REVIEW_PATH,
  noindex: true,
});
</script>
