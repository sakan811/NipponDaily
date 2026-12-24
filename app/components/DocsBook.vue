<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-6xl py-8 sm:py-12 flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6"
    >
      <details class="docs-menu charm charm--tile lg:hidden">
        <summary>Contents</summary>
        <DocsContents :current="slug" />
      </details>
      <aside class="hidden lg:block">
        <div
          class="sticky! top-24 charm charm--scroll max-h-[calc(100dvh-7rem)] overscroll-contain px-3.5 py-4"
        >
          <DocsContents :current="slug" />
        </div>
      </aside>

      <article class="book-page charm charm--featured">
        <CharmCord />
        <header class="book-head">
          <span class="kicker"
            ><span class="season-glyph" aria-hidden="true" /> NipponDaily</span
          >
          <span class="season-chip book-part">{{ chapter.part }}</span>
        </header>

        <p v-if="number" class="book-chapter">
          <span class="book-chapter-kanji" lang="ja" aria-hidden="true"
            >第{{ kanjiNumeral(number) }}章</span
          >
          <span class="kicker">Chapter {{ number }}</span>
        </p>
        <h1>{{ chapter.title }}</h1>
        <div class="rule-double max-w-[120px]" />

        <p class="book-lede">
          <slot name="lede">{{ chapter.summary }}</slot>
        </p>

        <div class="book-prose">
          <slot />
        </div>

        <footer class="book-foot">
          <NuxtLink
            v-if="prev"
            :to="docPath(prev.slug)"
            class="book-prev charm charm--tile"
          >
            <span class="kicker">Previous</span>
            {{ prev.title }}
          </NuxtLink>
          <span v-if="number" class="book-folio season-chip">{{ number }}</span>
          <NuxtLink
            v-if="next"
            :to="docPath(next.slug)"
            class="book-next charm charm--tile"
          >
            <span class="kicker">Next</span>
            {{ next.title }}
          </NuxtLink>
          <NuxtLink
            v-else
            :to="SECTION_PATHS.docs"
            class="book-next charm charm--tile"
          >
            <span class="kicker">Back to</span>
            Contents
          </NuxtLink>
        </footer>
      </article>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import AppShell from "./AppShell.vue";
import { computed } from "vue";
import CharmCord from "./CharmCord.vue";
import DocsContents from "./DocsContents.vue";
import { usePageSeo } from "../composables/usePageSeo";
import {
  DOC_FRONT,
  chapterBySlug,
  chapterNumber,
  docPath,
  kanjiNumeral,
  neighbours,
} from "~~/shared/docs";

/**
 * One chapter of the docs, set as a book page. The title, summary, path and
 * the previous/next links all come from `shared/docs.ts`; a chapter only
 * supplies its body. The page is one large charm hung from its cord; the
 * running head, the drop cap and the folio are what make it a book. A
 * chapter's tables, code blocks and notes wear the charm classes themselves.
 */
const props = defineProps<{ slug?: string }>();

/** Without a slug this is the front page (`/docs`), the contents. */
const chapter = computed(() => {
  if (!props.slug) return DOC_FRONT;
  const found = chapterBySlug(props.slug);
  if (!found) throw new Error(`Unknown docs chapter "${props.slug}"`);
  return found;
});
const number = computed(() => (props.slug ? chapterNumber(props.slug) : 0));
const prev = computed(() => neighbours(props.slug).prev);
const next = computed(() => neighbours(props.slug).next);

usePageSeo({
  title: chapter.value.title,
  description: chapter.value.summary,
  path: props.slug ? docPath(props.slug) : SECTION_PATHS.docs,
});
</script>

<style scoped>
.docs-menu {
  /* Room for the page's cord below it. */
  margin-bottom: 2rem;
  padding: 0.6rem 1rem;
  font-family: var(--font-sans);
}
.docs-menu summary {
  cursor: pointer;
  font-family: var(--font-serif);
  font-weight: 700;
}
@media (pointer: coarse) {
  .docs-menu summary {
    padding-block: 0.65rem;
  }
}
.docs-menu[open] summary {
  margin-bottom: 0.5rem;
}

/* The page: the charm's silk is the paper, and the text keeps clear of the rim
   and the stitch even on a phone. */
.book-page {
  --paper: var(--charm-face);
  --page-gutter: calc(max(1.95rem, clamp(1.25rem, 5vw, 4.25rem)) - var(--rim));
  min-width: 0;
  padding: 2.25rem var(--page-gutter) 1.75rem;
  color: var(--color-stone-800);
}

.book-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin-bottom: 2.5rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px dashed var(--charm-stitch);
  font-family: var(--font-sans);
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
}
/* The part's name and the folio: small tags, as on the buttons. */
.book-part,
.book-folio {
  padding: 0.1rem 0.75rem;
  border: 1px solid var(--color-stone-500);
}

.book-chapter {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  margin: 0 0 0.25rem;
  /* The 600 and 400 steps of the season's primary: the 500 is a fill, and as
     12px text it falls short of 4.5:1 on the paper in autumn. */
  color: var(--primary-600);
}

.book-chapter-kanji {
  font-family: var(--font-serif);
  font-size: 1.5rem;
  font-weight: 700;
}

h1 {
  margin: 0 0 0.75rem;
  font-family: var(--font-serif);
  font-size: clamp(2rem, 5vw, 2.75rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.book-lede {
  margin: 1.5rem 0 0;
  font-family: var(--font-body-serif);
  font-size: 1.125rem;
  line-height: 1.8;
  opacity: 0.85;
}
.book-lede :deep(code) {
  overflow-wrap: anywhere;
}
.book-lede::first-letter {
  float: left;
  margin: 0.05em 0.1em 0 0;
  font-family: var(--font-serif);
  font-size: 3.4em;
  font-weight: 700;
  line-height: 0.8;
  color: var(--primary-500);
}

.book-prose {
  counter-reset: section figure;
  margin-top: 2rem;
  font-family: var(--font-body-serif);
  font-size: 1rem;
  line-height: 1.85;
}

/* A chapter's own sections are numbered; a heading inside an example is not. */
.book-prose :deep(h2:where(:not(.u-card h2))) {
  counter-increment: section;
  margin: 3rem 0 1rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px dashed var(--charm-stitch);
  font-family: var(--font-serif);
  font-size: 1.55rem;
  font-weight: 700;
  line-height: 1.3;
}
.book-prose :deep(:is(h2, h3)) {
  scroll-margin-top: var(--header-height);
}
.book-prose :deep(h2:where(:not(.u-card h2)))::before {
  content: counter(section) ". ";
  color: var(--primary-500);
}
.book-prose :deep(h3) {
  margin: 2rem 0 0.5rem;
  font-family: var(--font-serif);
  font-size: 1.2rem;
  font-weight: 700;
}
.book-prose :deep(p),
.book-prose :deep(ul),
.book-prose :deep(ol),
.book-prose :deep(dl) {
  margin: 0 0 1rem;
}
.book-prose :deep(ul),
.book-prose :deep(ol) {
  padding-left: 1.4rem;
}
.book-prose :deep(ul) {
  list-style: disc;
}
.book-prose :deep(ol) {
  list-style: decimal;
}
.book-prose :deep(li) {
  margin-bottom: 0.4rem;
}
/* A list of charms (the contents, a live example) needs no markers beside them. */
.book-prose :deep(:is(ul, ol):has(> .charm, > li > .charm)) {
  padding-left: 0;
  list-style: none;
}
.book-prose :deep(li)::marker {
  color: var(--primary-500);
}
/* Prose links only: a button (`UButton`) keeps its own colours, and so does a
   link inside an example card (the error states' "Today's word" button, which
   is text on a solid fill). `:where` keeps the specificity, so a link's own
   dark: colour still wins. */
.book-prose :deep(a:where(:not(.u-button, .u-card a))) {
  color: var(--primary-600);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.book-prose :deep(code) {
  padding: 0.1em 0.35em;
  border-radius: var(--shape-badge);
  corner-shape: var(--corner-badge);
  background: color-mix(in srgb, var(--primary-500) 9%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85em;
  overflow-wrap: anywhere;
}
.book-prose :deep(pre) {
  margin: 0 0 1.25rem;
  padding: 0.9rem 1rem;
  font-size: 0.8rem;
  line-height: 1.6;
}
.book-prose :deep(pre code) {
  padding: 0;
  background: none;
  font-size: inherit;
  overflow-wrap: normal;
}

/* A table on its charm: no rules between columns. */
.book-prose :deep(.table-wrap) {
  margin: 0 0 1.5rem;
  padding: 0.35rem 0.85rem;
}
.book-prose :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  line-height: 1.6;
}
.book-prose :deep(th) {
  padding: 0.5rem 0.75rem 0.5rem 0;
  border-bottom: 1px solid color-mix(in srgb, currentColor 30%, transparent);
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  text-align: left;
  text-transform: uppercase;
}
.book-prose :deep(td) {
  padding: 0.5rem 0.75rem 0.5rem 0;
  vertical-align: top;
  border-bottom: 1px solid color-mix(in srgb, currentColor 10%, transparent);
}
/* `anywhere` lets a column shrink to one character; `break-word` only breaks a
   name that cannot fit, so a column keeps the width of its longest name. */
.book-prose :deep(td code),
.book-prose :deep(th code) {
  overflow-wrap: break-word;
}
.book-prose :deep(tr:last-child td) {
  border-bottom: 0;
}

/* A note: a charm in the margin of the page. */
.book-prose :deep(.note) {
  margin: 1.5rem 0;
  padding: 0.9rem 1.1rem;
  font-size: 0.9rem;
  line-height: 1.7;
}
.book-prose :deep(.note > :last-child) {
  margin-bottom: 0;
}
.book-prose :deep(.note-title) {
  display: block;
  margin-bottom: 0.25rem;
  font-family: var(--font-sans);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--primary-600);
}

.book-foot {
  display: grid;
  gap: 0.75rem;
  margin-top: 3.5rem;
  padding-top: 1.25rem;
  border-top: 1px dashed var(--charm-stitch);
  font-family: var(--font-serif);
  font-size: 0.95rem;
}
.book-foot a {
  display: block;
  padding: 0.6rem 0.9rem;
  text-decoration: none;
}
.book-foot .kicker {
  display: flex;
  opacity: 0.8;
}
.book-folio {
  justify-self: center;
  align-self: center;
}
.book-next {
  text-align: right;
}
.book-next .kicker {
  justify-content: flex-end;
}
@media (min-width: 40rem) {
  .book-foot {
    grid-template-columns: 1fr auto 1fr;
  }
  .book-folio {
    grid-column: 2;
  }
  .book-next {
    grid-column: 3;
  }
}
</style>

<style>
/* Dark mode: the class is on <html>, outside this component's scope. */
.dark .book-page {
  color: var(--color-stone-200);
}
.dark .book-prose a:where(:not(.u-button, .u-card a)) {
  color: var(--primary-400);
}
.dark .book-chapter {
  color: var(--primary-400);
}
.dark .book-prose .note-title {
  color: var(--primary-400);
}
</style>
