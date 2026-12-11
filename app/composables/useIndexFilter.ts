import { computed, ref, watch, type Ref } from "vue";
import { useRoute, useRouter } from "#app";
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import { searchFor, type Search } from "~~/shared/search-text";

/** How many items of a long list show before "Show all": enough to see what
 *  the list is, few enough that a keyboard reaches what follows it. */
export const INDEX_CAP = 60;

/**
 * Find-as-you-type over an index already on the page. The text is the page's
 * own state and the address's `?q=`, so a filtered view is a link; nothing is
 * stored. `match` decides one item against the folded search.
 */
export function useIndexFilter<T>(
  items: Ref<T[] | null | undefined>,
  match: (item: T, search: Search) => boolean,
) {
  const route = useRoute();
  const router = useRouter();

  const initial = route.query.q;
  const query = ref(
    typeof initial === "string" ? initial.slice(0, MAX_QUERY_LENGTH) : "",
  );

  // The address follows the box (replace, so Back does not step through
  // keystrokes). Only in the browser: the server renders the address it got.
  watch(query, (text) => {
    const q = text.trim() || undefined;
    if (route.query.q === q) return;
    void router.replace({ query: { ...route.query, q } });
  });

  // The address leads too: a header link to the bare index, or Back, changes
  // `?q=` without touching the box, so the box follows it.
  watch(
    () => route.query.q,
    (q) => {
      const text = typeof q === "string" ? q.slice(0, MAX_QUERY_LENGTH) : "";
      if (text !== query.value.trim()) query.value = text;
    },
  );

  const search = computed(() => searchFor(query.value));
  const active = computed(() => search.value.text !== "");
  const filtered = computed<T[]>(() => {
    const all = items.value ?? [];
    return active.value ? all.filter((i) => match(i, search.value)) : all;
  });

  return { query, active, filtered, clear: () => (query.value = "") };
}

/** Which long lists a reader has opened in place. Page state only. */
export function useShowAll(cap = INDEX_CAP) {
  const opened = ref<string[]>([]);
  const isOpen = (key: string) => opened.value.includes(key);
  return {
    cap,
    isOpen,
    toggle: (key: string) => {
      opened.value = isOpen(key)
        ? opened.value.filter((k) => k !== key)
        : [...opened.value, key];
    },
    /** The part of `list` to show: all of it once opened, else the first `cap`. */
    shown: <I>(key: string, list: I[]): I[] =>
      isOpen(key) ? list : list.slice(0, cap),
  };
}
