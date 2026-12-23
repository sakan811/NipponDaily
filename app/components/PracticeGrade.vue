<template>
  <div
    role="group"
    aria-label="Did you know it?"
    data-testid="practice-grade"
    class="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-3"
  >
    <UButton
      v-for="(grade, i) in REVIEW_GRADES"
      :key="grade.id"
      :data-testid="`practice-${grade.id}`"
      class="tap-target justify-center"
      size="sm"
      variant="outline"
      :color="grade.id === 'good' ? 'primary' : 'neutral'"
      :aria-keyshortcuts="String(i + 1)"
      @click="$emit('graded', grade.id === 'good')"
    >
      {{ grade.label }}
    </UButton>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { REVIEW_GRADES } from "~~/shared/review";

/** Under a free card its owner only turned: whether they knew it (keys 1 and
 *  2). The page saves the answer and moves on. */
const emit = defineEmits<{ graded: [knew: boolean] }>();

const onKey = (event: KeyboardEvent) => {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    (event.target as HTMLElement | null)?.closest?.("input, textarea, select")
  )
    return;
  const grade = REVIEW_GRADES[Number(event.key) - 1];
  if (!grade) return;
  event.preventDefault();
  emit("graded", grade.id === "good");
};
onMounted(() => document.addEventListener("keydown", onKey));
onUnmounted(() => document.removeEventListener("keydown", onKey));
</script>
