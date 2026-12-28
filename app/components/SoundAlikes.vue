<template>
  <section class="space-y-4" aria-labelledby="sound-alikes-heading">
    <h2 id="sound-alikes-heading" class="section-title">
      Also read <span lang="ja">{{ entry.kana }}</span>
    </h2>
    <p class="text-sm text-stone-600 dark:text-stone-400 max-w-3xl">
      This word comes first, then the other words so far with the same reading
      but another spelling, oldest first. Each has the pitch accent its page
      shows, if any. Where the accents differ, you can hear which word is meant.
      Only the readings are compared, so the words may not be related.
    </p>
    <ul
      data-testid="sound-alikes"
      class="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      <li
        v-for="w in rows"
        :key="w.date"
        :data-testid="w.self ? 'sound-alike-self' : 'sound-alike'"
        class="charm charm--tile px-4 py-3 space-y-1"
        :class="{ 'charm--here': w.self }"
      >
        <p class="flex flex-wrap items-baseline gap-x-3">
          <span v-if="w.self" lang="ja" class="section-title">{{
            w.term
          }}</span>
          <NuxtLink
            v-else
            :to="`/words/${w.date}`"
            lang="ja"
            class="tap-row tap-target justify-center text-2xl font-serif font-bold text-stone-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400"
            >{{ w.term }}</NuxtLink
          >
          <span v-if="w.self" class="kicker text-stone-600 dark:text-stone-400"
            >This word</span
          >
        </p>
        <p class="text-sm text-stone-600 dark:text-stone-400">
          <JaText :text="w.meaning" />
        </p>
        <p class="text-sm text-stone-800 dark:text-stone-200">
          <template v-if="w.accents.length">
            <span
              v-for="(a, i) in w.accents"
              :key="a.text"
              data-testid="sound-alike-accent"
              >{{ i ? "; " : ""
              }}<span lang="ja" class="font-serif">{{ a.text }}</span>
              {{ a.label }}</span
            >
          </template>
          <span v-else class="text-stone-600 dark:text-stone-400"
            >No pitch accent shown</span
          >
        </p>
        <p
          v-for="(a, i) in w.accents"
          :key="`hint-${i}`"
          data-testid="sound-alike-hint"
          class="hint"
        >
          {{ a.hint }}
        </p>
      </li>
    </ul>
    <!-- An entry with an accent has the credit under its own. -->
    <PitchCredit
      v-if="!entry.pitch?.length && words.some((w) => w.pitch?.length)"
    />
  </section>
</template>

<script setup lang="ts">
import JaText from "./JaText.vue";
import PitchCredit from "./PitchCredit.vue";
import { computed } from "vue";
import { PITCH_TYPES, markFall, pitchTypesOf } from "../utils/pitch";
import type { SoundAlike, WordEntry } from "~~/types/index";

const props = defineProps<{
  entry: Pick<WordEntry, "date" | "term" | "kana" | "meaning" | "pitch">;
  words: SoundAlike[];
}>();

const accentsOf = (kana: string, pitch: readonly number[] = []) => {
  const types = pitchTypesOf(kana, pitch);
  return pitch.map((accent, i) => ({
    text: markFall(kana, accent),
    label: PITCH_TYPES[types[i]!].label,
    hint: PITCH_TYPES[types[i]!].hint,
  }));
};

/** The entry itself first, so its accent stands beside the others'. */
const rows = computed(() => [
  {
    ...props.entry,
    self: true,
    accents: accentsOf(props.entry.kana, props.entry.pitch),
  },
  ...props.words.map((w) => ({
    ...w,
    self: false,
    accents: accentsOf(w.kana, w.pitch),
  })),
]);
</script>
