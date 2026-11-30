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
    class="flex-1 px-4 py-2.5 font-body-serif text-base"
    :class="FIELD_CLASS"
    @input="
      emit('update:modelValue', ($event.target as HTMLInputElement).value)
    "
  />
</template>

<script setup lang="ts">
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import { FIELD_CLASS } from "../utils/chip";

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
