<template>
  <span
    aria-hidden="true"
    class="relative block charm-bar w-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden"
    :class="heightClass"
  >
    <span
      class="absolute inset-y-0 left-0 bg-primary-500/35"
      :style="widths.begun"
    />
    <span
      class="absolute inset-y-0 left-0 bg-primary-500"
      :style="widths.known"
    />
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { share } from "../utils/progress";

/** Dual-layer progress bar showing seen items under well-known ones. */
const props = withDefaults(
  defineProps<{
    begun: number;
    known: number;
    open: number;
    heightClass?: string;
  }>(),
  { heightClass: "h-2" },
);

/** A share too small to draw still shows: a bar's cut corners would swallow it,
 *  and an empty bar says none. Seen stays longer than well known. */
const widthOf = (n: number, least: string) => ({
  width: share(n, props.open),
  minWidth: n ? least : "0",
});
const widths = computed(() => ({
  begun: widthOf(props.begun, props.begun > props.known ? "0.75rem" : "0.5rem"),
  known: widthOf(props.known, "0.5rem"),
}));
</script>
