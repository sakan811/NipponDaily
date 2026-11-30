<template>
  <ul :data-testid="testid" class="hint space-y-1">
    <li v-for="(item, i) in items" :key="i">
      <span
        v-if="item.label"
        class="font-medium text-stone-800 dark:text-stone-200"
        >{{ item.label }}</span
      >{{ item.label ? " : " : "" }}{{ item.text }}
    </li>
  </ul>
</template>

<script setup lang="ts">
/**
 * The explanations under a control or a section, one line each: a bold label
 * (optional) and its text. The hint style comes from `.hint` in tailwind.css;
 * the caller sets the width.
 */
defineProps<{
  items: { label?: string; text: string }[];
  testid?: string;
}>();
</script>
