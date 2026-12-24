<template>
  <div
    class="max-w-3xl"
    :class="
      compact
        ? 'space-y-1 sideways:flex sideways:flex-wrap sideways:items-baseline sideways:gap-x-4 sideways:space-y-0'
        : 'space-y-3'
    "
    :data-testid="testid"
  >
    <p v-if="!compact" class="kicker text-primary-600 dark:text-primary-400">
      {{ kicker }}
    </p>
    <h1
      class="font-serif font-bold tracking-tight text-stone-900 dark:text-white leading-tight"
      :class="compact ? 'text-2xl sm:upright:text-4xl' : 'text-3xl sm:text-4xl'"
    >
      {{ title }}
    </h1>
    <div v-if="!compact" class="rule-double max-w-[120px]" />
    <p
      class="text-stone-700 dark:text-stone-300 font-body-serif"
      :class="
        compact
          ? 'text-sm sm:text-base leading-snug'
          : 'text-base sm:text-lg leading-relaxed'
      "
    >
      <slot />
    </p>
  </div>
</template>

<script setup lang="ts">
/** The opening block of a page: kicker, title, rule and the lede in the slot.
 *  `compact` keeps the title and the lede, for a page whose tool comes first. */
defineProps<{
  kicker: string;
  title: string;
  testid?: string;
  compact?: boolean;
}>();
</script>
