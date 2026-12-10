<template>
  <div
    role="group"
    aria-label="Which side faces up"
    data-testid="learn-modes"
    class="space-y-1.5"
  >
    <span class="kicker block text-stone-600 dark:text-stone-400">Face up</span>
    <div
      class="grid gap-2"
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
          'flex items-center justify-center text-center leading-tight',
          mode === m.id ? CHIP_ON : CHIP_OFF,
        ]"
        @click="$emit('pick', m.id)"
      >
        {{ m.label }}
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
