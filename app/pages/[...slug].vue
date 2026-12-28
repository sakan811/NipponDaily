<template>
  <AppShell>
    <ErrorBody :status="404" :copy="NOT_FOUND_COPY">
      <NotFoundActions />
    </ErrorBody>
  </AppShell>
</template>

<script setup lang="ts">
import AppShell from "../components/AppShell.vue";
import ErrorBody from "../components/ErrorBody.vue";
import NotFoundActions from "../components/NotFoundActions.vue";
import { NOT_FOUND_COPY } from "~~/shared/error-copy";
import { setResponseStatus, useRequestEvent, useSeoMeta } from "#app";

definePageMeta({
  layout: false,
});

// A real 404 for crawlers, not a 200 that happens to say "not found".
if (import.meta.server) {
  const event = useRequestEvent();
  if (event) setResponseStatus(event, 404);
}
useSeoMeta({ title: NOT_FOUND_COPY.title, robots: "noindex, nofollow" });
</script>
