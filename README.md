# NipponDaily

<p align="center">
  <img src="./public/light/android-chrome-512x512.png" width="256" height="256" alt="logo light" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./public/dark/android-chrome-512x512.png" width="256" height="256" alt="logo dark" />
</p>

**A web app of linguistic data on JLPT words, with the sources behind every claim.** It is made to browse a little each day: the front page opens a word of the day, and every word comes from the JLPT <!-- docs:begin levels -->N5–N1<!-- docs:end levels --> lists, shown with what its sources say: the reading, meaning, pitch accent, example sentences and kanji. Where a dictionary records how the word was built, the entry shows that too: its morphemes, its layer of the vocabulary (<!-- docs:begin strata -->和語 Native Japanese, 漢語 Sino-Japanese, 外来語 Loanword, 混種語 Hybrid<!-- docs:end strata -->), the processes that shaped it, and the Wiktionary lines behind every claim. The rest is there to explore, by searching and filtering the words. No accounts, no tracking.

It is one person's study app, shared as source code. There is no service to join: to use it, [run a copy of your own](#quick-start).

<p align="center">
  <img src="./.github/showcase.gif" alt="A tour of NipponDaily: the word of the day and its entry, a search and a level filter in Explore, a kanji's stroke order, then dark mode and a change of season" />
</p>

[![Web App Test](https://github.com/sakan811/NipponDaily/actions/workflows/webpage-test.yml/badge.svg)](https://github.com/sakan811/NipponDaily/actions/workflows/webpage-test.yml)

## Features

A word of the day, new at midnight in Japan (JST) · **Explore** and **Patterns** across the words · a **Parts** index of every morpheme · a **Kanji** index from KANJIDIC2 with KanjiVG stroke order · pitch accent, with the words read alike set side by side · JMdict's register, field and dialect tags · Tatoeba example sentences with furigana · origin claims quoted from a pinned Wiktionary dump and checked in CI · **Learn** flashcards of the open words, by level ([Learning](app/pages/docs/learning.vue)) · seasons that restyle the whole UI · a kana guide. The words are chosen from the JLPT <!-- docs:begin levels -->N5–N1<!-- docs:end levels --> vocabulary; a section with no source behind it says so, and only each headline is hand-written. Each is described in [Core features](app/pages/docs/features.vue).

### A closer look

<table>
  <tr>
    <td width="50%" valign="top"><b>Word of the day</b><br />The front page opens a word, new at midnight in Japan, and its entry reads down from the meaning to the sources.<br /><img src="./.github/gifs/word-of-the-day.gif" alt="The front page's word of the day, opened and read down its entry" /></td>
    <td width="50%" valign="top"><b>Explore</b><br />Search the words by Japanese or romaji and filter them by level and more.<br /><img src="./.github/gifs/explore.gif" alt="Typing a search in Explore, then choosing the N5 level" /></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Patterns</b><br />What the words have in common: their levels, layers, processes and sound changes.<br /><img src="./.github/gifs/patterns.gif" alt="Scrolling the Patterns page" /></td>
    <td width="50%" valign="top"><b>Parts</b><br />An index of every morpheme, and the words each one builds.<br /><img src="./.github/gifs/parts.gif" alt="The Parts index and one part's page" /></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Kanji</b><br />KANJIDIC2 facts for each kanji, with KanjiVG stroke order drawn out.<br /><img src="./.github/gifs/kanji.gif" alt="The Kanji index and one kanji's page with its stroke order" /></td>
    <td width="50%" valign="top"><b>Pitch accent</b><br />The accent of a word with how to read it, and the words read alike set side by side.<br /><img src="./.github/gifs/pitch-accent.gif" alt="A word's pitch accent, the legend that explains it opened, then the other words read alike" /></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Origins</b><br />The Wiktionary lines behind a word's origin, quoted as they are, with the hedges marked.<br /><img src="./.github/gifs/word-origins.gif" alt="A word's morphemes, then the Wiktionary lines quoted as its origin" /></td>
    <td width="50%" valign="top"><b>Example sentences</b><br />Tatoeba sentences with furigana, each linked to its source.<br /><img src="./.github/gifs/examples.gif" alt="A word's example sentences with furigana" /></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Seasons</b><br />Dark mode and seasons that restyle the whole interface.<br /><img src="./.github/gifs/seasons.gif" alt="Toggling dark mode, then choosing three seasons" /></td>
    <td width="50%" valign="top"><b>Kana guide</b><br />The kana, with their sounds, to look up while reading.<br /><img src="./.github/gifs/kana.gif" alt="Scrolling the kana guide" /></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Learn</b><br />Flashcards of the open words and the kana: choose, type or turn the card. Nothing is saved.<br /><img src="./.github/gifs/learn.gif" alt="Choosing a flashcard's answer, the next card, the meaning side face up, a sentence for the card, a jump to another set, then a kana card" /></td>
    <td width="50%" valign="top"></td>
  </tr>
</table>

To re-record these GIFs, run `pnpm assets:showcase`; the [Development chapter](app/pages/docs/development.vue) says what it needs.

## Quick start

Node <!-- docs:begin node -->22.22.3, 24.15 or 26 and newer<!-- docs:end node --> (Nuxt's supported range) and [pnpm](https://pnpm.io/).

```bash
pnpm install
cp .env.example .env   # optional: the public URL, past-day pages and the proxy switch (see the file)
pnpm dev               # http://localhost:3000
pnpm check-qa          # lint, format, type-check, build and test
```

A copy is yours alone and runs on your own machine: the words come with the code, so it needs no account, key or database. Only the optional [reviews](app/pages/docs/learning.vue), a spaced repetition that keeps your answers and shows your progress, need a server set up for them.

<!-- docs:begin stack -->Built with [Nuxt 4](https://nuxt.com/) (Vue 3, TypeScript), [Tailwind CSS 4](https://tailwindcss.com/) and [Vitest](https://vitest.dev/).<!-- docs:end stack -->

## Documentation

The documentation is a short book inside the app, at [`/docs`](app/pages/docs/index.vue) once it is running. Its chapters are the pages under [`app/pages/docs/`](app/pages/docs/), listed in [`shared/docs.ts`](shared/docs.ts): <!-- docs:begin chapters -->Core theme, Core features, Learning, Reading a word page, Architecture, Daily words, API, Seasons, Colour and shape, Error and fallback states, Data integrity, Adding and fixing words, Development and Roadmap<!-- docs:end chapters -->. Setup, environment variables, every command and the test layout are in the [Development chapter](app/pages/docs/development.vue).

## Data & Attribution

<!-- docs:begin attribution -->

JMdict, KANJIDIC2 and KRADFILE are property of the [Electronic Dictionary Research and Development Group](https://www.edrdg.org/), used under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), from the dated files the group publishes.

Etymology text is quoted from [English Wiktionary](https://en.wiktionary.org) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), as extracted by wiktextract and distributed by [Kaikki.org](https://kaikki.org/), which is maintained by Tatu Ylonen. See Ylonen, [Wiktextract: Wiktionary as Machine-Readable Structured Data](https://aclanthology.org/2022.lrec-1.140/), Proceedings of the 13th Conference on Language Resources and Evaluation (LREC), 2022, pp. 1317–1325. Each entry names the dated dump it quotes, links the page and quotes it verbatim; the one-line headline is NipponDaily's own.

Example sentences, their translations and their furigana are from [Tatoeba](https://tatoeba.org), a collection written by its community, under [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/). Each shows its Tatoeba number, which links to the sentence and its authors. They are picked from a dated export by fixed rules and quoted unchanged; nobody reviews them one by one.

The word lists come from the community list originally compiled at [tanos.co.uk](https://www.tanos.co.uk/jlpt/) (CC BY; credit required), via [elzup/jlpt-word-list](https://github.com/elzup/jlpt-word-list) (MIT licence).

Kana conversion in the data scripts and checks, and in Explore's search (a romaji search reads as kana), uses [wanakana](https://github.com/WaniKani/WanaKana) (MIT licence).

Tatoeba's furigana is first checked against [kuromoji](https://github.com/takuyaa/kuromoji.js) (Apache licence 2.0) with its IPADIC dictionary, copyright Nara Institute of Science and Technology, which permits its use and distribution. The analyser runs only when the data is built; nothing of it is sent to or shipped to a reader.

It is then checked against a second analyser, [Lindera](https://github.com/lindera/lindera) (MIT licence) with the [UniDic](https://clrd.ninjal.ac.jp/unidic/) dictionary of the National Institute for Japanese Language and Linguistics (BSD, LGPL or GPL). The same dictionary's accent types check the pitch accents: one is kept only where UniDic gives it too. The analyser and the dictionary are used only when the data is built; nothing of them is sent to or shipped to a reader.

Pitch accents are from the accent list of [Kanjium](https://github.com/mifunetoshiro/kanjium), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), which credits its accent data to Uros O.'s free database. A word is shown an accent only where the list gives that exact spelling and reading and [UniDic](https://clrd.ninjal.ac.jp/unidic/) gives the same accent.

Stroke order is from [KanjiVG](https://kanjivg.tagaini.net), copyright Ulrich Apel, under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). A kanji is drawn only where KanjiVG and KANJIDIC2 count the same number of strokes; a kana is drawn as KanjiVG numbers its strokes.

The site is set in [Zen Old Mincho](https://github.com/google/fonts/tree/main/ofl/zenoldmincho), [Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) and [Noto Serif JP](https://github.com/google/fonts/tree/main/ofl/notoserifjp), served from the app (Outfit by way of the `@fontsource` package, the other two as subsets cut at build time from the upstream fonts), and the share images are drawn in the first two; all are under the [SIL Open Font License 1.1](https://openfontlicense.org/). The licences ship beside the font files in `app/assets/fonts/` and `server/assets/og/`.
<!-- docs:end attribution -->

Details: [`/docs/data-integrity`](app/pages/docs/data-integrity.vue).

## License

[Apache-2.0](LICENSE.txt)
