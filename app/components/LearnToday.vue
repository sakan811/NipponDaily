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
    <StreakStrip v-if="streak && !shown" :streak="streak" />
    <ReviewTrouble v-if="shown" :trouble="shown" @retry="reload" />

    <template v-else>
      <p
        v-if="revising || quick"
        :data-testid="quick ? 'quick-note' : 'revise-note'"
        class="mt-2 text-sm text-stone-700 dark:text-stone-300"
      >
        <template v-if="quick">
          Quick review: up to {{ REVIEW_QUICK_LIMIT }} due
          {{ cardNoun(deck, 2) }}, none of them new. Just pick the answers.
        </template>
        <template v-else>
          Revision: the {{ cardNoun(deck, 2) }} you know least. A miss brings
          one back into today's reviews.
        </template>
        <NuxtLink
          :to="todayPath(deck)"
          class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >Back to today's</NuxtLink
        >
      </p>
      <div v-if="!quick" class="mt-1.5 sm:mt-2 text-sm">
        <CardOptions
          :modes="picks"
          :mode="picked ?? ''"
          :also="way === 'mixed' ? undefined : `${wayLabel}, ${styleLabel}`"
        >
          <template v-if="quickOffered" #beside>
            <div class="flex items-center sm:gap-3">
              <span
                class="kicker sr-only whitespace-nowrap sm:upright:not-sr-only sm:upright:w-20 sm:upright:shrink-0 text-stone-600 dark:text-stone-400"
                >Lazy day</span
              >
              <NuxtLink
                :to="quickPath(deck)"
                data-testid="review-quick"
                class="inline-flex items-center justify-center text-center"
                :class="[CHIP, CHIP_OFF]"
                >Quick review</NuxtLink
              >
            </div>
          </template>
          <LevelPicker
            v-if="deck === 'word' && !revising"
            label="New words by JLPT level"
            heading="New words from"
            :picked="level ? [level] : []"
            :link-to="learnTodayPath"
          />
          <LinkRow
            v-else-if="!revising"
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
          <ModePicker
            name="way"
            label="Ask"
            group="What the cards ask"
            :modes="REVIEW_WAYS[deck]"
            :mode="way"
            @pick="ways = { ...ways, [deck]: $event }"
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
        :shown="teaching"
        :prompt-label="question"
        :prompt-text="front"
        :prompt-lang="frontIsJapanese ? 'ja' : undefined"
      >
        <template #prompt>
          <template v-if="gap">
            <p
              data-testid="learn-prompt"
              lang="ja"
              class="text-xl sm:text-3xl font-serif leading-loose text-stone-900 dark:text-white [&_rt]:text-[0.6em] [&_rt]:text-stone-700 dark:[&_rt]:text-stone-300"
            >
              <SentenceText :example="gap" :gap="!revealed" />
            </p>
            <p
              data-testid="learn-gap-en"
              class="text-sm sm:text-base font-body-serif text-stone-700 dark:text-stone-300"
            >
              {{ gap.en }}
            </p>
          </template>
          <template v-else-if="kanjiGap">
            <p
              data-testid="learn-prompt"
              lang="ja"
              class="term-title text-5xl sm:text-6xl leading-tight break-all max-w-full"
            >
              <SentenceText
                :example="{ ja: kanjiGap.term, form: kanji!.char }"
                :gap="!revealed"
                one
              />
            </p>
            <p
              data-testid="learn-gap-en"
              class="text-sm sm:text-base font-body-serif text-stone-700 dark:text-stone-300"
            >
              <span lang="ja">{{ kanjiGap.kana }}</span> ·
              <JaText :text="kanjiGap.meaning" />
            </p>
          </template>
          <p
            v-else-if="meaningUp"
            data-testid="learn-prompt"
            class="text-xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere] max-w-full"
          >
            <JaText :text="front" />
          </p>
          <p
            v-else
            data-testid="learn-prompt"
            :lang="frontIsJapanese ? 'ja' : undefined"
            class="term-title leading-tight break-all max-w-full"
            :class="word ? 'text-5xl sm:text-6xl' : 'text-6xl sm:text-7xl'"
          >
            {{ front }}
          </p>
        </template>
        <template v-if="asks !== 'flip' && !teaching" #ask>
          <WordQuiz
            v-if="word"
            :key="`${word.date}:${done}:${faces}:${asks}`"
            v-model:revealed="revealed"
            :word="word"
            :mode="faces"
            :asks="asks"
            :pool="words"
            :seed="String(done)"
            :mix-ups="cardMixUps"
            @answered="onAnswered"
          />
          <FlashQuiz
            v-else-if="asks === 'type'"
            :key="`${cardOf(item)}:${done}:type`"
            v-model:revealed="revealed"
            :hint="kanji ? 'A reading, in kana or romaji' : 'Sound, in romaji'"
            :is-right="
              (typed) =>
                kanji
                  ? isKanjiReading(typed, kanji)
                  : isSound(typed, cardOf(item!))
            "
            @answered="onAnswered"
          />
          <FlashQuiz
            v-else
            :key="`${cardOf(item)}:${done}:${side}:choose`"
            v-model:revealed="revealed"
            :choices="choices"
            :mix-ups="cardMixUps"
            :lang="side === 'kanji' || side === 'kana' ? undefined : 'ja'"
            :large="['alike', 'gap', 'sound', 'pair'].includes(side)"
            @answered="onAnswered"
          />
        </template>
        <template #answer>
          <FlashAnswer v-if="word" :word="word" :mode="faces" />
          <KanjiAnswer
            v-else-if="kanji"
            :kanji="kanji"
            :mode="
              side === 'alike' ? 'alike' : side === 'gap' ? 'shape' : 'kanji'
            "
          />
          <KanaAnswer
            v-else-if="kana"
            :card="kana"
            :mode="side === 'sound' || side === 'alike' ? 'sound' : 'kana'"
            :twin="side === 'pair' ? kanaTwin(kana, kanaCards()) : undefined"
          />
        </template>
        <template #more>
          <FlashMore
            v-if="word"
            :key="word.date"
            :word="word"
            :sentence="teaching || right === false"
          />
        </template>
        <template v-if="teaching" #steps>
          <UButton
            data-testid="review-known"
            class="tap-target justify-center px-1!"
            color="neutral"
            variant="outline"
            @click="learn(true)"
          >
            I know it already
          </UButton>
          <UButton
            ref="learnButton"
            data-testid="review-learn"
            class="tap-target justify-center"
            color="primary"
            variant="solid"
            icon="i-heroicons-arrow-right"
            trailing
            @click="learn()"
          >
            Got it
          </UButton>
        </template>
        <template v-else #steps>
          <p
            v-if="right && run >= RUN_PRAISED"
            data-testid="review-run"
            role="status"
            class="card-reveal col-span-full text-center text-sm font-semibold text-primary-700 dark:text-primary-300"
          >
            {{ run }} right in a row
          </p>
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
        <div v-if="done" class="flex items-center gap-4">
          <HanamaruMark v-if="praised" />
          <div class="space-y-1">
            <p class="text-lg">
              You answered {{ done }} {{ done === 1 ? "card" : "cards" }}.
            </p>
            <p data-testid="review-sum" class="text-sm">{{ sumText }}</p>
            <p v-if="streak" data-testid="review-streak" class="text-sm">
              {{ streakText(streak) }}. {{ goalText(streak) }}.
            </p>
          </div>
        </div>
        <ReviewMissed v-if="missed.length" :missed="missed" :mix-ups="mixUps" />
        <p v-if="quick && !done">
          No {{ cardNoun(deck, 2) }} are due now.
          {{
            later
              ? "New ones wait in today's reviews."
              : nextText && `${nextText}.`
          }}
        </p>
        <p v-else-if="later > 0">
          {{ later }} more {{ cardNoun(deck, later) }}
          {{ later === 1 ? "is" : "are" }} waiting.
        </p>
        <p v-else-if="revising">
          {{
            done
              ? "That is the end of this revision."
              : `There are no ${cardNoun(deck, 2)} to revise: start some first, or come back once today's are done.`
          }}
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
          v-if="quick ? laterDue > 0 : later > 0"
          data-testid="review-more"
          size="md"
          @click="reload"
        >
          {{ quick ? "Another quick set" : "Next set" }}
        </UButton>
        <UButton
          v-if="revising || (quick && later > 0)"
          data-testid="review-back"
          :to="todayPath(deck)"
          size="md"
          :variant="quick && laterDue > 0 ? 'outline' : 'solid'"
          >Back to today's {{ cardNoun(deck, 2) }}</UButton
        >
        <UButton
          v-else-if="later === 0 && (done || weak)"
          data-testid="review-revise"
          :to="revisePath(deck)"
          size="md"
          :variant="others.length ? 'outline' : 'solid'"
          >Revise your weakest {{ cardNoun(deck, 2) }}</UButton
        >
        <div
          v-if="others.length && !(quick && later > 0)"
          class="flex flex-wrap gap-2"
        >
          <UButton
            v-for="(other, i) in others"
            :key="other.id"
            :data-testid="`review-go-${other.id}`"
            :to="other.to"
            size="md"
            :variant="i || later > 0 || revising ? 'outline' : 'solid'"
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

      <p
        v-if="undoTrouble"
        role="alert"
        data-testid="review-not-undone"
        class="mt-4 text-sm text-error-600 dark:text-error-400"
      >
        Your last answer was not undone.
        {{
          undoTrouble === "late"
            ? "It can no longer be taken back."
            : TROUBLE_TEXT[
                undoTrouble === "closed" ? "unreachable" : undoTrouble
              ]
        }}
        <SignInAgain
          v-if="undoTrouble === 'closed' || undoTrouble === 'unreachable'"
        />
      </p>
      <p
        v-if="loading || item || canUndo"
        class="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm"
      >
        <button
          v-if="canUndo"
          type="button"
          data-testid="review-undo"
          :aria-disabled="undoing"
          class="tap-row cursor-pointer underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
          @click="takeBack"
        >
          Undo last answer
        </button>
        <NuxtLink
          v-if="loading || item"
          :to="PROGRESS_PATH"
          data-testid="learn-progress-link"
          class="tap-row underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
          >See your progress</NuxtLink
        >
      </p>
      <p
        v-if="!revising && !quick"
        data-testid="review-pace"
        class="mt-2 text-sm text-stone-600 dark:text-stone-400"
      >
        You get up to {{ perDay ?? REVIEW_NEW_PER_DAY[deck] }} new
        {{ cardNoun(deck, 2) }} a day.
        <template v-if="perDay && perDay < REVIEW_NEW_PER_DAY[deck]">
          That is fewer than the usual {{ REVIEW_NEW_PER_DAY[deck] }}, because
          you got many cards wrong in the last {{ PROGRESS_RECENT_DAYS }} days.
        </template>
        They come from the {{ picker }} you pick, or from every {{ picker }} if
        you pick none.
        <template v-if="deck === 'kanji'">
          Kanji in words you have started come first.
        </template>
        <template v-else-if="deck === 'word'">
          The easiest level and the most used words come first.
        </template>
        The {{ cardNoun(deck, 2) }} you have already started come back from
        every {{ picker }}. A new one is shown to you first, then asked a few
        cards later.
        <span class="touch:hidden"
          >Enter or Space: show the answer, or move on. Number keys: pick a
          choice, or choose {{ gradeNames }}.</span
        >
      </p>
      <div v-if="gap" class="mt-4 space-y-1">
        <p class="text-xs text-stone-600 dark:text-stone-400">
          The sentence: <SentenceLinks :example="gap" />
        </p>
        <SentenceNote />
      </div>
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
import HanamaruMark from "./HanamaruMark.vue";
import JaText from "./JaText.vue";
import KanaAnswer from "./KanaAnswer.vue";
import KanjiAnswer from "./KanjiAnswer.vue";
import KanjiCredit from "./KanjiCredit.vue";
import LevelPicker from "./LevelPicker.vue";
import LinkRow from "./LinkRow.vue";
import ModePicker from "./ModePicker.vue";
import PageSkeleton from "./PageSkeleton.vue";
import ReviewMissed from "./ReviewMissed.vue";
import ReviewTrouble from "./ReviewTrouble.vue";
import SentenceLinks from "./SentenceLinks.vue";
import SentenceNote from "./SentenceNote.vue";
import SentenceText from "./SentenceText.vue";
import SignInAgain from "./SignInAgain.vue";
import StreakStrip from "./StreakStrip.vue";
import StylePicker from "./StylePicker.vue";
import WordQuiz from "./WordQuiz.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { useReviewWays } from "../composables/useReviewWays";
import { useNewDay } from "../composables/useNewDay";
import { useReviews } from "../composables/useReviews";
import { KANA_SCRIPTS, kanaCards } from "../data/kana-guide";
import {
  gradeChoices,
  scriptChoices,
  type LinkChoice,
} from "../utils/deck-picks";
import {
  CARD_STYLES,
  DECK_INFO,
  KANJI_DECKS,
  PLAIN_WAY,
  REVIEW_WAYS,
  cardQuestion,
  wordQuestion,
  wordStyle,
  type KanaSide,
  type KanjiSide,
  type WordSide,
} from "../utils/learn";
import {
  isKanjiReading,
  isSound,
  kanaCardChoices,
  kanaSides,
  kanaTwin,
  kanjiChoices,
  kanjiReadingChoices,
  kanjiSides,
  lookAlikeChoices,
  lookAlikes,
  mixedCardSide,
  mixedSide,
  wordSides,
  type MixUp,
} from "../utils/quiz";
import { GAP } from "../utils/sentence";
import { CHIP, CHIP_OFF } from "../utils/chip";
import { cardOf, isKana, isKanji, isWord } from "../utils/review-item";
import {
  TROUBLE_TEXT,
  type ReviewTrouble as Trouble,
} from "../utils/review-trouble";
import { isPlainPress, nothingFocused, onQuestion } from "../utils/keys";
import { goalText, percent, streakText } from "../utils/progress";
import { learnTodayPath, quickPath, revisePath, todayPath } from "../utils/seo";
import { isJlptLevel, JLPT_LEVELS } from "~~/shared/jlpt";
import { jstDate } from "~~/shared/jst";
import {
  DAILY_GOAL,
  PROGRESS_RECENT_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_QUICK_LIMIT,
  RUN_PRAISED,
} from "~~/shared/limits";
import { PROGRESS_PATH } from "~~/shared/nav";
import {
  CARD_DECKS,
  REVIEW_GRADES,
  cardNoun,
  type CardDeck,
  type ReviewGrade,
} from "~~/shared/review";
import { pointsOf } from "~~/shared/streak";
import type { SavedMixUp } from "~~/types/index";

/**
 * The Learn page's reviews: the words, kanji or kana due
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
/** A revision of the weakest cards, in place of the day's. */
const revising = computed(() => route?.query?.revise === "1");
/** A few due cards, each asked the plain way with answers to pick from. */
const quick = computed(() => !revising.value && route?.query?.quick === "1");
/** The picks by name, for the button that folds them on a phone. */
const picks = computed(() => [
  { id: "", label: revising.value ? "Revision" : `Every ${picker.value}` },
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
  dueCount,
  laterDue,
  nextInDays,
  left,
  knew,
  streak,
  perDay,
  weak,
  sentences,
  mixUps: savedMixUps,
  teaching,
  taught,
  missed,
  saving,
  saveTrouble,
  load,
  answer,
  record,
  advance,
  canUndo,
  undo,
  undoing,
  undoTrouble,
} = useReviews(
  () => deck.value,
  (): Record<string, string | undefined> =>
    revising.value
      ? { revise: "1" }
      : quick.value
        ? { quick: "1" }
        : { [picker.value]: picked.value },
);

/** Offered while it has something to ask. */
const quickOffered = computed(
  () =>
    !revising.value &&
    (loading.value || (dueCount.value > 0 && !!(item.value || later.value))),
);

const word = computed(() => (isWord(item.value) ? item.value : undefined));
/** Kept, not rebuilt on each drawing: the picked choice is known by identity. */
const words = computed(() => pool.value.filter(isWord));
const kanji = computed(() => (isKanji(item.value) ? item.value : undefined));
const kana = computed(() => {
  const now = item.value;
  return isKana(now) ? kanaCards().find((c) => c.kana === now.kana) : undefined;
});
const pickedStyle = useCardStyle();
const style = computed(() => (quick.value ? "choose" : pickedStyle.value));
const styleLabel = computed(
  () => CARD_STYLES.find((s) => s.id === style.value)!.label,
);
/** What the reader wants this deck's cards to ask. */
const ways = useReviewWays();
const way = computed(() =>
  quick.value ? PLAIN_WAY[deck.value] : ways.value[deck.value],
);
const wayLabel = computed(
  () => REVIEW_WAYS[deck.value].find((w) => w.id === way.value)?.label,
);
/** Whether the card on top is asked in any of its ways, another one each day.
 *  Typing asks for the reading alone, and a new card is shown the plain way. */
const mixing = computed(
  () => way.value === "mixed" && style.value !== "type" && !teaching.value,
);
/** How a word is asked: the way picked, where the word has what it takes. */
const faces = computed<WordSide>(() => {
  const now = word.value;
  if (!now) return "term";
  const has = {
    sentence: !!sentences.value[now.date],
    alike: lookAlikes(now, words.value).length > 0,
  };
  if (mixing.value) return mixedSide(now, jstDate(), has);
  return wordSides(now, has).find((s) => s === way.value) ?? "term";
});
/** How a kanji or a kana is asked, in the same way. */
const side = computed<KanjiSide | KanaSide>(() => {
  const now = kanji.value ?? kana.value;
  if (!now) return "kanji";
  const sides: (KanjiSide | KanaSide)[] =
    "char" in now ? kanjiSides(now) : kanaSides(now);
  if (mixing.value) return mixedCardSide(sides, cardOf(now), jstDate());
  return sides.find((s) => s === way.value) ?? sides[0]!;
});
/** The word the kanji on top is left out of. */
const kanjiGap = computed(() =>
  side.value === "gap" ? kanji.value?.gap?.word : undefined,
);
/** Whether a meaning faces up, and whether what does is Japanese. */
const meaningUp = computed(() =>
  word.value
    ? faces.value === "meaning"
    : !!kanji.value && side.value === "alike",
);
const frontIsJapanese = computed(
  () =>
    !meaningUp.value &&
    !(kana.value && (side.value === "sound" || side.value === "alike")),
);
/** The sentence the word on top is left out of. */
const gap = computed(() =>
  word.value && faces.value === "gap"
    ? sentences.value[word.value.date]
    : undefined,
);
/** What faces up: the word (or another side of it), kanji or kana itself. */
const front = computed(() => {
  if (gap.value)
    return `${gap.value.ja.replace(gap.value.form, GAP)} ${gap.value.en}`;
  if (kanjiGap.value) {
    const { term, kana: read, meaning } = kanjiGap.value;
    return `${term.replace(kanji.value!.char, GAP)} ${read} ${meaning}`;
  }
  if (kanji.value && meaningUp.value) return kanji.value.meanings.join(", ");
  if (kana.value && !frontIsJapanese.value) return kana.value.romaji;
  const now = word.value;
  if (!now) return item.value ? cardOf(item.value) : "";
  return faces.value === "meaning"
    ? now.meaning
    : faces.value === "reading"
      ? now.kana
      : now.term;
});

const decks = computed<LinkChoice[]>(() =>
  CARD_DECKS.map((id) => ({
    id,
    label: DECK_INFO[id].label,
    to: quick.value ? quickPath(id) : todayPath(id),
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
/** The mix-up that answer is saved with, for another try. */
let given: SavedMixUp | undefined;
watch([item, done, teaching], () => {
  // A new card shows its answer from the start.
  revealed.value = teaching.value;
  autoSaving = null;
  // Another card has no answer yet, even when the last one was put face down.
  right.value = null;
});
watch(revealed, (shown) => {
  if (!shown && autoSaving === null) right.value = null;
});

/** The day in Japan turned while a card was being answered. */
let dayTurned = false;

/** What each card was last mixed up with while the reviews are open, and the
 *  side it was asked by. */
const mixUps = ref<Record<string, MixUp & { side: string }>>({});

/** Right answers in a row, and the most of them, in this set. */
const run = ref(0);
const bestRun = ref(0);
/** Both, and the mix-ups, as they were before the last answer, for an undo. */
let runsBefore = [0, 0] as const;
let mixUpsBefore: typeof mixUps.value = {};
const countRun = (was: boolean) => {
  runsBefore = [run.value, bestRun.value];
  mixUpsBefore = mixUps.value;
  run.value = was ? run.value + 1 : 0;
  bestRun.value = Math.max(bestRun.value, run.value);
};
watch(loading, () => {
  run.value = bestRun.value = 0;
  dayTurned = false;
});
/** A set with nothing missed, or one that ends on the day's goal met. */
const praised = computed(
  () =>
    (done.value >= RUN_PRAISED && knew.value === done.value) ||
    (streak.value?.today.answers ?? 0) >= DAILY_GOAL,
);
const sumText = computed(() => {
  const points = pointsOf({ answers: done.value, knew: knew.value });
  return [
    `${percent(knew.value, done.value)} right`,
    ...(bestRun.value >= RUN_PRAISED ? [`${bestRun.value} in a row`] : []),
    `${points} points`,
  ].join(" · ");
});
const choices = computed(() => {
  if (kana.value)
    return kanaCardChoices(kana.value, side.value as KanaSide, kanaCards());
  if (!kanji.value) return [];
  if (side.value === "alike" || side.value === "gap")
    return lookAlikeChoices(kanji.value, side.value);
  return (side.value === "reading" ? kanjiReadingChoices : kanjiChoices)(
    kanji.value,
    pool.value.filter(isKanji),
    String(done.value),
  );
});
/** How the card asks. A kanji with no reading to type offers choices, and one
 *  with nothing to choose from is only turned. */
const asks = computed(() => {
  if (word.value) return wordStyle(style.value, faces.value, word.value);
  const typed = kanji.value
    ? (side.value === "kanji" || side.value === "reading") &&
      kanji.value.on.length + kanji.value.kun.length > 0
    : side.value === "kana";
  if (style.value === "type" && typed) return "type";
  return style.value !== "flip" && choices.value.length ? "choose" : "flip";
});
const askedBy = computed<string>(() => (word.value ? faces.value : side.value));
/** What the card on top was mixed up with, now and on earlier visits. A kanji
 *  left out of a word takes only its own: another could fit there. */
const cardMixUps = computed<MixUp[]>(() => {
  if (!item.value) return [];
  const card = cardOf(item.value);
  const now = mixUps.value[card];
  return [
    ...(now ? [now] : []),
    ...(savedMixUps.value[card] ?? []).map(({ wrong, of, ...was }) => ({
      ...was,
      wrong: { text: wrong, of, right: false },
    })),
  ].filter(
    (m) => !kanji.value || askedBy.value !== "gap" || m.side === askedBy.value,
  );
});
const question = computed(() =>
  teaching.value
    ? `New ${cardNoun(deck.value, 1)}`
    : kana.value
      ? cardQuestion("kana", side.value)
      : kanji.value
        ? asks.value === "type"
          ? "How is it read?"
          : cardQuestion("kanji", side.value)
        : wordQuestion(faces.value, asks.value),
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
const learnButton = ref<{ $el?: HTMLElement } | null>(null);
const finished = ref<HTMLElement | null>(null);
const focusAfterMove = async () => {
  await nextTick();
  if (teaching.value) learnButton.value?.$el?.focus({ preventScroll: true });
  else if (deckBox.value) deckBox.value.focusTurn();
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

/** Whether the card on top is being answered: turned, typed into or saved. */
const answering = () =>
  !!saving.value ||
  right.value !== null ||
  (revealed.value && !teaching.value) ||
  (document.activeElement instanceof HTMLInputElement &&
    !!document.activeElement.value);
const startDay = async () => {
  await load();
  if (nothingFocused()) await focusAfterMove();
};
/** A page left open overnight takes up the new day's cards and counts, once
 *  the card on screen is answered. */
useNewDay(
  () => {
    if (item.value && answering()) dayTurned = true;
    else void startDay();
  },
  () => streak.value?.week.at(-1)?.date ?? jstDate(),
);
/** After an answer: the next card, or the new day. */
const moveOn = () => (dayTurned ? startDay() : focusAfterMove());

/** Leaves a new card that was shown. */
const learn = async (alreadyKnown = false) => {
  taught(alreadyKnown);
  await focusAfterMove();
};

/** Quiz answers auto-grade immediately (right → good, wrong → again) while
 *  keeping the answer visible until the reader advances. The first answer
 *  counts, not one given after the card was turned back. */
const onAnswered = (was: boolean, mixed?: MixUp) => {
  if (right.value !== null) return;
  right.value = was;
  countRun(was);
  if (mixed && item.value)
    mixUps.value = {
      ...mixUps.value,
      [cardOf(item.value)]: { ...mixed, side: askedBy.value },
    };
  given = mixed && {
    side: askedBy.value,
    right: mixed.right,
    wrong: mixed.wrong.text,
    of: mixed.wrong.of,
  };
  autoSaving = record(was ? "good" : "again", given);
};

/** Advances after an auto-graded quiz card, retrying if the save failed. An
 *  answer whose deck was left while it was being saved is not a failure: the
 *  card now on top was never answered, so nothing is sent for it. */
const next = async () => {
  if (right.value === null) return;
  const grade: ReviewGrade = right.value ? "good" : "again";
  const ok = autoSaving ? await autoSaving : await record(grade, given);
  if (!ok) {
    if (saveTrouble.value) autoSaving = record(grade, given);
    return;
  }
  autoSaving = null;
  if (!advance()) return;
  await moveOn();
};

/** Saves a self-graded answer (flip mode); focus moves to the next card, or
 *  to the closing words. */
const give = async (grade: ReviewGrade) => {
  if (!(await answer(grade))) return;
  countRun(grade !== "again");
  await moveOn();
};

/** Takes the last answer back and asks its card again. */
const takeBack = async () => {
  if (!canUndo.value || undoing.value) return;
  // Before the card is asked again: a mis-tap is no mix-up.
  const mixed = mixUps.value;
  mixUps.value = mixUpsBefore;
  if (await undo()) {
    [run.value, bestRun.value] = runsBefore;
    await focusAfterMove();
    // An answer given meanwhile was not sent; "Next" sends it now.
  } else {
    autoSaving = null;
    mixUps.value = { ...mixed, ...mixUps.value };
  }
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
  if (teaching.value) {
    if ((event.key === "Enter" || event.key === " ") && !onControl(event)) {
      event.preventDefault();
      void learn();
    }
    return;
  }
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
