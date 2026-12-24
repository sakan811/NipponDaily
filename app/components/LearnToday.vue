<template>
  <div>
    <!-- Outside the trouble below: one deck's may leave the others open. -->
    <div class="mt-1.5 sm:mt-2 text-sm">
      <LinkRow
        testid="today-decks"
        label="Today's reviews by deck"
        kicker="Today"
        named
        :choices="decks"
      />
    </div>
    <ReviewTrouble v-if="shown" :trouble="shown" @retry="reload" />

    <template v-else>
      <div class="mt-1.5 sm:mt-2 text-sm">
        <CardOptions :modes="picks" :mode="picked ?? ''">
          <LevelPicker
            v-if="deck === 'word'"
            label="New words by JLPT level"
            heading="New words from"
            :picked="level ? [level] : []"
            :link-to="learnTodayPath"
          />
          <LinkRow
            v-else
            testid="today-picks"
            :label="
              deck === 'kanji'
                ? 'New kanji by school grade'
                : 'New kana by script'
            "
            :heading="`New ${deck} from`"
            :choices="deckPicks"
            :wrap="deck === 'kanji'"
          />
          <StylePicker />
        </CardOptions>
      </div>

      <PageSkeleton v-if="loading" deck />

      <FlashDeck
        v-else-if="item"
        ref="deckBox"
        v-model:revealed="revealed"
        :position="done"
        :total="total"
        :prompt-label="question"
        :prompt-text="front"
        prompt-lang="ja"
      >
        <template #prompt>
          <p
            data-testid="learn-prompt"
            lang="ja"
            class="term-title leading-tight break-all max-w-full"
            :class="word ? 'text-5xl sm:text-6xl' : 'text-6xl sm:text-7xl'"
          >
            {{ front }}
          </p>
        </template>
        <template v-if="asks !== 'flip'" #ask>
          <WordQuiz
            v-if="word"
            :key="`${word.date}:${done}:${asks}`"
            v-model:revealed="revealed"
            :word="word"
            mode="term"
            :asks="asks"
            :pool="words"
            :seed="String(done)"
            @answered="onAnswered"
          />
          <FlashQuiz
            v-else-if="asks === 'type'"
            :key="`${front}:${done}:type`"
            v-model:revealed="revealed"
            :hint="kanji ? 'A reading, in kana or romaji' : 'Sound, in romaji'"
            :is-right="
              (typed) =>
                kanji ? isKanjiReading(typed, kanji) : isSound(typed, front)
            "
            @answered="onAnswered"
          />
          <FlashQuiz
            v-else
            :key="`${front}:${done}:choose`"
            v-model:revealed="revealed"
            :choices="choices"
            @answered="onAnswered"
          />
        </template>
        <template #answer>
          <FlashAnswer v-if="word" :word="word" mode="term" />
          <KanjiAnswer v-else-if="kanji" :kanji="kanji" mode="kanji" />
          <KanaAnswer v-else-if="kana" :card="kana" mode="kana" />
        </template>
        <template #more>
          <FlashMore v-if="word" :key="word.date" :word="word" />
          <NuxtLink
            v-else-if="kanji"
            :to="kanjiPath(kanji.char)"
            data-testid="kanji-open-page"
            class="hint tap-row text-sm underline hover:text-primary-600 dark:hover:text-primary-400"
            >Open the kanji page</NuxtLink
          >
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
              v-for="(choice, i) in REVIEW_GRADES"
              :key="choice.id"
              :data-testid="`review-${choice.id}`"
              class="tap-target justify-center px-1!"
              :color="choice.id === 'good' ? 'primary' : 'neutral'"
              :variant="choice.id === 'good' ? 'solid' : 'outline'"
              :aria-keyshortcuts="String(i + 1)"
              :loading="saving === choice.id"
              :disabled="!!saving && saving !== choice.id"
              @click="give(choice.id)"
            >
              {{ choice.label }}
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
          {{ later }} more {{ cardNoun(deck, later) }}
          {{ later === 1 ? "is" : "are" }} waiting.
        </p>
        <p v-else-if="done">
          {{
            others.length
              ? `Those are all the ${cardNoun(deck, 2)} for today.`
              : "That is all for today."
          }}
        </p>
        <p v-else>
          Nothing to review now{{ nextText ? `. ${nextText}` : "" }}.
        </p>
        <UButton
          v-if="later > 0"
          data-testid="review-more"
          size="md"
          @click="reload"
        >
          Review the rest
        </UButton>
        <div v-if="others.length" class="flex flex-wrap gap-2">
          <UButton
            v-for="(other, i) in others"
            :key="other.id"
            :data-testid="`review-go-${other.id}`"
            :to="other.to"
            size="md"
            :variant="i || later > 0 ? 'outline' : 'solid'"
          >
            Go on to {{ other.left }} {{ cardNoun(other.id, other.left) }}
          </UButton>
        </div>
        <p class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <NuxtLink
            :to="PROGRESS_PATH"
            data-testid="review-done-progress"
            class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >See your progress</NuxtLink
          >
          <NuxtLink
            :to="DECK_INFO[deck].free"
            data-testid="review-done-practise"
            class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >Practise more {{ cardNoun(deck, 2) }}</NuxtLink
          >
        </p>
      </div>

      <p v-if="loading || item" class="mt-4 text-sm">
        <NuxtLink
          :to="PROGRESS_PATH"
          data-testid="learn-progress-link"
          class="tap-row underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
          >See your progress</NuxtLink
        >
      </p>
      <p class="mt-2 text-sm text-stone-600 dark:text-stone-400">
        The {{ picker }} picks the new {{ cardNoun(deck, 2) }}, up to
        {{ REVIEW_NEW_PER_DAY[deck] }} a day<template v-if="deck === 'kanji'"
          >, those in the most words first</template
        >; a {{ cardNoun(deck, 1) }} you have begun comes back whatever its
        {{ picker }}.
        <span class="touch:hidden"
          >Enter or Space: show the answer, or move on. Number keys: pick a
          choice, or choose {{ gradeNames }}.</span
        >
      </p>
      <KanjiCredit v-if="deck === 'kanji'" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "#app";
import CardOptions from "./CardOptions.vue";
import FlashAnswer from "./FlashAnswer.vue";
import FlashDeck from "./FlashDeck.vue";
import FlashMore from "./FlashMore.vue";
import FlashQuiz from "./FlashQuiz.vue";
import KanaAnswer from "./KanaAnswer.vue";
import KanjiAnswer from "./KanjiAnswer.vue";
import KanjiCredit from "./KanjiCredit.vue";
import LevelPicker from "./LevelPicker.vue";
import LinkRow from "./LinkRow.vue";
import PageSkeleton from "./PageSkeleton.vue";
import ReviewTrouble from "./ReviewTrouble.vue";
import SignInAgain from "./SignInAgain.vue";
import StylePicker from "./StylePicker.vue";
import WordQuiz from "./WordQuiz.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useReviews } from "../composables/useReviews";
import { KANA_SCRIPTS, kanaCards } from "../data/kana-guide";
import {
  gradeChoices,
  scriptChoices,
  type LinkChoice,
} from "../utils/deck-picks";
import {
  DECK_INFO,
  KANJI_DECKS,
  wordQuestion,
  wordStyle,
} from "../utils/learn";
import {
  isKanjiReading,
  isSound,
  kanaCardChoices,
  kanjiChoices,
} from "../utils/quiz";
import { cardOf, isKana, isKanji, isWord } from "../utils/review-item";
import {
  TROUBLE_TEXT,
  type ReviewTrouble as Trouble,
} from "../utils/review-trouble";
import { isPlainPress, onQuestion } from "../utils/keys";
import { kanjiPath, learnTodayPath, todayPath } from "../utils/seo";
import { isJlptLevel, JLPT_LEVELS } from "~~/shared/jlpt";
import { REVIEW_NEW_PER_DAY } from "~~/shared/limits";
import { PROGRESS_PATH } from "~~/shared/nav";
import {
  CARD_DECKS,
  REVIEW_GRADES,
  cardNoun,
  type CardDeck,
  type ReviewGrade,
} from "~~/shared/review";

/**
 * The Learn page's reviews, for the site's owner: the words, kanji or kana due
 * today and the day's new ones, each answer saved. Tells the page when they opened, or why
 * they did not.
 */
const emit = defineEmits<{ opened: []; trouble: [why: Trouble] }>();

const route = useRoute();
/** Which deck, and where its new cards come from: in the address. */
const deck = computed<CardDeck>(
  () => CARD_DECKS.find((d) => d === route?.query?.deck) ?? "word",
);
const level = computed(() => {
  const raw = route?.query?.level;
  return isJlptLevel(raw) ? raw : undefined;
});
const grade = computed(
  () => KANJI_DECKS.find((g) => g.group && g.id === route?.query?.grade)?.id,
);
const script = computed(() =>
  KANA_SCRIPTS.find((s) => s === route?.query?.script),
);
/** What picks the deck's new cards, and what is picked. */
const picker = computed(
  () => ({ word: "level", kanji: "grade", kana: "script" })[deck.value],
);
const picked = computed(
  () =>
    ({ word: level.value, kanji: grade.value, kana: script.value })[deck.value],
);
const deckPicks = computed(() => {
  const linkTo = (to?: string) => todayPath(deck.value, to);
  return deck.value === "kanji"
    ? gradeChoices(grade.value, linkTo)
    : scriptChoices(script.value, linkTo);
});
/** The picks by name, for the button that folds them on a phone. */
const picks = computed(() => [
  { id: "", label: `Every ${picker.value}` },
  ...(deck.value === "word"
    ? JLPT_LEVELS.map((id) => ({ id: id as string, label: id as string }))
    : deckPicks.value.map(({ id, label, before }) => ({
        id,
        label: before ? `${before} ${label}` : label,
      }))),
]);
const {
  loading,
  trouble,
  item,
  pool,
  done,
  total,
  later,
  nextInDays,
  left,
  saving,
  saveTrouble,
  load,
  answer,
  record,
  advance,
} = useReviews(
  () => deck.value,
  () => ({ [picker.value]: picked.value }),
);

const word = computed(() => (isWord(item.value) ? item.value : undefined));
/** Kept, not rebuilt on each drawing: the picked choice is known by identity. */
const words = computed(() => pool.value.filter(isWord));
const kanji = computed(() => (isKanji(item.value) ? item.value : undefined));
const kana = computed(() => {
  const now = item.value;
  return isKana(now) ? kanaCards().find((c) => c.kana === now.kana) : undefined;
});
/** What faces up: the word, kanji or kana itself. */
const front = computed(() =>
  word.value ? word.value.term : item.value ? cardOf(item.value) : "",
);

const decks = computed<LinkChoice[]>(() =>
  CARD_DECKS.map((id) => ({
    id,
    label: DECK_INFO[id].label,
    to: todayPath(id),
    current: deck.value === id,
    left: left.value[id],
  })),
);
/** The other decks with something left today, for the end of this one. */
const others = computed(() =>
  CARD_DECKS.filter((id) => id !== deck.value).flatMap((id) => {
    const n = left.value[id];
    return n ? [{ id, left: n, to: todayPath(id) }] : [];
  }),
);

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
watch([item, done], () => {
  revealed.value = false;
  autoSaving = null;
  // Another card has no answer yet, even when the last one was put face down.
  right.value = null;
});
watch(revealed, (shown) => {
  if (!shown && autoSaving === null) right.value = null;
});
const style = useCardStyle();
const choices = computed(() =>
  kanji.value
    ? kanjiChoices(kanji.value, pool.value.filter(isKanji), String(done.value))
    : kana.value
      ? kanaCardChoices(kana.value, "kana", kanaCards())
      : [],
);
/** How the card asks. A kanji with no reading to type offers choices, and one
 *  with nothing to choose from is only turned. */
const asks = computed(() => {
  if (word.value) return wordStyle(style.value, "term", word.value);
  const typed =
    !kanji.value || kanji.value.on.length + kanji.value.kun.length > 0;
  if (style.value === "type" && typed) return "type";
  return style.value !== "flip" && choices.value.length ? "choose" : "flip";
});
const question = computed(() =>
  kana.value
    ? "How does it sound?"
    : kanji.value
      ? asks.value === "type"
        ? "How is it read?"
        : "What does this kanji mean?"
      : wordQuestion("term", asks.value),
);

const nextText = computed(() =>
  nextInDays.value === undefined
    ? ""
    : nextInDays.value === 1
      ? `The next ${cardNoun(deck.value, 1)} is due tomorrow`
      : `The next ${cardNoun(deck.value, 1)} is due in ${nextInDays.value} days`,
);

const gradeNames = REVIEW_GRADES.map((g) => g.label).join(" / ");

const deckBox = ref<{ focusTurn: () => void } | null>(null);
const finished = ref<HTMLElement | null>(null);
const focusAfterMove = async () => {
  await nextTick();
  if (deckBox.value) deckBox.value.focusTurn();
  else finished.value?.focus();
};

/** Loads the deck for a button that leaves the page with it, and puts focus on
 *  what came: the first card, the closing words, or the button once more. */
const reload = async () => {
  await load();
  await focusAfterMove();
  if (shown.value)
    document
      .querySelector<HTMLElement>("[data-testid=review-retry]")
      ?.focus({ preventScroll: true });
};

/** Quiz answers auto-grade immediately (right → good, wrong → again) while
 *  keeping the answer visible until the reader advances. */
const onAnswered = (was: boolean) => {
  right.value = was;
  autoSaving = record(was ? "good" : "again");
};

/** Advances after an auto-graded quiz card, retrying if the save failed. An
 *  answer whose deck was left while it was being saved is not a failure: the
 *  card now on top was never answered, so nothing is sent for it. */
const next = async () => {
  if (right.value === null) return;
  const grade: ReviewGrade = right.value ? "good" : "again";
  const ok = autoSaving ? await autoSaving : await record(grade);
  if (!ok) {
    if (saveTrouble.value) autoSaving = record(grade);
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
    !onQuestion(event)
  );
};

/** Keys: Enter/Space advances an auto-graded card; 1/2 grade a turned flip card. */
const onKey = (event: KeyboardEvent) => {
  if (!revealed.value || !isPlainPress(event)) return;
  if (right.value !== null) {
    if ((event.key === "Enter" || event.key === " ") && !onControl(event)) {
      event.preventDefault();
      void next();
    }
    return;
  }
  const grade = REVIEW_GRADES[Number(event.key) - 1];
  if (!grade) return;
  event.preventDefault();
  void give(grade.id);
};
onMounted(() => document.addEventListener("keydown", onKey));
onUnmounted(() => document.removeEventListener("keydown", onKey));
</script>
