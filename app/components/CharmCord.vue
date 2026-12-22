<template>
  <!-- Hanging loop + agemaki knot, drawn in the season's cord colour -->
  <svg class="charm-cord" viewBox="0 0 24 30" aria-hidden="true">
    <path
      d="M12 17C4.5 13 4.5 2 12 2s7.5 11 0 15"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
    />
    <path d="M12 14.5l-4.5 5 4.5 4.5 4.5-4.5z" fill="currentColor" />
    <path
      d="M10.5 23l-1.5 6.5M13.5 23l1.5 6.5"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    />
  </svg>
</template>

<script setup lang="ts">
// The cord an omamori hangs from: put it first inside a .charm, and its knot
// sits on the charm's top edge, sized by the charm's weight (.charm-cord in
// tailwind.css).
defineOptions({ name: "CharmCord" });
</script>
