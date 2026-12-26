<template>
  <div>
    <button
      type="button"
      :data-testid="testid"
      :aria-expanded="open"
      :aria-controls="id"
      class="flex min-h-11 w-full items-center justify-center gap-2 cursor-pointer sm:hidden!"
      :class="[CHIP, CHIP_OFF]"
      @click="open = !open"
    >
      <UIcon
        :name="open ? 'i-heroicons-minus' : 'i-heroicons-plus'"
        class="h-4 w-4 shrink-0"
      />
      <span class="min-w-0"><slot name="label" /></span>
    </button>
    <div :id="id" :class="open ? 'max-sm:mt-4' : 'max-sm:hidden'">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { CHIP, CHIP_OFF } from "../utils/chip";

/** Detail that a phone folds behind one button, so a page stays short enough to
 *  thumb through. A wider screen shows it as it is. */
defineProps<{ id: string; testid?: string }>();
const open = defineModel<boolean>("open", { default: false });
</script>
