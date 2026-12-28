---
check: sonnet
fix: opus
---

## Check

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette all`, `docs seasons all`.

1. Walk the change through each principle in the chapter and report any it breaks. Quote the principle.
2. Nothing leaves the app: report any export, download, analytics, form, or third-party script, font, embed or CDN link (in `app/`, `nuxt.config.ts`, `public/`, CSS), and any new dependency in `package.json` that loads from the network at runtime.
3. `theme-tokens` finds a colour or typeface typed in a component. Report what it cannot see: a token used against its meaning in the palette chapter, spacing or a shape that bypasses the tokens, a raw colour in `app/assets/css/tailwind.css` where a token fits, a season's look that covers or competes with the words.
4. Report copy that describes the app as a public site or a service, that gives its address, says who runs it or how to deploy it, or that frames it differently from the chapter's "What the app is". Saying that it is personal, hosted on Vercel and has no sign-up is fine.
5. A new or reworded principle: judge whether what `HELD_BY` (`test/server/principles.test.ts`) names would really fail when it is broken.
6. Run `pnpm vitest run principles theme-tokens` and report failures.

## Fix

Read first: `docs core-theme what-the-app-is principles`, `docs color-palette how-the-tokens-work`.

Remove third-party loads, exports and tracking; replace raw colours with the existing palette or season tokens; rewrite copy to match the core theme. Do not weaken or edit a principle. A finding that would need a principle changed goes under NEEDS HUMAN. Verification command: `pnpm vitest run principles theme-tokens && pnpm type-check`.
