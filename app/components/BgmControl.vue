<template>
  <div v-if="available" ref="container" class="relative" @focusout="onFocusout">
    <UButton
      :color="enabled ? 'primary' : 'gray'"
      variant="ghost"
      :class="[
        'bgm-button-trigger tap-target max-[359px]:px-2',
        invite && 'bgm-invite',
        enabled && 'bgm-playing',
      ]"
      :aria-label="`${seasonLabel} music, ${enabled ? 'playing' : 'off'}`"
      aria-haspopup="true"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <UIcon
        :name="
          enabled
            ? 'i-heroicons-musical-note'
            : 'i-heroicons-musical-note-slash'
        "
        class="w-4 h-4"
      />
    </UButton>

    <div
      v-if="isOpen"
      class="bgm-menu header-sheet mt-2 z-50 sm:w-64 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 season-box shadow-xl p-3"
      role="group"
      :aria-label="`${seasonLabel} music`"
    >
      <button
        type="button"
        role="switch"
        :aria-checked="enabled"
        data-bgm-toggle
        class="tap-target w-full flex items-center justify-between gap-3 px-2 py-2 text-sm text-left rounded-md cursor-pointer transition-colors text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        @click="toggle"
      >
        <span class="font-medium">{{
          enabled ? `${seasonLabel} music` : `Play ${seasonLabel} music`
        }}</span>
        <span
          :class="[
            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none',
            enabled ? 'bg-primary-500' : 'bg-stone-500',
          ]"
          aria-hidden="true"
        >
          <span
            :class="[
              'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none',
              enabled ? 'translate-x-5.5' : 'translate-x-0.5',
            ]"
          />
        </span>
      </button>

      <div class="mt-2 flex items-center gap-2.5">
        <UIcon
          name="i-heroicons-speaker-x-mark"
          class="w-4 h-4 text-stone-600 dark:text-stone-400"
        />
        <input
          type="range"
          :min="BGM_VOLUME_MIN"
          :max="BGM_VOLUME_MAX"
          step="1"
          :value="volume"
          data-bgm-volume
          class="bgm-slider min-w-0 flex-1 h-8 cursor-pointer accent-primary-500"
          aria-label="Music volume"
          :aria-valuetext="`${volume}%`"
          @input="setVolume(Number(($event.target as HTMLInputElement).value))"
        />
        <UIcon
          name="i-heroicons-speaker-wave"
          class="w-4 h-4 text-stone-600 dark:text-stone-400"
        />
        <span
          class="w-9 text-right text-xs tabular-nums text-stone-600 dark:text-stone-400"
          aria-hidden="true"
          >{{ volume }}%</span
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { BGM_VOLUME_MAX, BGM_VOLUME_MIN } from "~~/shared/audio";
import { seasonName } from "~~/shared/seasons";
import { useBgm } from "../composables/useBgm";
import { useDropdown } from "../composables/useDropdown";

const { enabled, volume, available, activeSeason, toggle, setVolume } =
  useBgm();

const { isOpen, container, onFocusout } = useDropdown();

// A soft ring on the button until the reader has looked at the music once this
// visit. Never starts sound by itself, and stops for reduced motion (CSS).
const seen = ref(false);
const invite = computed(() => !enabled.value && !seen.value && !isOpen.value);
watch(isOpen, (open) => {
  if (open) seen.value = true;
});

// "Autumn (koyo)" -> "Autumn": the romanised name is too long for the panel.
const seasonLabel = computed(() =>
  activeSeason.value ? seasonName(activeSeason.value) : "Season",
);
</script>
