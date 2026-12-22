import { onBeforeUnmount, onMounted } from "vue";
import { FAVICON_SWAP_GLOBAL } from "~~/shared/favicons";
import { useBgm } from "./useBgm";
import { useSiteTheme } from "./useSiteTheme";

/**
 * What the site starts once in the browser: the season check, the music's
 * playback side, and the icon that follows the colour mode. Called by the two
 * roots Nuxt can mount, `app.vue` and `error.vue`, so the header works the
 * same on both.
 */
export function useAppStart(): void {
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
    const swapFavicons = () =>
      (window as unknown as Record<string, ((d: boolean) => void) | undefined>)[
        FAVICON_SWAP_GLOBAL
      ]?.(document.documentElement.classList.contains("dark"));

    swapFavicons();
    observer = new MutationObserver(swapFavicons);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
  });
}
