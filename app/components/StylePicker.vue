<template>
  <ModePicker
    name="style"
    label="Answer"
    group="How a card asks"
    :modes="CARD_STYLES"
    :mode="style"
    @pick="style = $event"
  />
</template>

<script setup lang="ts">
import ModePicker from "./ModePicker.vue";
import { useCardStyle } from "../composables/useCardStyle";
import { CARD_STYLES } from "../utils/learn";

/** The choice of how the cards ask, the same for every deck. */
const style = useCardStyle();
</script>
