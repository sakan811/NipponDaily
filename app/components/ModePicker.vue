<template>
  <div
    role="group"
    :aria-label="group"
    :data-testid="`learn-${name}s`"
    class="sm:flex sm:items-center sm:gap-3"
  >
    <span
      class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
      >{{ label }}</span
    >
    <div
      class="grid gap-1.5 sm:gap-2 sm:flex-1"
      :class="[
        modes.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
        modes.length > 6
          ? 'sm:grid-cols-4'
          : modes.length > 4
            ? 'sm:grid-cols-3'
            : '',
      ]"
    >
      <button
        v-for="m in modes"
        :key="m.id"
        type="button"
        :data-testid="`learn-${name}-${m.id}`"
        :aria-pressed="mode === m.id"
        :class="[
          CHIP,
          'flex flex-wrap items-center justify-center gap-x-1 px-1! max-[359px]:text-xs text-center leading-tight',
          mode === m.id ? CHIP_ON : CHIP_OFF,
        ]"
        @click="$emit('pick', m.id)"
      >
        <!-- Each side of an arrow stays whole: on one line where it fits, two
             lines broken before the arrow where it does not. -->
        <span
          v-for="(part, i) in m.label.split(' → ')"
          :key="part"
          class="whitespace-nowrap"
          >{{ i ? `→ ${part}` : part }}</span
        >
      </button>
    </div>
  </div>
</template>

<script setup lang="ts" generic="M extends string">
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";

/** A row of chips that chooses one way to use a deck of flashcards: which side
 *  faces up (`mode`), how a card is answered (`style`), or what the reviews ask
 *  (`way`). */
defineProps<{
  name: "mode" | "style" | "way";
  label: string;
  group: string;
  modes: readonly { id: M; label: string }[];
  mode: M;
}>();

defineEmits<{ (e: "pick", mode: M): void }>();
</script>
