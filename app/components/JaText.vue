<template>
  <span
    ><template v-for="(run, i) in japaneseRuns(text)" :key="i"
      ><span v-if="run.ja" lang="ja">{{ run.text }}</span
      ><template v-else>{{ run.text }}</template></template
    ></span
  >
</template>

<script setup lang="ts">
import { japaneseRuns } from "../utils/japanese";

/**
 * Prints text that mixes English and Japanese, each Japanese run in lang="ja".
 * One wrapping span keeps the runs together, so a flex parent (a `tap-row`
 * link on a touch screen) does not drop the spaces between them.
 */
defineProps<{ text: string }>();
</script>
