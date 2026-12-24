<template>
  <nav
    :data-testid="testid"
    :aria-label="label"
    :class="!heading && 'sm:flex sm:items-center sm:gap-3'"
  >
    <span
      class="kicker text-stone-600 dark:text-stone-400"
      :class="
        heading
          ? 'mb-1'
          : ['sm:w-20 sm:shrink-0', named ? 'max-sm:mb-1' : 'max-sm:sr-only']
      "
      >{{ heading ?? kicker }}</span
    >
    <!-- Under a heading, which is wider than the label column, the chips start
         where that column ends, in line with the rows around them. -->
    <div
      class="gap-1.5 sm:gap-2 sm:flex-1"
      :class="[
        wrap
          ? 'flex flex-wrap'
          : 'grid grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))]',
        heading && 'sm:pl-23',
      ]"
    >
      <NuxtLink
        v-for="choice in choices"
        :key="choice.id"
        :to="choice.to"
        :data-testid="`${testid}-${choice.id}`"
        :aria-current="choice.current ? 'page' : undefined"
        :class="[
          CHIP,
          'min-w-11 justify-center text-center',
          choice.current ? CHIP_ON : CHIP_OFF,
        ]"
        ><span v-if="choice.before" class="sr-only">{{
          `${choice.before} `
        }}</span
        >{{ choice.label
        }}<template v-if="choice.left !== undefined"
          ><span aria-hidden="true" class="ml-1.5 tabular-nums opacity-80">{{
            choice.left
          }}</span
          ><span class="sr-only">, {{ choice.left }} left today</span></template
        ></NuxtLink
      >
    </div>
  </nav>
</template>

<script setup lang="ts">
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
import type { LinkChoice } from "../utils/deck-picks";

/** A row of chips that are links: a page's choice kept in its address. */
defineProps<{
  testid: string;
  /** What the row chooses, for a screen reader. */
  label: string;
  /** The label before the chips; hidden on a phone, unlike `heading`, which
   *  takes its place on a line of its own. */
  kicker?: string;
  heading?: string;
  /** Shows the kicker on a phone too, where the row would be taken for another. */
  named?: boolean;
  choices: readonly LinkChoice[];
  /** Chips at their own width, not equal ones that share the row. */
  wrap?: boolean;
}>();
</script>
