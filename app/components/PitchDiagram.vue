<template>
  <span
    role="img"
    :aria-label="spoken"
    lang="ja"
    class="flex min-w-0 flex-wrap"
    :data-testid="testid"
  >
    <span
      v-for="(mora, i) in morae"
      :key="i"
      class="border-t-2 px-0.5"
      :class="contour[i] ? 'border-primary-500' : 'border-transparent'"
      >{{ mora
      }}<span
        v-if="i + 1 === accent"
        class="text-primary-600 dark:text-primary-400"
        >↓</span
      ></span
    >
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { pitchContour, pitchMoraeOf, spokenPitch } from "../utils/pitch";

/** A reading with a line over the high kana and ↓ where the pitch falls. */
const props = defineProps<{
  kana: string;
  accent: number;
  testid?: string;
}>();

const morae = computed(() => pitchMoraeOf(props.kana));
const contour = computed(() => pitchContour(morae.value.length, props.accent));
const spoken = computed(() =>
  spokenPitch(morae.value, contour.value, props.accent),
);
</script>
