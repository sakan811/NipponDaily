<template>
  <DocsBook slug="error-states">
    <template #lede>
      A live catalogue of the app's degraded, empty and failure states, so their
      look can be checked without a real failure. Each block below is the actual
      component with representative mock data.
    </template>

    <nav
      aria-label="States"
      class="my-8 flex flex-wrap gap-2 border-y border-dashed border-(--charm-stitch) py-4"
    >
      <a
        v-for="item in sections"
        :key="item.id"
        :href="`#${item.id}`"
        class="tap-row text-xs font-mono px-2.5 py-1 season-chip bg-stone-100 dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:text-primary-600 dark:hover:text-primary-400 no-underline"
      >
        {{ item.label }}
      </a>
    </nav>

    <div class="space-y-14">
      <!-- 1. Word fetch failure -->
      <section id="trending-fallback" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="01"
          title="Word fetch failure"
          component="components/TrendingFallback.vue"
          trigger="A page's data fetch throws (network error or a 5xx): <code>GET /api/daily-word</code>, <code>/api/parts</code>, <code>/api/part</code>, <code>/api/kanji</code>, <code>/api/kanji-detail</code>, <code>/api/explore</code> or <code>/api/patterns</code>. The home page, <code>/words/[date]</code>, <code>/parts</code>, <code>/parts/[text]</code>, <code>/kanji</code>, <code>/kanji/[char]</code>, <code>/explore</code>, <code>/patterns</code> and <code>/learn</code> each pass their own title; a 400/404 swaps the message for a specific one, such as “That day hasn't arrived yet.” or “There is no word for this day.” (or “There is no N5 word yet.” for a level). On the word, part and kanji pages a 400/404 is not a failure that retrying can mend, so the card is headed “Nothing here”, has no “Try Again” button and offers links to today's word and Explore instead; the page is still a real 404 and noindex. On those pages the card's heading is the page's <code>h1</code>. The “More like this” row has no error state: if <code>GET /api/related</code> fails the row is simply left out."
        />
        <TrendingFallback
          :error="'Failed to load the word. Please try again.'"
          :loading="false"
          title="Unable to Load Today's Word"
          detail="The page could not fetch its data. This is usually temporary."
          @retry="noop"
        />
      </section>

      <section id="not-found-card" class="scroll-mt-24 space-y-3">
        <TrendingFallback
          error="That day hasn't arrived yet."
          title="Unable to Load This Word"
          not-found
          :heading-level="2"
        />
      </section>

      <!-- 2. An entry with an unsettled origin -->
      <section id="unsettled" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="02"
          title="Entry with an unsettled origin"
          component="components/WordEntryView.vue (hedged sources, morphemes: [])"
          trigger="An entry whose source hedges or gives no clean split: no morpheme breakdown (any other split would be a guess) and a “Not settled” callout, which appears whenever a quoted Wiktionary line contains a hedge such as “probably” or “unknown”. The content test requires such a line whenever an entry is tagged “Origin unclear”. The entry below is a synthetic placeholder, not a real etymology."
        />
        <WordEntryView class="pt-5" :entry="placeholderEntry" />
      </section>

      <!-- 3. Loading skeleton -->
      <section id="loading" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="03"
          title="Loading skeletons"
          component="pages/index.vue · pages/words/[date].vue · pages/parts/index.vue · pages/parts/[text].vue · pages/kanji/index.vue · pages/kanji/[char].vue · pages/explore.vue · pages/patterns.vue · pages/progress.vue · components/LearnBrowse.vue"
          trigger="Shown while the page's data is still being fetched in the browser: when a reader moves to another day, part or kanji, picks a level on the front page, or retries after a failure. It replaces what was on screen, so a word never sits under the wrong day or level. Explore is the exception: after a filter change its last list stays, dimmed and marked busy, with “Finding the words…” in place of the count, so the filters do not jump while the reader types; “Show more” keeps the list as it is and spins and disables its button. A first visit is rendered on the server with its data already in the HTML, so it normally shows no skeleton. The page never renders an empty frame. Each skeleton carries a visually hidden “Loading…” status, so a screen reader hears that something is on its way."
        />
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <p class="kicker text-stone-600 dark:text-stone-400">Word page</p>
            <PageSkeleton detail />
          </div>
          <div>
            <p class="kicker text-stone-600 dark:text-stone-400">Explore</p>
            <PageSkeleton />
          </div>
        </div>
      </section>

      <!-- 4. 404 -->
      <section id="not-found" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="04"
          title="404 — page not found"
          component="pages/[...slug].vue · components/ErrorBody.vue"
          trigger="Any unmatched route. Full-page layout with the shared header/footer and two actions, “Today's word” and “Explore the words”. The server answers a real 404 and the page is noindex."
        />
        <p class="text-xs text-stone-600 dark:text-stone-400 m-0 max-w-2xl">
          Any other error that reaches the page (a failed render, a 5xx) is
          caught by <code>error.vue</code>: the same shell, the real status
          above the heading, calm copy, “Try again” and “Today's word” (a 404
          offers no “Try again”, as retrying would draw the same address). The
          error's message and stack are never shown.
        </p>
        <ErrorBody class="mt-8!" :status="404" :copy="NOT_FOUND_COPY" sample>
          <UButton
            :to="HOME_PATH"
            label="Today's word"
            color="primary"
            icon="i-heroicons-home"
          />
          <UButton
            :to="SECTION_PATHS.explore"
            label="Explore the words"
            color="gray"
            variant="outline"
            icon="i-heroicons-magnifying-glass"
          />
        </ErrorBody>
      </section>

      <!-- 5. API error responses -->
      <section id="api-errors" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="05"
          title="API error responses"
          component="server/api/daily-word.get.ts · part · kanji-detail · explore · related"
          trigger="Not a rendered UI — the JSON the data endpoints return on failure. The pages map these onto the fetch-failure state above."
        />
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="charm charm--tile p-4">
            <p
              class="text-xs font-mono font-bold text-error-600 dark:text-error-400 mb-2"
            >
              400 Bad Request
            </p>
            <p class="text-xs text-stone-600 dark:text-stone-400 mb-2">
              A malformed or rejected query. See
              <NuxtLink to="/docs/api">API</NuxtLink> for when each is returned.
            </p>
            <pre
              class="text-[0.6875rem] leading-relaxed season-chip overflow-x-auto bg-stone-100 dark:bg-stone-950 p-2 m-0"
              >{{ badRequestSample }}</pre>
          </div>
          <div class="charm charm--tile p-4">
            <p
              class="text-xs font-mono font-bold text-error-600 dark:text-error-400 mb-2"
            >
              404 Not Found
            </p>
            <p class="text-xs text-stone-600 dark:text-stone-400 mb-2">
              A word, part or kanji that is not there to serve. See
              <NuxtLink to="/docs/api">API</NuxtLink> for when each is returned.
            </p>
            <pre
              class="text-[0.6875rem] leading-relaxed season-chip overflow-x-auto bg-stone-100 dark:bg-stone-950 p-2 m-0"
              >{{ notFoundSample }}</pre>
          </div>
        </div>
      </section>

      <!-- 6. Explore with no match -->
      <section id="explore-empty" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="06"
          title="Explore with no match"
          component="pages/explore.vue"
          trigger="No opened word matches the filters or the search. The page says so and offers “Clear filters”, which resets the search and every filter, and keeps the order."
        />
        <div class="charm p-5 space-y-3">
          <p class="text-stone-600 dark:text-stone-400 font-body-serif">
            No word that has opened matches all of those. Remove a filter to
            widen the search.
          </p>
          <ClearFiltersButton @click="noop" />
        </div>
      </section>

      <!-- 7. Learn with no cards -->
      <section id="learn-empty" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="07"
          title="Learn with no cards"
          component="components/LearnBrowse.vue"
          trigger="The level picked on the Learn page (or the Explore filters a link brought) has no word that has opened yet. The page says so and offers every word instead; it never fills the deck with an upcoming word. When Reading faces up and every word in the deck is spelled in kana alone, it says so instead and suggests another side or level. A <code>?set=</code> past the last set of a deck that has words says there is no such set and links back to the first."
        />
        <div
          class="charm p-5 space-y-3 font-body-serif text-stone-600 dark:text-stone-400"
        >
          <p>
            No word that has opened is in this deck yet. Try another level, or
            every level.
          </p>
          <span class="underline">Use every word</span>
          <p>There is no set N: this deck has M sets.</p>
          <span class="underline">Back to the first set</span>
        </div>
      </section>

      <!-- 8. A card's sentence that did not load -->
      <section id="learn-sentence" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="08"
          title="A card's sentence that did not load"
          component="components/LearnSentence.vue"
          trigger="The reader pressed “Show a sentence” and the request for that word failed. The card keeps its answer and says the sentence could not be loaded, with a “Try again” button; a word with no qualifying sentence says so instead."
        />
        <div
          class="charm p-5 space-y-3 font-body-serif text-stone-600 dark:text-stone-400"
        >
          <p>The sentence could not be loaded.</p>
          <span class="underline">Try again</span>
        </div>
      </section>

      <!-- 9. Progress closed, empty, and failure states -->
      <section id="progress-states" class="scroll-mt-24 space-y-3">
        <ErrorStateHeading
          index="09"
          title="Progress closed, empty and failure states"
          component="pages/progress.vue · components/ReviewTrouble.vue"
          trigger="On <code>/progress</code>, a 403 or 404 from <code>GET /api/review/progress</code> (the reviews are not set up, or you are not signed in) renders the closed state (<code>progress-closed</code>) with links to the flashcard decks and to setting the reviews up. Zero saved answers renders the empty state (<code>progress-empty</code>) with links to start reviewing or open a practice deck. Any other request failure renders <code>ReviewTrouble</code> with a “Try again” button, which asks again and, once answered, moves focus to what it brought; when the reviews could not be reached at all it adds “Sign in again”, a link to <code>/review</code>. Numbers already on screen are counted again when the reader comes back to the page; if that fails they stay, under a line that says when they were counted, with “Count again”. On <code>/learn</code> the same card stands in for the reviews, and an answer that was not saved says so in the bar of buttons that stays on screen, with the same link beside the message; an answer that could not be undone stays saved, and a line under the card says why (<code>review-not-undone</code>); under the free cards, answers not sent yet are counted with “Try again” (<code>practice-not-saved</code>). When the database lacks a table or function this version needs, the message says where the migrations to run are, and the progress page still shows the reviews."
        />
        <div
          class="charm p-5 space-y-3 font-body-serif text-stone-600 dark:text-stone-400"
        >
          <p>
            Your progress builds up here from your answers. To save them, set up
            the reviews. Until then, practise with the flashcards below; they
            save nothing.
          </p>
          <p>
            Nothing answered yet. Review a few words or practise some cards, and
            your progress across words, kanji, and kana will be counted here.
          </p>
        </div>
      </section>
    </div>
    <p>
      Next, <NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink> says
      where every claim comes from.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import { HOME_PATH, SECTION_PATHS } from "~~/shared/nav";
import { NOT_FOUND_COPY } from "~~/shared/error-copy";
import ClearFiltersButton from "../../components/ClearFiltersButton.vue";
import ErrorBody from "../../components/ErrorBody.vue";
import ErrorStateHeading from "../../components/ErrorStateHeading.vue";
import PageSkeleton from "../../components/PageSkeleton.vue";
import TrendingFallback from "../../components/TrendingFallback.vue";
import WordEntryView from "../../components/WordEntryView.vue";
import type { WordEntry } from "~~/types/index";

const noop = () => {};

/** A synthetic entry, plainly labelled as a placeholder: this page previews
 *  the layout of an unsettled-origin entry, and inventing an etymology to do
 *  it would be exactly the kind of error the content tests exist to prevent. */
const placeholderEntry: WordEntry = {
  date: "2026-10-13",
  term: "例",
  kana: "れい",
  meaning: "example",
  level: "N4",
  pos: ["noun (common) (futsuumeishi)"],
  stratum: "kango",
  processes: ["unclear"],
  headline: "A placeholder entry used to preview this layout.",
  morphemes: [],
  sources: [
    {
      quote:
        "Placeholder — this line is hedged (probably) so the callout shows. A real entry quotes Wiktionary here, verbatim.",
    },
  ],
  wiktionaryDump: "2026-09-02",
};

const sections = [
  { id: "trending-fallback", label: "01 Fetch failure" },
  { id: "unsettled", label: "02 Unsettled origin" },
  { id: "loading", label: "03 Loading skeletons" },
  { id: "not-found", label: "04 404" },
  { id: "api-errors", label: "05 API errors" },
  { id: "explore-empty", label: "06 Explore empty" },
  { id: "learn-empty", label: "07 Learn empty" },
  { id: "learn-sentence", label: "08 Card sentence" },
  { id: "progress-states", label: "09 Progress states" },
];

const badRequestSample = JSON.stringify(
  {
    error: true,
    statusCode: 400,
    statusMessage: "Bad Request",
    message: "Bad Request",
    data: {
      error: "Invalid query parameters",
      details: [{ path: "date", message: "Date cannot be in the future" }],
    },
  },
  null,
  2,
);

const notFoundSample = JSON.stringify(
  {
    error: true,
    statusCode: 404,
    statusMessage: "Not Found",
    message: "Not Found",
    data: { error: "There is no word for that date." },
  },
  null,
  2,
);
</script>
