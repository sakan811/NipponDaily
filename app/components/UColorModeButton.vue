<template>
  <UButton
    :icon="isDark ? 'i-heroicons-sun' : 'i-heroicons-moon'"
    color="gray"
    variant="ghost"
    class="u-color-mode-button tap-target"
    aria-label="Toggle color mode"
    :aria-pressed="isDark"
    @click="toggleColorMode"
  />
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { STORAGE_KEYS } from "~~/shared/storage-keys";

const isDark = ref(false);

const toggleColorMode = () => {
  isDark.value = !isDark.value;
  document.documentElement.classList.toggle("dark", isDark.value);
  try {
    localStorage.setItem(
      STORAGE_KEYS.colorTheme,
      isDark.value ? "dark" : "light",
    );
  } catch {
    // Storage can throw SecurityError or QuotaExceededError when blocked/full.
  }
};

onMounted(() => {
  // Sync state with HTML element class
  isDark.value = document.documentElement.classList.contains("dark");
});
</script>
