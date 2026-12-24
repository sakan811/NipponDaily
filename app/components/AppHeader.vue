<template>
  <UHeader v-model:open="menuOpen">
    <template #top>
      <div
        class="h-full flex items-center justify-between whitespace-nowrap text-stone-600 dark:text-stone-400"
      >
        <span class="kicker leading-none"
          ><span class="season-glyph" aria-hidden="true" /> {{ dateline }}</span
        >
        <span class="hidden sm:flex"
          ><span class="kicker leading-none"
            ><span lang="ja" class="font-serif font-normal tracking-widest"
              >学業成就</span
            >
            · Linguistic Data on JLPT Words</span
          ></span
        >
      </div>
    </template>

    <template #left>
      <NuxtLink
        to="/"
        class="tap-row tap-target inline-flex items-center gap-2 text-lg @min-[24rem]/header:text-xl @min-[26rem]/header:text-2xl sm:gap-2.5 @2xl/header:text-3xl"
      >
        <span
          class="charm charm--tile flex items-center justify-center w-[1.5em] h-[1.5em] shrink-0"
        >
          <img
            src="/light/favicon-32x32.png"
            alt=""
            width="32"
            height="32"
            decoding="async"
            class="w-[0.8em] h-[0.8em] dark:hidden rounded-full"
          />
          <img
            src="/dark/favicon-32x32.png"
            alt=""
            width="32"
            height="32"
            loading="lazy"
            decoding="async"
            class="w-[0.8em] h-[0.8em] hidden dark:block rounded-full"
          />
        </span>
        <span
          class="font-serif font-bold text-[1em] leading-none text-stone-900 dark:text-white @max-[22rem]/header:sr-only"
          >NipponDaily</span
        >
      </NuxtLink>
    </template>

    <template #right>
      <div class="header-right flex items-center gap-2 lg:gap-4">
        <nav
          aria-label="Main"
          class="hidden @3xl/header:flex items-center gap-3 lg:gap-4 text-sm font-medium text-stone-600 dark:text-stone-300"
        >
          <NuxtLink
            v-for="link in NAV_SECTIONS"
            :key="link.to"
            :to="link.to"
            :aria-current="currentIn(link.to)"
            :class="inSection(route.path, link.to) && ACTIVE_CLASS"
            class="tap-row season-chip -mx-1.5 px-1.5 py-1 border border-transparent hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >{{ link.label }}</NuxtLink
          >
        </nav>
        <div class="header-controls flex items-center">
          <!-- On a phone the menu holds it. -->
          <NuxtLink
            v-if="reviewsOn"
            :to="PROGRESS_PATH"
            aria-label="Your progress"
            data-testid="progress-button"
            :class="route.path === PROGRESS_PATH && ACTIVE_CLASS"
            class="tap-target season-chip hidden @3xl/header:inline-flex items-center justify-center border border-transparent p-1.5 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
          >
            <UIcon name="i-heroicons-user" class="h-5 w-5" />
          </NuxtLink>
          <BgmControl />
          <SeasonButton />
          <UColorModeButton
            class="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
          />
        </div>
      </div>
    </template>

    <template #body>
      <nav
        class="charm charm--tile flex flex-col p-2 text-base font-medium text-stone-700 dark:text-stone-200"
        aria-label="Main menu"
      >
        <NuxtLink
          v-for="link in menuLinks"
          :key="link.to"
          :to="link.to"
          :aria-current="currentIn(link.to)"
          :class="
            inSection(route.path, link.to) &&
            'text-primary-600 dark:text-primary-400 bg-primary-500/8'
          "
          class="group flex items-start gap-3 px-2 py-2.5 season-chip hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
          @click="menuOpen = false"
        >
          <UIcon
            :name="link.icon"
            class="w-5 h-5 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span class="flex flex-col">
            <span>{{ link.label }}</span>
            <span
              class="text-sm font-normal text-stone-600 dark:text-stone-400"
              >{{ link.summary }}</span
            >
          </span>
        </NuxtLink>
      </nav>
    </template>
  </UHeader>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from "vue";
import { preloadRouteComponents, useRoute } from "#app";

import { useNewDay } from "../composables/useNewDay";
import { useReviewsOn } from "../composables/useReviews";
import {
  NAV_SECTIONS,
  PROGRESS_PATH,
  inSection,
  type NavSection,
} from "~~/shared/nav";

/** Marks the section the reader is in (its sub-pages too), so they can tell where they are. */
const ACTIVE_CLASS =
  "text-primary-600 dark:text-primary-400 border-primary-500! bg-primary-500/8";

/** The same for a screen reader: `page` on the section itself, `true` below it. */
const currentIn = (to: string) =>
  route.path === to ? "page" : inSection(route.path, to) ? "true" : undefined;

const reviewsOn = useReviewsOn();
/** The phone menu's links: the sections and, where there are reviews, what they
 *  add up to. */
const menuLinks = computed<readonly NavSection[]>(() =>
  reviewsOn.value
    ? [
        ...NAV_SECTIONS,
        {
          to: PROGRESS_PATH,
          label: "Your progress",
          summary: "What is left today, and what your reviews add up to.",
          icon: "i-heroicons-user",
        },
      ]
    : NAV_SECTIONS,
);

const menuOpen = ref(false);
const route = useRoute();
watch(
  () => route.path,
  () => {
    menuOpen.value = false;
  },
);

// The menu's pages load while the reader chooses, not after the tap.
watch(menuOpen, (open) => {
  if (open) for (const { to } of NAV_SECTIONS) void preloadRouteComponents(to);
});

const dateline = ref("");

/** Japan's date, like the word, the season and the footer year. */
const writeDateline = () => {
  dateline.value = new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Tokyo",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};
onMounted(writeDateline);
useNewDay(writeDateline);
</script>
