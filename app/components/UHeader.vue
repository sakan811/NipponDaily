<template>
  <!-- The top row scrolls away (a negative sticky offset, so nothing shifts) and
       the bar stays. The header is a size container in rem, so larger text
       rearranges the bar as a narrower screen would. -->
  <header
    class="u-header @container/header sticky top-[calc(-1*var(--header-top))] z-40 w-full bg-(--canvas)"
    :data-open="open || undefined"
  >
    <div
      v-if="$slots.top"
      class="header-top mx-auto page-gutter max-w-6xl h-(--header-top) overflow-hidden"
    >
      <slot name="top" />
    </div>
    <div
      class="header-bar relative mx-auto page-gutter max-w-6xl min-h-16 flex items-center justify-between"
    >
      <!-- Left side (Logo & Brand) -->
      <div class="flex items-center">
        <slot name="left" />
      </div>

      <!-- Right side actions & Hamburger Menu -->
      <div class="header-right flex items-center">
        <slot name="right" />
        <button
          v-if="$slots.body"
          ref="toggle"
          type="button"
          :aria-label="open ? 'Close menu' : 'Open menu'"
          :aria-expanded="open"
          class="@3xl/header:hidden inline-flex min-h-11 min-w-11 items-center justify-center p-2 season-chip text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-900 transition-colors"
          @click="toggleMenu"
          @focusout="onFocusout"
        >
          <UIcon
            :name="open ? 'i-heroicons-x-mark' : 'i-heroicons-bars-3'"
            class="w-5 h-5"
          />
        </button>
      </div>
    </div>

    <div class="rule-double" />

    <!-- Mobile Drawer Panel -->
    <transition
      enter-active-class="transition ease-out duration-150 motion-reduce:transition-none"
      enter-from-class="opacity-0 -translate-y-4"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition ease-in duration-100 motion-reduce:transition-none"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-4"
    >
      <div
        v-if="open && $slots.body"
        ref="panel"
        data-testid="header-menu"
        class="@3xl/header:hidden bg-(--canvas) page-gutter pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 shadow-lg max-h-[calc(100dvh-var(--header-top)-var(--header-height))] overflow-y-auto"
        @focusout="onFocusout"
      >
        <slot name="body" />
      </div>
    </transition>
  </header>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    open?: boolean;
  }>(),
  {
    open: false,
  },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
}>();

const toggleMenu = () => {
  emit("update:open", !props.open);
};

/** Esc closes the menu, as it does the season and music panels (useDropdown),
 *  and puts focus back on the button that opened it. */
const toggle = ref<HTMLButtonElement | null>(null);
const closeOnEscape = (event: KeyboardEvent) => {
  if (event.key !== "Escape" || !props.open) return;
  emit("update:open", false);
  toggle.value?.focus();
};

/** A click anywhere else, or focus moving on by the keyboard, closes it too, so
 *  it never stays open under the season or the music panel. It closes on the
 *  click and not on the press: the page moves up as the menu goes, and the
 *  press would then land on something else. */
const panel = ref<HTMLElement | null>(null);
let pressing = false;
const leaves = (target: EventTarget | null) =>
  props.open &&
  target instanceof Node &&
  !toggle.value?.contains(target) &&
  !panel.value?.contains(target);
const onFocusout = (event: FocusEvent) => {
  if (!pressing && leaves(event.relatedTarget)) emit("update:open", false);
};
const onPress = () => (pressing = true);
const onRelease = (event: Event) => {
  pressing = false;
  if (event.type === "click" && leaves(event.target))
    emit("update:open", false);
};
const LISTENERS = [
  ["keydown", closeOnEscape],
  ["keydown", onRelease],
  ["pointerdown", onPress],
  ["click", onRelease],
] as const;
onMounted(() => {
  for (const [name, listener] of LISTENERS)
    document.addEventListener(name, listener as EventListener, true);
});
onUnmounted(() => {
  for (const [name, listener] of LISTENERS)
    document.removeEventListener(name, listener as EventListener, true);
});
</script>
