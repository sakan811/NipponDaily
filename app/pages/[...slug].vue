<template>
  <ErrorPage :status="404" />
</template>

<script setup lang="ts">
import ErrorPage from "../components/ErrorPage.vue";
import { setResponseStatus, useRequestEvent } from "#app";

definePageMeta({
  layout: false,
});

// A real 404 for crawlers, not a 200 that happens to say "not found".
if (import.meta.server) {
  const event = useRequestEvent();
  if (event) setResponseStatus(event, 404);
}
</script>
