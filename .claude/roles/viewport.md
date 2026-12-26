---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs core-theme device-compatibility`, `playwright.config.ts` (the projects are the viewports and engines the app supports; never assume sizes).

1. Read the CSS and templates in scope for fixed widths, `100vw`, `100vh` (prefer `dvh`/`svh` on mobile), absolute positioning and long unbroken Japanese or romaji strings that can overflow a narrow screen.
2. Check safe-area insets for fixed or sticky bars, tap targets on the touch projects, and that nothing relies on hover alone.
3. Run the existing browser tests for the smallest and the widest projects named in `playwright.config.ts` (`pnpm exec playwright test --project <name>`) and report failures. Where a page changed, run `pnpm visual --out <scratchpad>/visual` (add `--full` for the tablet) and open its contact sheets: it measures horizontal scroll, overflow, overlap and clipped text at the phone, narrow and desktop widths, and saves a screenshot per size to inspect.
4. Check text stays readable at browser zoom and with larger default font sizes (rem or token based sizes, no fixed pixel heights around text).
5. Report any layout that works in one project and breaks in another, naming both.

## Fix

Read first: `docs core-theme device-compatibility`, `playwright.config.ts`. If a finding needs a design decision (a different layout per breakpoint, dropping a feature on mobile), do not guess: leave it unfixed and list it under NEEDS HUMAN.

Replace fixed widths and `vh` with fluid or `dvh` units, add wrapping (`min-w-0`, `break-words`), safe-area padding and larger tap targets, using the existing Tailwind tokens and the palette. Do not add a media query when a fluid rule works. Verification command: the Playwright project that failed, for example `pnpm exec playwright test --project mobile`, then `pnpm type-check`.
