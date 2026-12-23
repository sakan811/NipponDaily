<template>
  <div>
    <div class="mt-1.5 sm:mt-2 space-y-1.5 sm:space-y-2 text-sm">
      <nav
        data-testid="kanji-grades"
        aria-label="Kanji by school grade"
        class="sm:flex sm:items-center sm:gap-3"
      >
        <span
          class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
          >Grade</span
        >
        <div class="flex flex-wrap gap-1.5 sm:gap-2 sm:flex-1">
          <NuxtLink
            v-for="choice in gradeChoices"
            :key="choice.id"
            :to="choice.to"
            :aria-current="choice.current ? 'page' : undefined"
            :class="[CHIP, choice.current ? CHIP_ON : CHIP_OFF]"
            >{{ choice.label }}</NuxtLink
          >
        </div>
      </nav>
      <ModePicker
        name="mode"
        label="Face up"
        group="Which side faces up"
        :modes="KANJI_MODES"
        :mode="mode"
        @pick="setMode"
      />
    </div>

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
      <p>No kanji from this grade has appeared in an open word yet.</p>
      <NuxtLink
        :to="KANJI_CARDS_PATH"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        >Show every kanji</NuxtLink
      >
    </div>

    <FlashDeck
      v-else-if="summary"
      v-model:revealed="revealed"
      :position="position"
      :total="order.length"
      :shuffled="!!shuffled"
      :prompt-label="promptLabel"
      :prompt-text="promptText"
      :prompt-lang="mode === 'kanji' ? 'ja' : undefined"
      @step="step"
      @shuffle="shuffle"
      @in-order="inOrder"
    >
      <template #prompt>
        <p
          v-if="mode === 'kanji'"
          data-testid="learn-prompt"
          lang="ja"
          class="term-title text-6xl sm:text-7xl leading-tight"
        >
          {{ summary.char }}
        </p>
        <p
          v-else-if="detail && !detailLoading"
          data-testid="learn-prompt"
          class="text-xl sm:text-3xl font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere] max-w-full"
        >
          {{ detail.meanings.join(", ") || "No meaning listed" }}
        </p>
        <p
          v-else-if="detailError"
          data-testid="kanji-detail-error"
          class="text-sm text-stone-600 dark:text-stone-400"
        >
          Could not load this kanji's meanings.
          <button
            type="button"
            class="underline hover:text-primary-600 dark:hover:text-primary-400"
            @click="refreshDetail()"
          >
            Try again
          </button>
        </p>
        <USkeleton v-else class="h-10 w-48 max-w-full" />
      </template>

      <template #answer>
        <template v-if="detail && !detailLoading">
          <div v-if="mode === 'meaning'">
            <dt class="kicker text-stone-600 dark:text-stone-400">Kanji</dt>
            <dd
              data-testid="kanji-answer-char"
              lang="ja"
              class="text-5xl font-serif text-stone-900 dark:text-white"
            >
              {{ detail.char }}
            </dd>
          </div>
          <div v-if="mode === 'kanji'" class="max-w-sm">
            <dt class="kicker text-stone-600 dark:text-stone-400">Meanings</dt>
            <dd
              data-testid="kanji-answer-meaning"
              class="text-xl font-body-serif text-stone-900 dark:text-white"
            >
              {{ detail.meanings.join(", ") || "None listed" }}
            </dd>
          </div>
          <div v-if="detail.on.length">
            <dt class="kicker text-stone-600 dark:text-stone-400">
              {{ KANJI_TERMS.onyomi.label }}
            </dt>
            <dd
              lang="ja"
              class="text-lg font-serif text-stone-900 dark:text-white"
            >
              {{ detail.on.join("・") }}
            </dd>
          </div>
          <div v-if="detail.kun.length">
            <dt class="kicker text-stone-600 dark:text-stone-400">
              {{ KANJI_TERMS.kunyomi.label }}
            </dt>
            <dd
              lang="ja"
              class="text-lg font-serif text-stone-900 dark:text-white"
            >
              {{ detail.kun.join("・") }}
            </dd>
          </div>
          <div>
            <dt class="kicker text-stone-600 dark:text-stone-400">Details</dt>
            <dd class="text-sm text-stone-700 dark:text-stone-300">
              {{ detail.strokeCount }}
              {{ detail.strokeCount === 1 ? "stroke" : "strokes" }} ·
              {{ detail.count }} {{ wordNoun(detail.count) }}
              <template v-if="detail.grade">
                · {{ kanjiGradeLabel(detail.grade) }}
              </template>
            </dd>
          </div>
        </template>
        <p
          v-else-if="detailError"
          class="text-sm text-stone-600 dark:text-stone-400"
        >
          Could not load this kanji's details.
          <button
            type="button"
            class="underline hover:text-primary-600 dark:hover:text-primary-400"
            @click="refreshDetail()"
          >
            Try again
          </button>
        </p>
        <USkeleton v-else class="h-14 w-64 max-w-full" />
      </template>

      <template v-if="detail && !detailLoading" #more>
        <div
          class="w-full border-t border-dashed border-(--charm-stitch) pt-3 space-y-2 text-sm"
        >
          <div
            v-if="detail.words.length"
            class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1"
          >
            <span class="kicker text-stone-600 dark:text-stone-400">Words</span>
            <NuxtLink
              v-for="w in detail.words.slice(0, 4)"
              :key="w.date"
              :to="`/words/${w.date}`"
              lang="ja"
              class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
              >{{ w.term }}</NuxtLink
            >
          </div>
          <p>
            <NuxtLink
              :to="kanjiPath(detail.char)"
              data-testid="kanji-open-page"
              class="tap-row underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
              >Open the kanji page for
              <span lang="ja">{{ detail.char }}</span></NuxtLink
            >
          </p>
        </div>
      </template>
    </FlashDeck>

    <FlashHelp :keys="!!summary" />

    <p class="mt-4 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
      Readings, meanings, grades and stroke counts are KANJIDIC2's own
      (<RichText :text="SOURCES.edrdg.credit" />).
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "#app";
import FlashDeck from "./FlashDeck.vue";
import FlashHelp from "./FlashHelp.vue";
import ModePicker from "./ModePicker.vue";
import PageSkeleton from "./PageSkeleton.vue";
import RichText from "./RichText.vue";
import TrendingFallback from "./TrendingFallback.vue";
import { useFlashDeck } from "../composables/useFlashDeck";
import { useKanji, useKanjiIndex } from "../composables/useKanji";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { KANJI_MODES, type KanjiMode } from "../utils/learn";
import { kanjiPath } from "../utils/seo";
import { wordNoun } from "~~/shared/count";
import { KANJI_CARDS_PATH } from "~~/shared/nav";
import { SOURCES } from "~~/shared/sources";
import {
  KANJI_TERMS,
  KANJI_UNGRADED_GROUP,
  kanjiGradeGroup,
  kanjiGradeLabel,
} from "~~/shared/word-labels";

/** The Learn page's kanji cards: character or meaning face up, nothing saved. */
const route = useRoute();
const {
  index,
  loading: indexLoading,
  error: indexError,
  refresh: refreshIndex,
} = useKanjiIndex();

const GRADE_FILTERS = [
  { id: "all", label: "All", match: () => true },
  {
    id: "primary",
    label: "Grades 1–6",
    match: (g?: number) => !!g && g >= 1 && g <= 6,
  },
  { id: "8", label: "Secondary", match: (g?: number) => g === 8 },
  { id: "9", label: "Names", match: (g?: number) => g === 9 || g === 10 },
  {
    id: "other",
    label: "Ungraded",
    match: (g?: number) => kanjiGradeGroup(g) === KANJI_UNGRADED_GROUP,
  },
] as const;

const gradeId = computed(() => {
  const raw = route?.query?.grade;
  const text = Array.isArray(raw) ? raw[0] : raw;
  return GRADE_FILTERS.find((g) => g.id === text)?.id ?? "all";
});

const gradeChoices = computed(() =>
  GRADE_FILTERS.map((g) => ({
    id: g.id,
    label: g.label,
    to: g.id === "all" ? KANJI_CARDS_PATH : `${KANJI_CARDS_PATH}&grade=${g.id}`,
    current: gradeId.value === g.id,
  })),
);

const filtered = computed(() => {
  const list = index.value?.kanji ?? [];
  const active = GRADE_FILTERS.find((g) => g.id === gradeId.value);
  return active ? list.filter((k) => active.match(k.grade)) : list;
});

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
  size: () => filtered.value.length,
});

const summary = computed(() => filtered.value[cardIndex.value]);
const {
  kanji: detail,
  loading: detailLoading,
  error: detailError,
  refresh: refreshDetail,
} = useKanji(() => summary.value?.char ?? "");

const promptLabel = computed(() =>
  mode.value === "kanji" ? "What does this kanji mean?" : "Which kanji is it?",
);
const promptText = computed(() =>
  mode.value === "kanji"
    ? (summary.value?.char ?? "")
    : (detail.value?.meanings.join(", ") ?? ""),
);
</script>
