<template>
  <UApp>
    <ErrorPage :status="status" reload />
  </UApp>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { NuxtError } from "#app";
import ErrorPage from "./components/ErrorPage.vue";
import { useAppStart } from "./composables/useAppStart";

// Nuxt mounts this in place of app.vue when a page cannot be rendered. Only
// the status is read: the error's message, data and stack are never shown.
const props = defineProps<{ error: Partial<NuxtError> }>();
const status = computed(() => Number(props.error?.statusCode) || 500);

useAppStart();
</script>
