<template>
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    focusable="false"
    data-testid="hanamaru"
    class="hanamaru h-20 w-20 shrink-0 text-primary-600 dark:text-primary-400"
    fill="none"
    stroke="currentColor"
    stroke-width="5"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path pathLength="1" :d="SPIRAL" />
    <path pathLength="1" class="hanamaru__petals" :d="PETALS" />
  </svg>
</template>

<script setup lang="ts">
/**
 * The flower a teacher in Japan draws around good work: a spiral, then its
 * petals, drawn once as it appears. A flourish: the words beside it say why.
 */
const at = (radius: number, turn: number) => {
  const angle = 2 * Math.PI * turn - Math.PI / 2;
  return `${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}`;
};
const TURNS = 2.5;
const STEPS = 60;
const SPIRAL = `M${Array.from({ length: STEPS + 1 }, (_, i) =>
  at(4 + (24 * i) / STEPS, (TURNS * i) / STEPS),
).join("L")}`;
const PETAL_COUNT = 8;
const PETALS = `M${at(32, 0)}${Array.from(
  { length: PETAL_COUNT },
  (_, i) =>
    `Q${at(56, (i + 0.5) / PETAL_COUNT)} ${at(32, (i + 1) / PETAL_COUNT)}`,
).join("")}`;
</script>
