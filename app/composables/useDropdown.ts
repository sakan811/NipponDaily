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

  const handleClickOutside = (event: MouseEvent) => {
    if (container.value && !container.value.contains(event.target as Node)) {
      isOpen.value = false;
    }
  };

  onMounted(() => {
    document.addEventListener("click", handleClickOutside);
    document.addEventListener("keydown", handleKeydown);
  });
  onUnmounted(() => {
    document.removeEventListener("click", handleClickOutside);
    document.removeEventListener("keydown", handleKeydown);
  });

  return { isOpen, container, onFocusout: handleFocusOut };
}
