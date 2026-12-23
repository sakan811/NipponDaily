<template>
  <div class="charm charm--tile p-4">
    <p
      data-testid="progress-day"
      class="text-sm text-stone-700 dark:text-stone-300"
    >
      {{ daySummary(shownDay) }}
    </p>
    <template v-if="days.length">
      <!-- One control as wide as the chart, not a target per bar: a bar is
           narrower than a finger. -->
      <div
        data-testid="progress-chart"
        role="slider"
        tabindex="0"
        :aria-label="`Daily answers for the last ${PROGRESS_DAYS} days`"
        aria-valuemin="1"
        :aria-valuemax="days.length"
        :aria-valuenow="shownDay + 1"
        :aria-valuetext="daySummary(shownDay)"
        class="mt-2 flex h-28 touch-pan-y items-stretch cursor-pointer border-b border-stone-400 dark:border-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
        @pointerdown="onPress"
        @pointermove="onMove"
        @click="onTap"
        @pointerleave="onLeave"
        @keydown="onChartKey"
      >
        <span
          v-for="(day, i) in days"
          :key="day.label"
          class="flex min-w-0 flex-1 items-end px-px"
          :class="pointed === i && 'bg-stone-500/15'"
        >
          <span
            class="block w-full rounded-t bg-primary-500"
            :style="{ height: day.height }"
          />
        </span>
      </div>
      <div
        aria-hidden="true"
        class="mt-1 flex justify-between text-xs text-stone-600 dark:text-stone-400"
      >
        <span>{{ days[0]!.label }}</span><span>Today</span>
      </div>
    </template>
    <details v-if="studied.length" class="mt-2 text-sm">
      <summary class="cursor-pointer touch:py-3 underline">
        Show the numbers
      </summary>
      <table
        class="mt-2 w-full border-collapse tabular-nums"
        data-testid="progress-days"
      >
        <thead>
          <tr class="text-left text-xs">
            <th scope="col" class="py-1">Day</th>
            <th scope="col" class="py-1 text-right">Answers</th>
            <th scope="col" class="py-1 text-right">Remembered</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="day in studied"
            :key="day.label"
            class="border-t border-stone-300/70 dark:border-stone-700/70"
          >
            <th scope="row" class="py-1 text-left font-normal">
              {{ day.label }}
            </th>
            <td class="py-1 text-right">{{ day.answers }}</td>
            <td class="py-1 text-right">{{ day.knew }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { answersText, dayLabel, share } from "../utils/progress";
import { PROGRESS_DAYS } from "~~/shared/limits";
import type { ProgressPayload } from "~~/types/index";

/** The answers of each of the last days, as bars and as a table. */
const props = defineProps<{ days: ProgressPayload["days"] }>();

const days = computed(() => {
  const most = Math.max(1, ...props.days.map((d) => d.answers));
  return props.days.map((d) => ({
    label: dayLabel(d.date),
    answers: d.answers,
    knew: d.knew,
    height: share(d.answers, most),
  }));
});
const studied = computed(() =>
  days.value.filter((d) => d.answers > 0).reverse(),
);

const daySummary = (at: number) => {
  const entry = days.value[at];
  if (!entry) return `No answers in these ${PROGRESS_DAYS} days`;
  const label = at === days.value.length - 1 ? "Today" : entry.label;
  return `${label}: ${answersText(entry)}`;
};

/** How far a finger goes sideways before it is sliding, not tapping. */
const SLIDE_PX = 6;

/** The day picked on the chart, by pointer or key; today until then. */
const pointed = ref<number | null>(null);
const shownDay = computed(() => pointed.value ?? days.value.length - 1);
const point = (at: number) => {
  pointed.value = Math.min(days.value.length - 1, Math.max(0, at));
};
const pointAt = (event: MouseEvent) => {
  const { left, width } = (
    event.currentTarget as HTMLElement
  ).getBoundingClientRect();
  if (width)
    point(Math.floor(((event.clientX - left) / width) * days.value.length));
};
/** A finger may be here only to scroll the page, so it picks a day by a tap or
 *  by sliding more sideways than down; a mouse picks as it moves. */
const press = { x: 0, y: 0, slides: false };
const onPress = (event: PointerEvent) => {
  if (event.pointerType !== "touch") return pointAt(event);
  Object.assign(press, { x: event.clientX, y: event.clientY, slides: false });
};
const onMove = (event: PointerEvent) => {
  if (event.pointerType === "touch" && !press.slides) {
    const across = Math.abs(event.clientX - press.x);
    press.slides =
      across > SLIDE_PX && across > Math.abs(event.clientY - press.y);
    if (!press.slides) return;
  }
  pointAt(event);
};
/** A press made by a script or a screen reader has no place on the chart. */
const onTap = (event: MouseEvent) => {
  if (event.detail) pointAt(event);
};
/** A mouse that leaves gives today back; a lifted finger keeps its day. */
const onLeave = (event: PointerEvent) => {
  if (event.pointerType === "mouse") pointed.value = null;
};
const onChartKey = (event: KeyboardEvent) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const keys: Record<string, number> = {
    ArrowLeft: shownDay.value - 1,
    ArrowDown: shownDay.value - 1,
    ArrowRight: shownDay.value + 1,
    ArrowUp: shownDay.value + 1,
    Home: 0,
    End: days.value.length - 1,
  };
  const at = keys[event.key];
  if (at === undefined) return;
  event.preventDefault();
  point(at);
};
</script>
