<template>
  <div class="charm charm--featured px-5 py-10 text-center">
    <CharmCord />
    <component
      :is="sample ? 'p' : 'h1'"
      class="text-6xl font-serif font-bold text-primary-600 dark:text-primary-400 mb-4"
    >
      {{ status }}
    </component>
    <component :is="sample ? 'p' : 'h2'" class="text-2xl font-bold mb-3">
      {{ copy.title }}
    </component>
    <p class="text-stone-600 dark:text-stone-400 mb-6! max-w-md mx-auto!">
      {{ copy.text }}
    </p>
    <UButton
      to="/"
      :external="reload"
      label="Return to Home"
      color="primary"
      icon="i-heroicons-home"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import CharmCord from "./CharmCord.vue";
import { errorCopy } from "../utils/error-copy";

/** The whole-page error card. It is given a status and nothing else, so the
 *  words of an error can never reach the reader. */
const props = defineProps<{
  status: number;
  /** The link home loads the page afresh: the app itself failed. */
  reload?: boolean;
  /** Shown inside a page that has its own headings. */
  sample?: boolean;
}>();

const copy = computed(() => errorCopy(props.status));
</script>
