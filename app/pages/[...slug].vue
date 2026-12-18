<template>
  <AppShell>
    <ErrorBody :status="404" :copy="NOT_FOUND_COPY">
      <UButton
        :to="HOME_PATH"
        label="Today's word"
        color="primary"
        icon="i-heroicons-home"
      />
      <UButton
        :to="SECTION_PATHS.explore"
        label="Explore the words"
        color="gray"
        variant="outline"
        icon="i-heroicons-magnifying-glass"
      />
    </ErrorBody>
  </AppShell>
</template>

<script setup lang="ts">
import AppShell from "../components/AppShell.vue";
import ErrorBody from "../components/ErrorBody.vue";
import { HOME_PATH, SECTION_PATHS } from "~~/shared/nav";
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
