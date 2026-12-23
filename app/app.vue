<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <SeasonalEffects />
    <NuxtPage />
  </UApp>
</template>

<script setup lang="ts">
import { useAppStart } from "./composables/useAppStart";
import { useReviewsOn } from "./composables/useReviews";

useAppStart();
// Asked on every page, so the answer is in hand when a link leads to Learn.
useReviewsOn();
</script>
