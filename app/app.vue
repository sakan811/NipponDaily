<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <SeasonalEffects />
    <NuxtPage />
  </UApp>
</template>

<script setup lang="ts">
import { useAppStart } from "./composables/useAppStart";

useAppStart();
</script>
