<template>
  <UApp>
    <AppShell>
      <ErrorBody :status="status" :copy="copy">
        <UButton
          v-if="!missing"
          data-testid="error-retry"
          label="Try again"
          color="primary"
          icon="i-heroicons-arrow-path"
          @click="retry"
        />
        <UButton
          data-testid="error-home"
          label="Today's word"
          :color="missing ? 'primary' : 'gray'"
          :variant="missing ? 'solid' : 'outline'"
          icon="i-heroicons-home"
          @click="home"
        />
      </ErrorBody>
    </AppShell>
  </UApp>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { clearError, useSeoMeta } from "#app";
import AppShell from "./components/AppShell.vue";
import ErrorBody from "./components/ErrorBody.vue";
import { useAppStart } from "./composables/useAppStart";
import { ERROR_COPY, NOT_FOUND_COPY } from "~~/shared/error-copy";
import { HOME_PATH } from "~~/shared/nav";

// Only the status is shown: the message and stack of an error stay out of the
// page. The server has already answered with this same status.
const props = defineProps<{ error: { statusCode?: number } }>();

const status = computed(() => props.error?.statusCode ?? 500);
const missing = computed(() => status.value === 404);
const copy = computed(() => (missing.value ? NOT_FOUND_COPY : ERROR_COPY));

// Retrying a missing address would only draw it again, so a 404 offers none.
const retry = () => clearError();
const home = () => clearError({ redirect: HOME_PATH });

// Nuxt mounts this in place of app.vue, so the season check, the music and the
// icon start here too.
useAppStart();

useSeoMeta({
  title: () => copy.value.title,
  robots: "noindex, nofollow",
});
</script>
