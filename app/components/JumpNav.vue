<template>
  <nav
    :data-testid="testid"
    :aria-label="ariaLabel"
    class="paper-bar flex flex-wrap max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:whitespace-nowrap scroll-cue-x gap-x-5 gap-y-1 text-sm text-stone-600 dark:text-stone-400"
  >
    <a
      v-for="j in items"
      :key="j.href"
      :href="j.href"
      class="tap-row tap-target shrink-0 justify-center py-1 underline hover:text-primary-600 dark:hover:text-primary-400"
      ><span>{{ j.label }}</span
      ><span
        v-if="j.count !== undefined"
        data-testid="word-jump-count"
        class="ml-1 inline-block text-xs"
        :class="
          j.empty
            ? 'text-stone-600 dark:text-stone-400'
            : 'text-primary-600 dark:text-primary-400'
        "
        >{{ j.count ? ` ${j.count}` : "" }}
      </span></a
    >
  </nav>
</template>

<script setup lang="ts">
/** The sticky bar of links to a page's sections. Each link may say what its
 *  section holds (`count`), muted when it holds nothing (`empty`). The bar's
 *  paper is `.paper-bar` in tailwind.css, the one owner of its look. */
defineProps<{
  items: { href: string; label: string; count?: string; empty?: boolean }[];
  ariaLabel: string;
  testid: string;
}>();
</script>
