import type { Page } from "@playwright/test";

/**
 * Waits until the app has hydrated. The server's HTML shows a form before
 * Vue has attached its handlers, so typing or clicking straight after `goto`
 * can be lost on a slower engine or runner; Chromium usually wins that race
 * and Firefox and WebKit on a CI machine do not.
 */
export const hydrated = (page: Page) =>
  page.waitForFunction(
    () =>
      (
        window as unknown as {
          useNuxtApp?: () => { isHydrating: boolean };
        }
      ).useNuxtApp?.().isHydrating === false,
  );
