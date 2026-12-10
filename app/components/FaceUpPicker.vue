<template>
  <div
    role="group"
    aria-label="Which side faces up"
    data-testid="learn-modes"
    class="sm:flex sm:items-center sm:gap-3"
  >
    <span
      class="kicker sm:w-20 sm:shrink-0 max-sm:sr-only text-stone-600 dark:text-stone-400"
      >Face up</span
    >
    <div
      class="grid gap-1.5 sm:gap-2 sm:flex-1"
      :class="modes.length > 2 ? 'grid-cols-3' : 'grid-cols-2'"
    >
      <button
        v-for="m in modes"
        :key="m.id"
        type="button"
        :data-testid="`learn-mode-${m.id}`"
        :aria-pressed="mode === m.id"
        :class="[
          CHIP,
          'flex flex-wrap items-center justify-center gap-x-1 px-1! max-[359px]:text-xs text-center leading-tight',
          mode === m.id ? CHIP_ON : CHIP_OFF,
        ]"
        @click="$emit('pick', m.id)"
      >
        <!-- Each side of the arrow stays whole: on one line where it fits, two
             lines broken before the arrow where it does not. -->
        <span class="whitespace-nowrap">{{ m.label.split(" → ")[0] }}</span
        >{{ " "
        }}<span class="whitespace-nowrap">→ {{ m.label.split(" → ")[1] }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts" generic="M extends string">
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";

/** The chips that choose which side of a deck's flashcards faces up. */
defineProps<{
  modes: readonly { id: M; label: string }[];
  mode: M;
}>();

defineEmits<{ (e: "pick", mode: M): void }>();
</script>
