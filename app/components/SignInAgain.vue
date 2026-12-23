<template>
  <a
    :href="REVIEW_PATH"
    data-testid="review-sign-in"
    class="tap-row text-sm underline underline-offset-2 text-stone-700 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400"
    >Sign in again</a
  >
</template>

<script setup lang="ts">
import { REVIEW_PATH } from "~~/shared/nav";

/** A plain link, not a `NuxtLink`: only a full load of the address the sign-in
 *  stands in front of asks for a sign-in that ran out. It leads to the reviews. */
</script>
