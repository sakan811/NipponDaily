<template>
  <UHeader v-model:open="menuOpen">
    <template #top>
      <div
        class="min-h-8 flex items-center justify-between text-stone-600 dark:text-stone-400"
      >
        <span class="kicker"
          ><span class="season-glyph" aria-hidden="true" /> {{ dateline }}</span
        >
        <span class="hidden sm:inline"
          ><span class="kicker">Linguistic Data on JLPT Words</span></span
        >
      </div>
    </template>

    <template #left>
      <NuxtLink
        to="/"
        class="tap-row tap-target inline-flex items-center gap-2 text-lg min-[360px]:text-xl min-[400px]:gap-2.5 min-[400px]:text-2xl sm:text-3xl"
      >
        <span
          class="relative flex items-center justify-center w-[1.35em] h-[1.35em] rounded-full bg-primary-500/10 ring-1 ring-primary-500/30 shrink-0"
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
          class="font-serif font-bold text-[1em] leading-none text-stone-900 dark:text-white max-[359px]:sr-only"
          >NipponDaily</span
        >
      </NuxtLink>
    </template>

    <template #right>
      <div
        class="flex items-center gap-2 max-[15rem]:min-w-0 max-[15rem]:flex-wrap md:gap-3 lg:gap-4"
      >
        <nav
          aria-label="Main"
          class="hidden md:flex items-center gap-3 lg:gap-4 text-sm font-medium text-stone-600 dark:text-stone-300"
        >
          <NuxtLink
            v-for="link in NAV_SECTIONS"
            :key="link.to"
            :to="link.to"
            :class="inSection(route.path, link.to) && ACTIVE_CLASS"
            class="tap-row py-1 border-b-2 border-transparent hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >{{ link.label }}</NuxtLink
          >
        </nav>
        <div class="flex items-center gap-1 max-[15rem]:flex-wrap">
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
        class="flex flex-col text-base font-medium text-stone-700 dark:text-stone-200"
        aria-label="Main menu"
      >
        <NuxtLink
          v-for="link in NAV_SECTIONS"
          :key="link.to"
          :to="link.to"
          :class="inSection(route.path, link.to) && ACTIVE_CLASS"
          class="group flex items-start gap-3 py-2.5 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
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
import { ref, watch, onMounted } from "vue";
import { useRoute } from "#app";

import { NAV_SECTIONS, inSection } from "~~/shared/nav";

/** Marks the section the reader is in (its sub-pages too), so they can tell where they are. */
const ACTIVE_CLASS =
  "text-primary-600 dark:text-primary-400 border-primary-500!";

const menuOpen = ref(false);
const route = useRoute();
watch(
  () => route.path,
  () => {
    menuOpen.value = false;
  },
);

const dateline = ref("");

onMounted(() => {
  dateline.value = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
});
</script>
