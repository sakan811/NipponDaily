import { onMounted, onUnmounted, ref } from "vue";

/**
 * The open state of a header dropdown (the season and music buttons): bind
 * `container` to the element that holds the button and its panel (and
 * `@focusout` to `onFocusout`), and a click
 * anywhere outside it, focus leaving it or Esc closes the panel (Esc returns
 * focus to the button).
 */
export function useDropdown() {
  const isOpen = ref(false);
  const container = ref<HTMLElement | null>(null);

  const closeAndRefocus = () => {
    if (!isOpen.value) return;
    isOpen.value = false;
    container.value?.querySelector<HTMLElement>("button")?.focus();
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape") closeAndRefocus();
  };

  // Tabbing out of the container closes the panel; a click elsewhere is
  // handled by the click listener, so focus is not pulled back here.
  const handleFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (next && container.value && !container.value.contains(next)) {
      isOpen.value = false;
    }
  };

  const handleOutside = (event: Event) => {
    if (container.value && !container.value.contains(event.target as Node)) {
      isOpen.value = false;
    }
  };

  onMounted(() => {
    // A touch on plain text sends no click to the document in iOS Safari, so
    // the press itself counts; a click alone is what a screen reader sends.
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("click", handleOutside);
    document.addEventListener("keydown", handleKeydown);
  });
  onUnmounted(() => {
    document.removeEventListener("pointerdown", handleOutside);
    document.removeEventListener("click", handleOutside);
    document.removeEventListener("keydown", handleKeydown);
  });

  return { isOpen, container, onFocusout: handleFocusOut };
}
