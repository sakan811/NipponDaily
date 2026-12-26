---
check: sonnet
fix: sonnet
---

## Check

Also never run `pnpm assets:showcase`; write extracted frames and reports only under the scratchpad or `/tmp`.

Start by reading `scripts/record-showcase.mjs` (the recorder: each clip is a name plus steps). The scope is what the caller gives you; if none, check every GIF. Scope limits what you may report about the diff, never what you check: freshness (check 4) and frames (check 5) always run against the whole of `main`'s history and the running app, even when the branch touches no UI. A clean branch diff is not evidence that the GIFs are current.

1. **Every clip is used.** Each clip name in the recorder has a file in `.github/gifs/` (or `.github/showcase.gif`), and each of those files is referenced from `README.md`. Report orphans in either direction.
2. **Alt text.** Each README `<img>` for a GIF has an `alt` that says what the clip shows, and the alt matches the steps the recorder plays for that clip.
3. **Size.** `ls -l` each file. Report any GIF over about 1.5 MB, and the total, since the README loads them all. Use `ffprobe` (if present) for dimensions, duration and frame count; report a clip that is far longer or wider than the others.
4. **Freshness.** Never judge this from the branch diff. For each GIF, take its last commit date (`git log -1 --format='%h %cs' -- <file>`), then list every commit since that touched what any clip shows: `git log <gif-commit>..HEAD --format='%h %cs %s' -- app/pages app/components app/layouts app/app.vue app/assets shared/seasons.ts shared/theme* nuxt.config.ts` (adjust to the real paths; check with `git ls-files`). Commits on `main` count as much as the branch. Anything about theme, palette, seasons, header, footer, shell, typography, cards, flows the clip plays or the copy it shows makes the clip stale. A theme or shell change makes every clip stale, since all show the header. Report each stale clip, naming the commits; do not wait for the diff to touch UI. If the GIFs are older than any such commit, the verdict is FAIL.
5. **Frames.** Always extract the first, middle and last frame of every GIF (or at least the showcase plus three others) with `ffmpeg` into the scratchpad and read them. Compare with the running app, or with `docs core-theme how-it-is-browsed-and-how-it-looks`, `docs color-palette all` and `docs seasons all` if the app cannot be started: report a blank frame, a loading skeleton or error state, a cropped header, text cut off, an old header or colour scheme, or a layout that differs from the current page. A mismatch with the current theme is FAIL even if freshness looked fine.
6. **Nothing leaves the app.** The recorder only opens `127.0.0.1`; no clip shows a third-party page, an external URL or a download. The clips contain no personal data.
7. **Motion.** The GIFs loop and none flashes more than three times a second.

If a command needs a browser or `ffmpeg` that is not installed, say so under FINDINGS as unverified; do not guess.

## Fix

Start by reading `scripts/record-showcase.mjs`. Never install a browser or any package yourself; if `ffmpeg` or Playwright's Chromium is missing or the wrong version, stop and list it under NEEDS HUMAN. Never fetch anything from outside the app.

- Stale or broken clip: run `pnpm build`, then `pnpm assets:showcase <clip-name>` for only the clips named in the findings (the recorder takes clip names). Read a few frames of the new file to confirm it shows what the README says. Never hand-edit a GIF.
- Missing or wrong README reference or `alt`: edit `README.md` outside any `<!-- docs:begin … -->` region, and keep the alt matched to the steps the recorder plays.
- Oversized clip: shorten the clip's steps (a scroll costs most), or adjust the recorder's `GIF_FPS`, and re-record only that clip. A change that affects every clip is NEEDS HUMAN.
- Recorder steps that no longer match the UI (a test id or label changed): fix the steps in `scripts/record-showcase.mjs`.

Verification command: `pnpm docs:check && pnpm vitest run test/server/docs-sync.test.ts`, plus `ls -l .github/gifs` to confirm the new sizes.
