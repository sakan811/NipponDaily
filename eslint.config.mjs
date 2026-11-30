import withNuxt from "./.nuxt/eslint.config.mjs";

export default withNuxt(
  // Prettier owns formatting and writes void elements as <br />, so the Vue
  // rule agrees with it instead of asking for <br>.
  {
    files: ["**/*.vue"],
    rules: {
      "vue/html-self-closing": [
        "warn",
        { html: { void: "always", normal: "always", component: "always" } },
      ],
    },
  },
  // Test files: relax rules for mocks and test utilities
  {
    files: ["test/**/*.ts", "**/*.test.ts", "**/*.spec.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
);
