<template>
  <div
    class="omamori"
    :style="index !== undefined ? { '--charm-i': index } : undefined"
    @mouseenter="swing"
  >
    <div
      class="omamori__swing"
      :class="{ 'is-swinging': swinging }"
      @animationend.self="settle"
    >
      <div class="omamori__face charm">
        <CharmCord />
        <span v-if="mark" class="omamori__mark" lang="ja" aria-hidden="true">{{
          mark
        }}</span>
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useCharmSwing } from "../composables/useCharmSwing";
import CharmCord from "./CharmCord.vue";

// An omamori (御守) — specifically the 学業成就 (gakugyō-jōju) academic-success
// charm students carry into exams. Its face is the app's one charm surface
// (.charm in tailwind.css), so it shares the brocade, weave and cord of every
// card and re-dresses itself with the season.
const props = withDefaults(
  defineProps<{
    /** Faint embroidered kanji in the charm's corner, e.g. 学 or 守. */
    mark?: string;
    /** Stagger slot for the hang-in entrance animation. */
    index?: number;
    /** Never swing: for a charm that holds controls the reader is using. */
    still?: boolean;
  }>(),
  { mark: undefined, index: undefined, still: false },
);

// Hovering plays one damped swing (see useCharmSwing for when it does not).
const { swinging, swing, settle } = useCharmSwing(() => props.still);

defineOptions({ name: "OmamoriCharm" });
</script>
