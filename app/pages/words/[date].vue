<template>
  <DetailFrame
    :back-to="SECTION_PATHS.explore"
    back-label="Explore the words"
    error-title="Unable to Load This Word"
    :error="error"
    :not-found="notFound"
    :loading="loading"
    :ready="!!payload"
    @retry="refresh()"
  >
    <template v-if="payload">
      <WordEntryView :entry="payload.entry" />

      <WordReferences
        v-if="related?.antonyms?.length || related?.seeAlso?.length"
        class="mt-10"
        :antonyms="related.antonyms"
        :see-also="related.seeAlso"
      />

      <SoundAlikes
        v-if="related?.soundAlikes?.length"
        class="mt-10"
        :entry="payload.entry"
        :words="related.soundAlikes"
      />

      <RelatedWords
        v-if="related?.words?.length"
        class="mt-10"
        :words="related.words"
      />
    </template>
  </DetailFrame>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import DetailFrame from "../../components/DetailFrame.vue";
import { computed } from "vue";
import { useRoute } from "#app";
import RelatedWords from "../../components/RelatedWords.vue";
import SoundAlikes from "../../components/SoundAlikes.vue";
import WordReferences from "../../components/WordReferences.vue";
import WordEntryView from "../../components/WordEntryView.vue";
import { useDailyWord } from "../../composables/useDailyWord";
import { useRelatedWords } from "../../composables/useParts";
import { usePageSeo } from "../../composables/usePageSeo";
import { shareImagePath, wordDescription, wordTitle } from "../../utils/seo";

const route = useRoute();
// Links between words stay on this same page component, so the date follows
// the route param and the fetch re-runs when it changes.
const date = computed(() => String(route.params.date ?? ""));
const { payload, loading, error, notFound, refresh } = useDailyWord(date);
const { related } = useRelatedWords(date);

usePageSeo({
  title: () => (payload.value ? wordTitle(payload.value.entry) : "A word"),
  description: () =>
    payload.value
      ? wordDescription(payload.value.entry)
      : "One Japanese word from the JLPT lists, with its reading, meaning, pitch accent and examples and, where the sources record it, its origin.",
  path: () => `/words/${date.value}`,
  type: "article",
  // A word opens at midnight in Japan.
  publishedTime: () => `${date.value}T00:00:00+09:00`,
  noindex: () => !payload.value,
  image: () => (payload.value ? shareImagePath(date.value) : undefined),
  imageAlt: () => (payload.value ? wordTitle(payload.value.entry) : undefined),
});
</script>
