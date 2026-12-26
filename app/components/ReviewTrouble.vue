<template>
  <div
    data-testid="review-trouble"
    role="status"
    class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-700 dark:text-stone-300"
  >
    <p>{{ TROUBLE_TEXT[trouble] }}</p>
    <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
      <UButton data-testid="review-retry" size="md" @click="$emit('retry')">
        Try again
      </UButton>
      <SignInAgain v-if="trouble === 'unreachable'" />
    </div>
  </div>
</template>

<script setup lang="ts">
import SignInAgain from "./SignInAgain.vue";
import { TROUBLE_TEXT } from "../utils/review-trouble";

/** Why your reviews or progress could not be shown, and a way to try again. */
defineProps<{ trouble: keyof typeof TROUBLE_TEXT }>();
defineEmits<{ retry: [] }>();
</script>
