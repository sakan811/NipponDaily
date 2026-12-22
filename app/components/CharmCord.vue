<template>
  <!-- Hanging loop + agemaki knot, drawn in the season's cord colour -->
  <svg
    class="charm-cord"
    :viewBox="`0 0 ${CHARM_CORD.width} ${CHARM_CORD.height}`"
    aria-hidden="true"
  >
    <path
      :d="CHARM_CORD.loop.d"
      fill="none"
      stroke="currentColor"
      :stroke-width="CHARM_CORD.loop.width"
    />
    <path :d="CHARM_CORD.knot" fill="currentColor" />
    <path
      :d="CHARM_CORD.tails.d"
      stroke="currentColor"
      :stroke-width="CHARM_CORD.tails.width"
      stroke-linecap="round"
    />
  </svg>
</template>

<script setup lang="ts">
import { CHARM_CORD } from "~~/shared/charm";

// The cord an omamori hangs from: put it first inside a .charm, and its knot
// sits on the charm's top edge, sized by the charm's weight (.charm-cord in
// tailwind.css).
defineOptions({ name: "CharmCord" });
</script>
