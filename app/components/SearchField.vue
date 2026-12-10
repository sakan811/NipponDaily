<template>
  <label class="sr-only" :for="id">{{ label }}</label>
  <input
    :id="id"
    ref="input"
    :name="name"
    :value="modelValue"
    :data-testid="testid"
    type="search"
    :maxlength="MAX_QUERY_LENGTH"
    autocomplete="off"
    :placeholder="placeholder"
    class="flex-1 px-4 py-2.5 font-body-serif text-base placeholder:text-stone-600 dark:placeholder:text-stone-400"
    :class="FIELD_CLASS"
    @input="onInput"
    @compositionstart="composing = true"
    @compositionend="onCompositionEnd"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import { FIELD_CLASS } from "../utils/chip";

/**
 * The search box shared by the front page and the Explore filters: a labelled
 * search input capped at the query limit. It owns no search; the parent holds
 * the text and decides what a search does. While an input method is composing
 * (kana or kanji not yet confirmed) it says nothing; the text is passed on
 * when the composition ends.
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

const input = ref<HTMLInputElement | null>(null);
const composing = ref(false);

const onInput = (event: Event): void => {
  if (composing.value || (event as InputEvent).isComposing) return;
  emit("update:modelValue", (event.target as HTMLInputElement).value);
};
const onCompositionEnd = (event: Event): void => {
  composing.value = false;
  emit("update:modelValue", (event.target as HTMLInputElement).value);
};

defineExpose({ focus: () => input.value?.focus() });
</script>
