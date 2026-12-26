---
check: opus
fix: opus
---

## Check

Read first: `docs core-theme how-it-is-browsed-and-how-it-looks principles`, `docs color-palette all`, `docs seasons the-seasons controls`.

1. Run `pnpm visual --out <scratchpad>/visual` and read `report.md`. Use `--quick` when the scope is one component or page and the full default run when it is the shell, the theme, CSS or a dependency; add `--full` when seasons or a tablet size are in scope. It rebuilds a stale build itself. To see only what a change moved, run once on `main`'s build, then again with `--compare <earlier out dir>` and read the `diff/` images it names.
2. Every **Errors** line and every failed playtest is a finding: it is measured, not a guess. Open the screenshot it points at (`shots/<page>__<size>__<mode>.jpg`; a failed flow saves `…__FAILED.jpg`) and say what is wrong in it.
3. **Warnings** (contrast, tap size, `lang="ja"`, headings, focus rings, clipped text) are findings only when the scope touched them or they break a rule in the core theme chapter; list the rest once as one line, not one per page.
4. Then look. Read each contact sheet in the report's "Look at" list (one image holds many pages) and open single shots wherever a sheet shows something odd. The script cannot see these, so check them yourself: broken or stacked layout, words run together or truncated, misaligned header and footer, text on a busy background, an empty or half-drawn section, a season or dark mode that looks unfinished or off the palette, Japanese rendered in a fallback font, a control that looks disabled or inactive when it is not.
5. If the scope changes behaviour no flow covers, add the missing playtest as a finding naming the flow to add to `scripts/lib/visual-flows.mjs`, or drive the page yourself with a short Playwright script in the scratchpad (see `scripts/visual-test.mjs` for the setup) and report what you saw.
6. Never call a page fine from the markup alone, and never report PASS without having opened at least the contact sheets.

## Fix

Read first: `docs color-palette how-the-tokens-work`.

Use palette and season tokens, the existing components and the `tap-row` / `tap-target` utilities; a tap-size fix goes where the class is defined, not on one page. A fix to a flow that fails because the app changed on purpose belongs in `scripts/lib/visual-flows.mjs`; a flow that fails because the app is broken is fixed in the app. After each fix, rebuild and look again: `pnpm visual --quick --only <page or flow> --out <scratchpad>/visual`, open the new screenshot and confirm the defect is gone in the size and mode named. Verification command: `pnpm visual --quick --out <scratchpad>/visual && pnpm type-check && pnpm exec eslint .`.
