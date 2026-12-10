<template>
  <div ref="container" class="relative" @focusout="onFocusout">
    <UButton
      color="gray"
      variant="ghost"
      class="season-button-trigger tap-target"
      :aria-label="triggerLabel"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <span class="season-glyph text-base leading-none" aria-hidden="true" />
    </UButton>

    <div
      v-if="isOpen"
      class="season-menu header-sheet mt-2 z-50 sm:w-56 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 season-box shadow-xl p-1.5"
      role="group"
      aria-label="Season"
    >
      <button
        v-for="id in SEASON_IDS"
        :key="id"
        type="button"
        :class="itemClasses(choice === id)"
        :aria-pressed="choice === id"
        :data-season-option="id"
        @click="pick(id)"
      >
        <span aria-hidden="true">{{ SEASONS[id].glyph.light }}</span>
        <span>{{ SEASONS[id].label }}</span>
      </button>
      <button
        type="button"
        :class="itemClasses(choice === null)"
        :aria-pressed="choice === null"
        data-season-option="auto"
        @click="pick(null)"
      >
        <span aria-hidden="true">🗓️</span>
        <span>Follow the season</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import { SEASON_IDS, SEASONS } from "~~/shared/seasons";
import type { SeasonId } from "~~/types/index";
import { useDropdown } from "../composables/useDropdown";
import { useSiteTheme } from "../composables/useSiteTheme";

const { choice, syncFromStorage, chooseSeason } = useSiteTheme();

const { isOpen, container, onFocusout } = useDropdown();

const triggerLabel = computed(
  () =>
    `Change season (${choice.value ? SEASONS[choice.value].label : "following the season"})`,
);

const itemClasses = (selected: boolean) =>
  [
    "tap-target w-full flex items-center gap-2 px-3 py-2 text-sm text-left rounded-md cursor-pointer transition-colors",
    selected
      ? "bg-primary-500/10 text-primary-600 dark:text-primary-400 font-medium"
      : "text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800",
  ].join(" ");

const pick = (season: SeasonId | null) => {
  chooseSeason(season);
  // The chosen button is about to leave the page: focus goes back to the
  // trigger first, so a keyboard or switch user does not start again from the top.
  container.value?.querySelector<HTMLElement>("button")?.focus();
  isOpen.value = false;
};

onMounted(syncFromStorage);
</script>
