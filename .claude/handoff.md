# Handoff

Work that waits for the owner, as of 2026-12-24 (after PR 593). Each item can be
done alone. Delete an item in the change that finishes it, and this file with
the last one.

## 1. Take the stray spaces out of 庇う (P1)

`/words/2023-01-30` shows `to&nbsp;&nbsp;cover up for someone`.

- **State:** the parser already removes such entities. Only the committed N1
  snapshot is older than that fix.
- **Blocked on:** the owner's copies of `JMdict_e.gz` and `kanjidic2.xml.gz` of
  2026-10-08. EDRDG overwrites both every day, so a fresh download does not match
  the size and checksum pinned in `scripts/lib/jmdict.mjs`.

Steps:

1. Put both files in the repo root (they are git-ignored).
2. Run `pnpm data:reference:jlpt`, then `pnpm data:words`. Never edit the JSON.
3. The diff should be the one meaning in `data/reference/n1-reference.json` and
   `data/words/2023-01.json`. Stop and look if anything else moved.
4. Empty `BUILT_BEFORE` in `test/content/markup.test.ts`.
5. Run `pnpm check-qa`.

Files lost? Follow "Refreshing the sources" in
`app/pages/docs/authoring.vue` with today's files. That rebuilds every snapshot
and needs a review of each diff, so it is a task of its own.

Done when the page reads `to cover up for someone` and the markup test passes
with an empty list.

## 2. Take the tooling out of four release notes

Root rule 11: public text does not name it. Cloud sessions may not edit
releases, so the owner does it on GitHub (Releases, then the pencil). Leave the
tags alone.

| Release  | Edit                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `v8.5.0` | delete the line "Haiku check and fix agents and a /pipeline command added to the repo"                            |
| `v8.7.0` | delete the line "New review agents for bugs, UX, viewports, performance, visuals, docs quality and GIFs"          |
| `v8.8.0` | cut "Security checkers and fixers added to the review pipeline;" so the line starts "Test projects share workers" |
| `v8.9.0` | cut "agent setup and" so the line ends "demo GIFs refreshed"                                                      |

`v7.0.0` also has a pull request title with "MCP-agent-authored tokens". It is
the title of a merged pull request; rewording it is optional.

Done when a search of the release notes for "agent", "Haiku" and "pipeline"
finds nothing but that title.

## 3. Require the `lint` check on `main`

The job runs on every pull request and passes, but the ruleset does not ask for
it, so an automatic dependency merge can land with lint, format or type errors.

1. GitHub, Settings, Rules, Rulesets, `main`.
2. Under "Require status checks to pass", add `lint` with GitHub Actions as its
   source. Keep the checks already there.
3. Save.

Done when the next pull request marks `lint` as required.

## 4. Decide what follows the last word, 2027-02-23

Nothing breaks that day: from 2027-02-24 the front page starts again at the
first word (`lapEntryForDate` in `shared/words.ts`). Nothing tells the reader,
and no new word opens.

Every word of the pool is already planned, so more months need a new word list.
That is the decision:

- **Let it go round again.** No work. Consider a line on the front page that
  says so.
- **Add words.** The owner picks a cited, licensed list; its words, readings
  and levels come from that list, never from a model. Add it as a source, then
  follow "Adding a month" in `app/pages/docs/authoring.vue`. That also needs the
  files of item 1 and the pinned Wiktionary and Tatoeba files.

Decide by the end of January 2027, to leave time for the sources and a review.

Done when the choice is written down here, or the first new month is on `main`.
