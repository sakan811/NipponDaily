<template>
  <div class="w-full max-w-lg space-y-2">
    <div
      v-if="choices"
      role="group"
      aria-label="Choose the answer"
      data-testid="quiz-choices"
      class="grid grid-cols-[repeat(auto-fit,minmax(min(7.5rem,100%),1fr))] sm:grid-cols-2 gap-2"
    >
      <!-- Kept focusable once answered, so the keyboard keeps its place. -->
      <button
        v-for="(choice, i) in offered"
        ref="choiceButtons"
        :key="choice.text"
        type="button"
        :data-testid="choice.right ? 'quiz-right' : 'quiz-wrong'"
        :aria-disabled="revealed"
        :aria-keyshortcuts="String(i + 1)"
        :class="[
          CHOICE,
          large
            ? 'font-serif text-4xl'
            : lang === 'ja'
              ? 'font-serif text-xl'
              : 'font-body-serif text-sm sm:text-base',
          look(choice),
        ]"
        @click="pick(choice)"
      >
        <UIcon
          v-if="revealed && (choice.right || choice === picked)"
          :name="choice.right ? 'i-heroicons-check' : 'i-heroicons-x-mark'"
          class="h-4 w-4"
        />
        <span :lang="lang">{{ choice.text }}</span>
      </button>
    </div>
    <form
      v-else-if="tiles"
      data-testid="quiz-tiles"
      class="space-y-2"
      @submit.prevent="check"
    >
      <p
        ref="builtBox"
        tabindex="-1"
        role="status"
        data-testid="quiz-built"
        class="flex min-h-11 items-center justify-center border-b-2 border-primary-500 px-3 text-2xl font-serif text-stone-900 dark:text-white break-all"
      >
        <span class="sr-only">Your reading:</span>
        <span lang="ja">{{ typed }}</span>
      </p>
      <div
        v-if="!revealed"
        role="group"
        aria-label="Kana to pick from"
        class="flex flex-wrap justify-center gap-2"
      >
        <!-- A used tile stays in place, so the others do not move. -->
        <button
          v-for="(tile, i) in tiles"
          :key="i"
          type="button"
          data-testid="quiz-tile"
          :aria-disabled="used.includes(i)"
          :class="[
            CHOICE,
            'w-auto! min-w-12 font-serif text-xl',
            used.includes(i)
              ? 'border-dashed border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-400'
              : OPEN_LOOK,
          ]"
          @click="use(i)"
        >
          <span lang="ja">{{ tile }}</span>
        </button>
      </div>
      <div v-if="!revealed" class="flex justify-center gap-2">
        <UButton
          type="button"
          data-testid="quiz-tile-back"
          class="tap-target"
          color="neutral"
          variant="outline"
          size="sm"
          @click="used = used.slice(0, -1)"
        >
          Remove last
        </UButton>
        <UButton
          type="submit"
          data-testid="quiz-check"
          class="tap-target"
          color="primary"
          variant="solid"
          size="sm"
        >
          Check
        </UButton>
      </div>
    </form>
    <form
      v-else
      class="flex items-center justify-center gap-2"
      @submit.prevent="check"
    >
      <label class="sr-only" for="quiz-typed">{{ hint }}</label>
      <input
        id="quiz-typed"
        v-model="typed"
        data-testid="quiz-typed"
        data-deck-focus
        type="text"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        :maxlength="MAX_QUERY_LENGTH"
        :placeholder="hint"
        :readonly="revealed"
        class="tap-target min-w-0 flex-1 px-3 py-1 text-center text-base"
        :class="FIELD_CLASS"
      />
      <UButton
        v-if="!revealed"
        type="submit"
        data-testid="quiz-check"
        class="tap-target"
        color="primary"
        variant="solid"
        size="sm"
      >
        Check
      </UButton>
    </form>
    <p
      role="status"
      data-testid="quiz-verdict"
      class="text-sm empty:-mt-2"
      :class="
        right === false
          ? 'text-error-600 dark:text-error-400'
          : 'text-primary-700 dark:text-primary-300'
      "
    >
      {{ right === null ? "" : right ? "Right." : "Not this time." }}
    </p>
    <!-- What the wrong pick is, so the two are not mixed up again. -->
    <p
      role="status"
      data-testid="quiz-picked"
      class="text-sm text-stone-700 dark:text-stone-300 break-words empty:-mt-2"
    >
      <JaText v-if="picked?.of" :text="`“${picked.text}” is ${picked.of}.`" />
      <JaText
        v-else-if="toldApart"
        :text="`You picked “${toldApart}” before.`"
      />
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import JaText from "./JaText.vue";
import { CHIP_ON, CHOICE, FIELD_CLASS } from "../utils/chip";
import { numberPressed } from "../utils/keys";
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import { mixUpFor, withMixUp, type Choice, type MixUp } from "../utils/quiz";

/**
 * A card's question, between its front and its turn button: choices to pick
 * from, tiles to put an answer together from, or, without either, a box to type in. An answer turns the card and says
 * whether it was right; turning the card first, to see the answer, is a wrong
 * one. Turning the card back asks again. Mount it by card.
 */
const props = defineProps<{
  choices?: Choice[];
  /** The language of the choices, when it is not the page's. */
  lang?: string;
  /** The choices are told apart by their small strokes, so they are drawn big. */
  large?: boolean;
  /** The pieces an answer is put together from. */
  tiles?: string[];
  /** What to type, and whether what was typed or put together is it. */
  hint?: string;
  isRight?: (typed: string) => boolean;
  /** What this card was mixed up with before, the newest first. */
  mixUps?: readonly MixUp[];
}>();
const emit = defineEmits<{ answered: [right: boolean, mixUp?: MixUp] }>();
const revealed = defineModel<boolean>("revealed", { required: true });

/** As it was when the card was asked: a new mix-up is for the next time. */
const before = props.mixUps;
const mixUp = computed(() => props.choices && mixUpFor(props.choices, before));
const offered = computed(
  () => props.choices && withMixUp(props.choices, mixUp.value),
);

/** Shallow, so it stays the same object as the one in the list. */
const picked = shallowRef<Choice | null>(null);
const typed = ref("");
const right = ref<boolean | null>(null);
/** The tiles picked, in order, by their place. */
const used = ref<number[]>([]);
const builtBox = ref<HTMLElement | null>(null);
watch(used, (now) => {
  typed.value = now.map((i) => props.tiles?.[i] ?? "").join("");
});
const use = (i: number) => {
  if (!used.value.includes(i)) used.value = [...used.value, i];
};
/** Whether this card was answered, also before it was turned back. */
let answered = false;
watch(revealed, (shown) => {
  if (shown) {
    if (!answered) answer(false);
    return;
  }
  picked.value = null;
  typed.value = "";
  used.value = [];
  right.value = null;
});

/** The choice taken for the right one before, once it was not again. */
const toldApart = computed(() =>
  picked.value?.right ? mixUp.value?.wrong.text : undefined,
);

const answer = (was: boolean, mixed?: MixUp) => {
  answered = true;
  right.value = was;
  revealed.value = true;
  emit("answered", was, mixed);
};
const pick = (choice: Choice) => {
  if (revealed.value) return;
  picked.value = choice;
  const asked = offered.value?.find((c) => c.right)?.text;
  answer(
    choice.right,
    choice.right || !asked ? undefined : { right: asked, wrong: choice },
  );
};
const check = () => {
  if (revealed.value || !typed.value.trim()) return;
  answer(props.isRight?.(typed.value) ?? false);
  // The button pressed is gone: from here Enter moves on.
  builtBox.value?.focus({ preventScroll: true });
};

const OPEN_LOOK =
  "cursor-pointer border-stone-500 bg-white dark:bg-stone-900/50 text-stone-900 dark:text-white hover:border-primary-500";
const look = (choice: Choice): string => {
  if (!revealed.value) return OPEN_LOOK;
  if (choice.right) return CHIP_ON;
  return choice === picked.value
    ? "border-error-500 text-error-600 dark:text-error-400"
    : // Of no more use, and a phone needs the room for the answer.
      "max-sm:hidden border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-400";
};

const choiceButtons = ref<HTMLButtonElement[]>([]);
/** The number keys pick a choice, except while typing in a box. */
const onKey = (event: KeyboardEvent) => {
  if (revealed.value) return;
  const at = numberPressed(event);
  const choice = offered.value?.[at];
  if (!choice) return;
  event.preventDefault();
  // As a click does: from there Enter moves on, and does not press the turn
  // button the last card left focus on.
  choiceButtons.value[at]?.focus({ preventScroll: true });
  pick(choice);
};
onMounted(() => document.addEventListener("keydown", onKey));
onUnmounted(() => document.removeEventListener("keydown", onKey));
</script>
