<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter py-16 max-w-lg flex-1"
    >
      <ErrorCard :status="status" :reload="reload" />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { useSeoMeta } from "#app";
import AppShell from "./AppShell.vue";
import ErrorCard from "./ErrorCard.vue";
import { errorCopy } from "../utils/error-copy";

/** An error as a whole page: the header, the card and the footer. */
const props = defineProps<{ status: number; reload?: boolean }>();

useSeoMeta({
  title: () => errorCopy(props.status).title,
  robots: "noindex, nofollow",
});
</script>
