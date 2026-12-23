<template>
  <div
    data-testid="review-trouble"
    role="status"
    class="charm mt-10 space-y-3 p-5 font-body-serif text-stone-700 dark:text-stone-300"
  >
    <p>{{ TROUBLE_TEXT[trouble] }}</p>
    <UButton
      data-testid="review-retry"
      size="md"
      @click="trouble === 'unreachable' ? signIn() : $emit('retry')"
    >
      Try again
    </UButton>
  </div>
</template>

<script setup lang="ts">
import { TROUBLE_TEXT } from "../utils/review-trouble";
import { REVIEW_PATH } from "~~/shared/nav";

/** Why something of the owner's could not be shown, and a way to try again. */
defineProps<{ trouble: keyof typeof TROUBLE_TEXT }>();
defineEmits<{ retry: [] }>();

/** A full load of the address the sign-in stands in front of, which leads to
 *  the reviews, so a sign-in that ran out is asked for again. */
const signIn = () => window.location.assign(REVIEW_PATH);
</script>
