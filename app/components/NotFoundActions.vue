<!-- The two ways on from a page that does not exist, shared by the not-found
     page and its sample in the docs. -->
<template>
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
</template>

<script setup lang="ts">
import { HOME_PATH, SECTION_PATHS } from "~~/shared/nav";
</script>
