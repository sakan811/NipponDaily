import { defineConfig } from "vitest/config";
import { resolve } from "path";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  test: {
    globals: true,
    setupFiles: ["./test/setup.ts"],
    // Four projects: unit (happy-dom), content, integration and server (node)
    projects: [
      // Client-side unit tests (Vue components, happy-dom)
      {
        extends: true,
        test: {
          name: "unit",
          environment: "happy-dom",
          include: [
            "test/unit/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
          ],
          exclude: ["node_modules", "dist", ".idea", ".git", ".cache"],
        },
      },
      // Content-truth tests: the daily-word entries checked against
      // the committed dictionary evidence (data/reference/). See the
      // "Data Integrity & Attribution" docs page (app/pages/docs/data-integrity.vue).
      {
        extends: true,
        test: {
          name: "content",
          environment: "node",
          include: ["test/content/**/*.test.ts"],
          testTimeout: 30000,
        },
      },
      // The built app answering real requests (slow: it builds Nuxt first).
      // It does not extend the root config: that loads test/setup.ts, which
      // replaces the global fetch with a mock, and this project needs the real
      // one.
      {
        extends: false,
        resolve: {
          alias: { "~~": resolve(import.meta.dirname, ".") },
        },
        test: {
          name: "integration",
          globals: true,
          environment: "node",
          include: ["test/integration/**/*.test.ts"],
          testTimeout: 60000,
          hookTimeout: 600000,
        },
      },
      // Server-side unit tests (Node environment)
      {
        extends: true,
        test: {
          name: "server",
          environment: "node",
          include: [
            "test/server/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}",
          ],
          exclude: ["node_modules", "dist", ".idea", ".git", ".cache"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "test/",
        "dist/",
        "**/*.d.ts",
        "coverage/",
        "nuxt.config.ts",
        "app.config.ts",
        "*.config.{ts,js,mjs,cjs}",
        ".nuxt/**",
        ".output/**",
        "scripts/**",
      ],
    },
  },
  resolve: {
    tsconfigPaths: true,
    alias: {
      "~": resolve(import.meta.dirname, "."),
      "@": resolve(import.meta.dirname, "."),
      "~~": resolve(import.meta.dirname, "."),
      "@@": resolve(import.meta.dirname, "."),
      "#app": resolve(import.meta.dirname, "./test/mocks/app.ts"),
    },
  },
});
