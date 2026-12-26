---
check: sonnet
fix: opus
---

## Check

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette all`, `docs seasons all`.

1. Walk the change through each principle in the chapter and report any it breaks. Quote the principle.
2. Nothing leaves the app: report any export, download, analytics, form, or third-party script, font, embed or CDN link (in `app/`, `nuxt.config.ts`, `public/`, CSS), and any new dependency in `package.json` that loads from the network at runtime.
3. Report colours, spacing or fonts that bypass the palette or season tokens (raw hex or rgb values in components that the palette chapter says come from tokens).
4. Report copy that describes the app as a public site or a service, that mentions who runs or may open it, hosting or deployment, or that frames it differently from the chapter's "What the app is".
5. Run `pnpm vitest run test/server/principles.test.ts` and report failures.

## Fix

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette how-the-tokens-work`.

Remove third-party loads, exports and tracking; replace raw colours with the existing palette or season tokens; rewrite copy to match the core theme. Do not weaken or edit a principle. A finding that would need a principle changed goes under NEEDS HUMAN. Verification command: `pnpm vitest run test/server/principles.test.ts && pnpm type-check`.
