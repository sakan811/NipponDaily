<template>
  <details
    class="kana-strokes"
    :data-testid="`kana-strokes-${kana}`"
    @toggle="onToggle"
  >
    <summary
      class="cursor-pointer touch:py-3.5 text-xs text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400"
    >
      Stroke order of <span lang="ja" class="font-serif">{{ kana }}</span>
    </summary>
    <KanjiStrokes v-if="strokes" :strokes="strokes" compact class="mt-2" />
    <p v-else-if="failed" class="hint mt-2">
      The strokes could not be loaded. Close this and open it again to retry.
    </p>
  </details>
</template>

<script setup lang="ts">
import { ref } from "vue";
import KanjiStrokes from "./KanjiStrokes.vue";

const props = defineProps<{ kana: string }>();

const strokes = ref<string[] | null>(null);
const failed = ref(false);

/** The strokes load the first time any kana's list is opened: the page does
 *  not carry them until a reader asks. */
async function onToggle(event: Event) {
  if (!(event.target as HTMLDetailsElement).open || strokes.value) return;
  failed.value = false;
  try {
    const { default: reference } =
      await import("~~/data/reference/kana-strokes.json");
    strokes.value =
      (reference.strokes as Record<string, string[]>)[props.kana] ?? null;
    failed.value = !strokes.value;
  } catch {
    failed.value = true;
  }
}
</script>
