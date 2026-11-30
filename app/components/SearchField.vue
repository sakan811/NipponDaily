<template>
  <label class="sr-only" :for="id">{{ label }}</label>
  <input
    :id="id"
    :name="name"
    :value="modelValue"
    :data-testid="testid"
    type="search"
    :maxlength="MAX_QUERY_LENGTH"
    autocomplete="off"
    :placeholder="placeholder"
    class="flex-1 border border-stone-500 bg-white dark:bg-stone-900/50 px-4 py-2.5 font-body-serif text-base focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30"
    @input="
      emit('update:modelValue', ($event.target as HTMLInputElement).value)
    "
  />
</template>

<script setup lang="ts">
import { MAX_QUERY_LENGTH } from "~~/shared/limits";

/**
 * The search box shared by the front page and the Explore filters: a labelled
 * search input capped at the query limit. It owns no search; the parent holds
 * the text and decides what a search does.
 */
defineProps<{
  modelValue: string;
  id: string;
  label: string;
  placeholder: string;
  testid?: string;
  /** The form field name, so a plain GET form carries the text. */
  name?: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();
</script>
