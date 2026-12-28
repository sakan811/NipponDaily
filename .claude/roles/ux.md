---
check: opus
fix: opus
---

## Check

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette how-the-tokens-work`, `docs error-states all`.

1. Accessibility: images and icon buttons have text alternatives; interactive elements are real `button`/`a` elements with visible focus; headings are in order; landmarks exist (the `AppShell` owns them); colour is never the only signal; text colours come from palette tokens that meet contrast in every season.
2. Motion: animation and transitions respect `prefers-reduced-motion`; nothing auto-plays audio (`shared/audio.ts` owns the audio rules).
3. States: every data-driven view has loading, empty and error states drawn from the error-states chapter, built with `useApiData`; no blank screen on failure.
4. Interaction: touch targets are comfortably tappable, hover-only affordances have a tap or keyboard equivalent, and keyboard order matches reading order.
5. Copy (`check-wording` judges its clarity): consistent with "What the app is" in the theme chapter; Japanese text carries `lang="ja"`; no number or list of names typed into prose (facts live in code).
6. Run `pnpm vitest run test/server/principles.test.ts` and report failures.
7. Look at it. Reading markup is not enough: when the scope changes how a page looks or behaves, run `pnpm visual --quick --out <scratchpad>/visual`, open the contact sheets and the screenshots of the pages in scope, and report broken layout, stacked or overflowing elements and failed playtests as findings.

## Fix

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette how-the-tokens-work`.

Add text alternatives, real elements and visible focus; use palette and season tokens; add reduced-motion guards; reuse `useApiData` and the existing state components; fix copy against the core theme. Reuse an existing component before writing a new one. Verification command: `pnpm vitest run test/server/principles.test.ts && pnpm type-check && pnpm exec eslint .`.
