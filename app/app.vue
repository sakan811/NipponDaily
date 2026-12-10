<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <SeasonalEffects />
    <NuxtPage />
  </UApp>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { useSiteTheme } from "./composables/useSiteTheme";
import { useBgm } from "./composables/useBgm";
import { FAVICON_SWAP_GLOBAL } from "~~/shared/favicons";

const { startSeasonCheck } = useSiteTheme();
const { init: initBgm } = useBgm();

let stopSeasonCheck: (() => void) | undefined;
let observer: MutationObserver | undefined;
onBeforeUnmount(() => {
  stopSeasonCheck?.();
  observer?.disconnect();
});

onMounted(() => {
  stopSeasonCheck = startSeasonCheck();
  initBgm();

  // The swap itself is defined by the boot script (shared/favicons.ts).
  const swapFavicons = (isDark: boolean) =>
    (window as unknown as Record<string, ((d: boolean) => void) | undefined>)[
      FAVICON_SWAP_GLOBAL
    ]?.(isDark);

  // Initial run on mount
  swapFavicons(document.documentElement.classList.contains("dark"));

  // Run observer on document.documentElement class mutations (theme toggling)
  observer = new MutationObserver(() => {
    const isDark = document.documentElement.classList.contains("dark");
    swapFavicons(isDark);
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
});
</script>
