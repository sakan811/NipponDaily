<template>
  <nav
    data-testid="learn-levels"
    :aria-label="label"
    class="sm:flex sm:items-center sm:gap-3"
  >
    <span
      class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
      >Level</span
    >
    <!-- Six equal cells on a phone keep every chip at touch size inside
         the narrowest screen; wider screens let them sit at their own width. -->
    <div class="grid grid-cols-6 gap-1 sm:flex sm:flex-1 sm:gap-2">
      <NuxtLink
        v-for="choice in choices"
        :key="choice.label"
        :to="choice.to"
        :data-testid="`learn-level-${choice.label}`"
        :aria-current="choice.current ? 'page' : undefined"
        :class="[
          CHIP,
          'min-w-0 sm:flex-1 justify-center text-center sm:max-w-16 px-1',
          choice.current ? CHIP_ON : CHIP_OFF,
        ]"
        >{{ choice.label }}</NuxtLink
      >
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import type { JlptLevel } from "~~/types/index";

/** The JLPT levels as links, for a page whose level is in its address. */
const props = defineProps<{
  label: string;
  /** The levels in the address; none is every level. */
  picked?: readonly string[];
  /** The page's address for a level, or for every level. */
  linkTo: (level?: JlptLevel) => string;
}>();

const choices = computed(() => [
  { label: "All", to: props.linkTo(), current: !props.picked?.length },
  ...JLPT_LEVELS.map((level) => ({
    label: level,
    to: props.linkTo(level),
    current: !!props.picked?.includes(level),
  })),
]);
</script>
