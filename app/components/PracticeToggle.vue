<template>
  <button
    type="button"
    :data-testid="testid"
    :aria-pressed="pressed"
    class="inline-flex items-center gap-1.5 text-sm font-sans transition-colors"
    :class="[CHIP, pressed ? CHIP_ON : CHIP_OFF]"
    @click="$emit('toggle')"
  >
    <UIcon
      :name="pressed ? 'i-heroicons-eye-slash' : 'i-heroicons-eye'"
      class="h-4 w-4 shrink-0"
      aria-hidden="true"
    />
    {{ label }}
  </button>
</template>

<script setup lang="ts">
import { CHIP, CHIP_OFF, CHIP_ON } from "../utils/chip";
/**
 * A practice switch that stays mounted when it flips, so keyboard focus stays
 * on it; `aria-pressed` says whether the thing it names is hidden. Holds no
 * state: the page owns it, and keeps nothing between words.
 */
defineProps<{
  /** What pressing it hides, e.g. "Cover the meaning". */
  label: string;
  pressed: boolean;
  testid: string;
}>();

defineEmits<{ (e: "toggle"): void }>();
</script>
