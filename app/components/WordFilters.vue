<template>
  <form
    ref="form"
    class="space-y-3"
    role="search"
    aria-label="Search and filter the words"
    @submit.prevent="applySearch"
    @keydown.esc="closePanel"
  >
    <div class="flex flex-wrap items-stretch gap-3">
      <div
        class="flex basis-full min-w-0 sm:min-w-[16rem] sm:basis-0 sm:flex-1"
      >
        <SearchField
          id="word-filter-q"
          ref="search"
          v-model="text"
          label="Search words"
          testid="explore-search"
          placeholder="Word, reading or meaning"
          @update:model-value="onType"
        />
      </div>
      <button
        type="button"
        data-testid="filter-toggle"
        :aria-expanded="open"
        aria-controls="word-filters"
        class="season-chip season-card flex min-w-0 flex-1 items-center justify-center gap-2 px-3 py-1.5 text-sm tap-target sm:hidden"
        @click="open = !open"
      >
        <UIcon
          :name="open ? 'i-heroicons-minus' : 'i-heroicons-plus'"
          class="h-4 w-4"
        />
        {{ label }}
        <span
          v-if="activeCount"
          data-testid="filter-count"
          class="text-xs text-primary-600 dark:text-primary-400"
          >{{ activeCount }} active</span
        >
      </button>
      <div class="flex min-w-[9.5rem] flex-1 sm:w-48 sm:flex-none">
        <label for="explore-sort" class="sr-only">Sort by</label>
        <select
          id="explore-sort"
          data-testid="explore-sort"
          aria-describedby="explore-sort-help"
          :value="sort"
          class="min-h-11 w-full px-3 py-2 text-base text-stone-900 dark:text-white"
          :class="FIELD_CLASS"
          @change="onSortChange"
        >
          <option v-for="id in sortIds" :key="id" :value="id">
            {{ EXPLORE_SORTS[id].label }}
          </option>
        </select>
        <p id="explore-sort-help" class="sr-only">
          {{ EXPLORE_SORTS[sort].description }}
        </p>
      </div>
    </div>

    <div id="word-filters" :class="open ? 'block' : 'hidden sm:block'">
      <div
        class="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter groups"
        data-testid="facet-tabs"
      >
        <template v-for="t in tabs" :key="t.key">
          <button
            type="button"
            :data-testid="`facet-tab-${t.key}`"
            :aria-expanded="openKey === t.key"
            :aria-controls="`facet-panel-${t.key}`"
            :class="[chip(openKey === t.key || !!t.picked, false), 'order-1']"
            @click="openKey = openKey === t.key ? null : t.key"
          >
            {{ t.label }}
            <span v-if="t.picked" :class="COUNT_CLASS"
              >{{ t.picked }}<span class="sr-only">{{ " chosen" }}</span></span
            >
            <UIcon
              :name="
                openKey === t.key
                  ? 'i-heroicons-chevron-up'
                  : 'i-heroicons-chevron-down'
              "
              class="h-3.5 w-3.5"
              aria-hidden="true"
            />
          </button>

          <fieldset
            v-if="t.group"
            v-show="openKey === t.key"
            :id="`facet-panel-${t.key}`"
            class="charm charm--tile order-2 w-full min-w-0 basis-full space-y-2 p-3.5"
          >
            <legend class="sr-only">
              {{ t.group.legend }}
            </legend>
            <div
              class="flex flex-wrap gap-2"
              :data-testid="`facet-${t.group.key}`"
            >
              <button
                v-for="o in t.group.options"
                :key="o.value"
                type="button"
                :aria-pressed="chosen(t.group.key, o.value)"
                :disabled="!o.count && !chosen(t.group.key, o.value)"
                :class="chip(chosen(t.group.key, o.value), !o.count)"
                @click="toggle(t.group.key, o.value)"
              >
                <span
                  v-if="o.dot"
                  :class="['inline-block h-2 w-2 rounded-full', o.dot]"
                  aria-hidden="true"
                />
                {{ o.label }}
                <span :class="COUNT_CLASS"
                  >{{ o.count
                  }}<span class="sr-only">{{
                    ` ${wordNoun(o.count)}`
                  }}</span></span
                >
              </button>
            </div>
            <HintList
              v-if="explained(t.group).length"
              :testid="`facet-explain-${t.group.key}`"
              class="max-w-md"
              :items="explained(t.group)"
            />
          </fieldset>

          <fieldset
            v-else
            v-show="openKey === 'match'"
            id="facet-panel-match"
            class="charm charm--tile order-2 w-full min-w-0 basis-full space-y-2 p-3.5"
          >
            <legend class="sr-only">When you pick several</legend>
            <div
              class="flex flex-wrap items-center gap-x-4 gap-y-2"
              data-testid="facet-match"
            >
              <div class="flex gap-2">
                <button
                  v-for="m in MATCH_OPTIONS"
                  :key="m.value"
                  type="button"
                  :data-testid="`match-${m.value}`"
                  :aria-pressed="matchMode === m.value"
                  :class="chip(matchMode === m.value, false)"
                  @click="setMatch(m.value)"
                >
                  {{ m.label }}
                </button>
              </div>
              <p class="text-xs text-stone-600 dark:text-stone-400 max-w-md">
                {{ matchHelp }}
              </p>
            </div>
          </fieldset>
        </template>
      </div>
    </div>

    <ul
      v-if="chips.length"
      ref="chipList"
      aria-label="Active filters"
      data-testid="active-filters"
      class="flex flex-wrap items-center gap-2"
    >
      <li v-for="c in chips" :key="c.id">
        <button
          type="button"
          :data-testid="c.testid"
          :aria-label="`Remove the filter ${c.aria}`"
          :class="[chip(true, false), 'min-h-9']"
          @click="removeChip(c)"
        >
          {{ c.label }}
          <UIcon
            name="i-heroicons-x-mark"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          />
        </button>
      </li>
      <li>
        <ClearFiltersButton data-testid="explore-clear" @click="clear" />
      </li>
    </ul>
  </form>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import ClearFiltersButton from "./ClearFiltersButton.vue";
import HintList from "./HintList.vue";
import SearchField from "./SearchField.vue";
import { FIELD_CLASS, chipClass as chip } from "../utils/chip";
import { PITCH_TYPES, PITCH_UNSTATED } from "../utils/pitch";
import type { PitchType } from "../utils/pitch";
import { STRATUM_DOT } from "../utils/stratum";
import { activeFilterKeys } from "~~/shared/explore-query";
import { wordNoun } from "~~/shared/count";
import {
  EXPLORE_SORTS,
  FREQUENCY_GROUPS,
  POS_GROUPS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
  effectiveSort,
  keptSort,
  sortIdsFor,
} from "~~/shared/word-labels";
import type {
  ExploreFacets,
  ExploreFilters,
  ExploreMatch,
  ExploreSort,
  FrequencyGroup,
  PosGroup,
  StratumKey,
  WordProcess,
} from "~~/types/index";

/**
 * The search tool of Explore: search text and the order on one row, one button
 * per facet group (one group open at a time, its panel right after its button)
 * and whether several choices mean "any" or "all", then the active filters as
 * chips that each remove themselves. On a phone the facet buttons fold behind
 * one toggle; the search never folds. It owns no data: the page holds the
 * filters, passes the facet counts it fetched, and writes the filters wherever
 * they live (the URL).
 */

/** The filters that hold several choices, and the ones a choice can be toggled in. */
type ListFilter =
  "level" | "stratum" | "process" | "pos" | "frequency" | "pitch";
const LIST_FILTERS: ListFilter[] = [
  "level",
  "stratum",
  "process",
  "pos",
  "frequency",
  "pitch",
];

const props = withDefaults(
  defineProps<{
    modelValue: ExploreFilters;
    facets?: ExploreFacets;
    /** The phone toggle's words. */
    label?: string;
    /** Start with the facet buttons unfolded on a phone too. */
    startOpen?: boolean;
  }>(),
  { label: "Filters", facets: undefined },
);
const emit = defineEmits<{
  "update:modelValue": [filters: ExploreFilters];
}>();

const MATCH_OPTIONS: { value: ExploreMatch; label: string }[] = [
  { value: "any", label: "Any of them" },
  { value: "all", label: "All of them" },
];

/** The filters without empty values, and without a sort that is only the default. */
const clean = (f: ExploreFilters): ExploreFilters =>
  Object.fromEntries(
    Object.entries(f).filter(([k, v]) =>
      k === "sort"
        ? keptSort(f.q, f.sort) !== undefined
        : v !== undefined && v !== "" && !(Array.isArray(v) && !v.length),
    ),
  );

/** The count beside a chip's label; utility classes so dark mode applies. */
const COUNT_CLASS = "text-xs tabular-nums text-stone-600 dark:text-stone-400";

const set = (next: ExploreFilters): void => {
  emit("update:modelValue", clean(next));
};

const form = ref<HTMLFormElement | null>(null);
const search = ref<{ focus: () => void } | null>(null);
const chipList = ref<HTMLElement | null>(null);

const text = ref(props.modelValue.q ?? "");
// A page that changes the filters itself (clearing them, following the URL)
// brings the search box with it.
watch(
  () => props.modelValue.q,
  (q) => {
    if ((q ?? "") !== text.value.trim()) text.value = q ?? "";
  },
);

/** The order of the list; the default for this text when the filters name none. */
const sort = computed<ExploreSort>(() => effectiveSort(props.modelValue));
/** "Best match" is offered only once there is text to match. */
const sortIds = computed(() => sortIdsFor(!!props.modelValue.q));
// The sort orders the list, it does not narrow it, so it is not counted as a filter.
/** The search box is its own control, so only the chosen facets count here. */
const activeCount = computed(
  () => activeFilterKeys(props.modelValue).filter((key) => key !== "q").length,
);
const open = ref(props.startOpen);
const matchMode = computed<ExploreMatch>(() => props.modelValue.match ?? "any");
const matchHelp = computed(() =>
  matchMode.value === "all"
    ? "A word must carry every process, part of speech and accent pattern you picked. A word has one level, one layer and one frequency group, so those still match any."
    : "A word needs at least one of the options picked in a group. Different groups always narrow together.",
);

const layer = (key: StratumKey) =>
  key === "unstated" ? STRATUM_UNSTATED : WORD_STRATA[key];

/** The words a choice goes by, with or without the facet counts. */
const labelOf = (key: ListFilter, value: string): string => {
  switch (key) {
    case "level":
      return value;
    case "stratum": {
      const l = layer(value as StratumKey);
      return `${l.native} ${l.label}`;
    }
    case "process":
      return WORD_PROCESSES[value as WordProcess].label;
    case "pos":
      return POS_GROUPS[value as PosGroup].label;
    case "frequency":
      return FREQUENCY_GROUPS[value as FrequencyGroup].label;
    case "pitch":
      return (
        value === "unstated" ? PITCH_UNSTATED : PITCH_TYPES[value as PitchType]
      ).label;
  }
};

const chosen = (key: ListFilter, value: string): boolean =>
  (props.modelValue[key] as readonly string[] | undefined)?.includes(value) ??
  false;

interface FacetOption {
  value: string;
  count: number;
  label: string;
  title?: string;
  dot?: string;
}

interface Group {
  key: ListFilter;
  legend: string;
  tab: string;
  options: FacetOption[];
}

/** One group of chips: its filter, its heading, and the options with counts. */
const groups = computed<Group[]>(() => {
  const f = props.facets;
  const options = <K extends ListFilter>(
    key: K,
    list: readonly { value: string; count: number }[] = [],
    more: (value: string) => Partial<FacetOption> = () => ({}),
  ): FacetOption[] =>
    list.map((o) => ({ ...o, label: labelOf(key, o.value), ...more(o.value) }));
  return [
    {
      key: "level",
      legend: "JLPT level",
      tab: "Level",
      options: options("level", f?.level),
    },
    {
      key: "stratum",
      legend: "Layer of the vocabulary",
      tab: "Layer",
      options: options("stratum", f?.stratum, (v) => ({
        title: layer(v as StratumKey).description,
        dot: STRATUM_DOT[v as StratumKey],
      })),
    },
    {
      key: "process",
      legend: "Process",
      tab: "Process",
      options: options("process", f?.process, (v) => ({
        title: WORD_PROCESSES[v as WordProcess].description,
      })),
    },
    {
      key: "pos",
      legend: "Part of speech",
      tab: "Part of speech",
      options: options("pos", f?.pos, (v) => ({
        title: POS_GROUPS[v as PosGroup].description,
      })),
    },
    {
      key: "frequency",
      legend: "How common (JMdict)",
      tab: "How common",
      options: options("frequency", f?.frequency, (v) => ({
        title: FREQUENCY_GROUPS[v as FrequencyGroup].description,
      })),
    },
    {
      key: "pitch",
      legend: "Pitch accent",
      tab: "Pitch",
      options: options("pitch", f?.pitch, (v) => ({
        title: (v === "unstated" ? PITCH_UNSTATED : PITCH_TYPES[v as PitchType])
          .hint,
      })),
    },
  ];
});

/**
 * The explanations shown as text under a group: those of the picked options,
 * and of the disabled ones (no word has them), so nothing needs a hover.
 */
const explained = (g: Group) =>
  g.options
    .filter((o) => o.title && (chosen(g.key, o.value) || !o.count))
    .map((o) => ({ label: o.label, text: o.title ?? "" }));

const openKey = ref<string | null>(null);

/** The buttons of the compact form, each with how many choices it holds. The
 *  "match" button has no group: its panel says how several choices combine. */
const tabs = computed(() => [
  ...groups.value.map((g) => ({
    key: g.key as string,
    label: g.tab,
    picked: (props.modelValue[g.key] as readonly string[] | undefined)?.length,
    group: g as Group | undefined,
  })),
  {
    key: "match",
    label: matchMode.value === "all" ? "Match: all" : "Match: any",
    picked: 0,
    group: undefined as Group | undefined,
  },
]);

/** Escape folds the open group and returns to its button. */
const closePanel = (event: Event): void => {
  const key = openKey.value;
  if (!key) return;
  event.preventDefault();
  openKey.value = null;
  void nextTick(() =>
    form.value
      ?.querySelector<HTMLElement>(`[data-testid="facet-tab-${key}"]`)
      ?.focus(),
  );
};

/** Adds `value` to a filter's choices, or removes it if it is already there. */
function toggle(key: ListFilter, value: string): void {
  const now = (props.modelValue[key] as string[] | undefined) ?? [];
  set({
    ...props.modelValue,
    [key]: now.includes(value)
      ? now.filter((v) => v !== value)
      : [...now, value],
  });
}

const setMatch = (match: ExploreMatch): void => {
  set({ ...props.modelValue, match: match === "all" ? "all" : undefined });
};

/** The default order is left out of the filters, so it is never written into the URL. */
const setSort = (value: string): void => {
  const next = sortIds.value.find((id) => id === value);
  set({ ...props.modelValue, sort: next });
};
const onSortChange = (event: Event): void => {
  setSort((event.target as HTMLSelectElement).value);
};

interface Chip {
  id: string;
  label: string;
  aria: string;
  testid?: string;
  /** The filters once this one is removed. */
  next: ExploreFilters;
}

/** What is narrowing the list, one chip per choice, so a reader sees why. */
const chips = computed<Chip[]>(() => {
  const f = props.modelValue;
  const out: Chip[] = [];
  if (f.q)
    out.push({
      id: "q",
      label: `“${f.q}”`,
      aria: `search “${f.q}”`,
      testid: "explore-clear-text",
      next: { ...f, q: undefined },
    });
  for (const key of LIST_FILTERS) {
    const have = (f[key] as string[] | undefined) ?? [];
    for (const value of have) {
      const group = groups.value.find((g) => g.key === key);
      const label = labelOf(key, value);
      out.push({
        id: `${key}:${value}`,
        label,
        aria: `${group?.legend}: ${label}`,
        next: { ...f, [key]: have.filter((v) => v !== value) },
      });
    }
  }
  if (f.part)
    out.push({
      id: "part",
      label: `Taken apart into ${f.part}`,
      aria: `taken apart into ${f.part}`,
      testid: "explore-clear-part",
      next: { ...f, part: undefined },
    });
  if (f.match === "all")
    out.push({
      id: "match",
      label: "Match: all",
      aria: "match all of them",
      next: { ...f, match: undefined },
    });
  return out;
});

const removeChip = (c: Chip): void => {
  if (c.id === "q") {
    clearTimeout(timer);
    text.value = "";
  }
  set(c.next);
  // The chip is gone, so keep the reader's place: the next chip, or the search.
  void nextTick(() => {
    const next = chipList.value?.querySelector<HTMLElement>("button");
    if (next) next.focus();
    else search.value?.focus();
  });
};

let timer: ReturnType<typeof setTimeout> | undefined;
const applySearch = (): void => {
  clearTimeout(timer);
  set({ ...props.modelValue, q: text.value.trim() || undefined });
};
const onType = (): void => {
  clearTimeout(timer);
  timer = setTimeout(applySearch, 250);
};
onBeforeUnmount(() => clearTimeout(timer));

const clear = (): void => {
  clearTimeout(timer);
  text.value = "";
  // The order is not a filter, so clearing the filters keeps it.
  set(props.modelValue.sort ? { sort: props.modelValue.sort } : {});
  // The button that was pressed goes with the filters; the search takes focus.
  void nextTick(() => search.value?.focus());
};

// The page's empty state offers the same reset, so it calls this rather than copy it.
defineExpose({ clear });
</script>
