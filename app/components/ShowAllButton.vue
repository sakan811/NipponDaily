<template>
  <button
    type="button"
    data-testid="show-all"
    class="mt-2 min-h-11 cursor-pointer text-sm"
    :class="[CHIP, CHIP_OFF]"
    :aria-expanded="open"
    @click="emit('toggle')"
  >
    {{ open ? "Show fewer" : `Show all ${total} ${noun}` }}
  </button>
</template>

<script setup lang="ts">
import { CHIP, CHIP_OFF } from "../utils/chip";

/** Opens a long list in place, or folds it back. The state is the page's
 *  own and is not kept, so nothing about a reader is stored. */
defineProps<{ open: boolean; total: number; noun: string }>();
const emit = defineEmits<{ (e: "toggle"): void }>();
</script>
