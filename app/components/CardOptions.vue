<template>
  <div class="flex flex-col gap-1.5 sm:gap-2">
    <div class="flex gap-1.5">
      <button
        type="button"
        data-testid="learn-options"
        :aria-expanded="open"
        aria-controls="card-options"
        class="flex min-w-0 flex-1 items-center justify-center gap-2 cursor-pointer sm:upright:hidden!"
        :class="[CHIP, CHIP_OFF]"
        @click="open = !open"
      >
        <UIcon
          :name="open ? 'i-heroicons-minus' : 'i-heroicons-plus'"
          class="h-4 w-4 shrink-0"
        />
        <span class="min-w-0"
          >Card options:
          <span data-testid="learn-options-chosen">{{ chosen }}</span></span
        >
      </button>
      <slot name="beside" />
    </div>
    <div
      id="card-options"
      class="space-y-1.5 sm:space-y-2"
      :class="open ? 'block' : 'hidden sm:upright:block'"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useCardStyle } from "../composables/useCardStyle";
import { CHIP, CHIP_OFF } from "../utils/chip";
import { CARD_STYLES } from "../utils/learn";

/** The rows that set how a deck's cards look and ask. On a phone, held
 *  either way, they fold behind one button that names what is chosen, so the card starts higher. */
const props = defineProps<{
  modes: readonly { id: string; label: string }[];
  mode: string;
  /** What else is chosen, where the cards have no style to name. */
  also?: string;
}>();

const open = ref(false);
const style = useCardStyle();
const chosen = computed(() =>
  [
    props.modes.find((m) => m.id === props.mode)?.label,
    props.also ?? CARD_STYLES.find((s) => s.id === style.value)?.label,
  ].join(", "),
);
</script>
