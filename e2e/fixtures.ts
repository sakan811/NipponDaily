import { test as base, expect } from "@playwright/test";

/**
 * Every test fails on an uncaught error or a console error: a page that
 * throws while hydrating still answers 200, so the HTTP tests miss it.
 */
export const test = base.extend<{ problems: string[] }>({
  // The API is rate limited per address (shared/endpoints.ts), so each test
  // comes from one of its own, in the range kept for benchmarks.
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the names
  extraHTTPHeaders: async ({}, use, { workerIndex, testId }) => {
    const n = Number.parseInt(testId.slice(-4), 16) || workerIndex;
    await use({ "x-forwarded-for": `198.18.${(n >> 8) & 255}.${n & 255}` });
  },
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() === "error") problems.push(`console: ${m.text()}`);
      });
      await use(problems);
      expect(problems, "errors in the browser").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export { hydrated } from "./hydrated.ts";
