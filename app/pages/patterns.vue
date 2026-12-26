<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl py-8 sm:py-12 flex-1"
    >
      <PageHero kicker="Patterns" title="What the vocabulary is made of">
        The same entries, counted across words instead of read one at a time:
        which layer of the vocabulary they come from, how the JLPT levels
        differ, and which processes keep turning up together. New to the terms?
        See
        <NuxtLink
          to="/docs/reading#layers"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >Reading a word page</NuxtLink
        >.
      </PageHero>

      <TrendingFallback
        v-if="error"
        class="mt-10"
        :error="error"
        :loading="loading"
        title="Unable to Load the Patterns"
        @retry="refresh()"
      />

      <template v-else-if="patterns">
        <dl
          data-testid="pattern-totals"
          class="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3"
        >
          <div
            v-for="stat in totals"
            :key="stat.label"
            class="charm charm--tile px-4 py-3 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:py-1.5"
          >
            <dt class="kicker text-stone-600 dark:text-stone-400">
              {{ stat.label }}
            </dt>
            <dd class="text-2xl sm:text-3xl font-serif font-bold">
              {{ formatCount(stat.value) }}
            </dd>
          </div>
        </dl>

        <ul
          class="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-600 dark:text-stone-400"
          aria-label="Word layers"
        >
          <li
            v-for="key in STRATUM_KEYS"
            :key="key"
            class="flex items-center gap-1.5"
          >
            <span
              :class="['inline-block h-2.5 w-2.5 rounded-sm', STRATUM_DOT[key]]"
            />
            <JaText :text="layerName(key)" />
          </li>
        </ul>

        <!-- At a glance: the largest counts below, read from the same data -->
        <section
          v-if="findings.length"
          data-testid="pattern-findings"
          class="mt-8 charm p-4 sm:p-5"
          aria-labelledby="findings-heading"
        >
          <h2
            id="findings-heading"
            class="kicker text-stone-600 dark:text-stone-400"
          >
            At a glance
          </h2>
          <ul class="mt-2 space-y-1.5 font-body-serif">
            <li v-for="f in findings" :key="f.to">
              <NuxtLink
                :to="f.to"
                class="tap-row font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                ><JaText :text="f.lead" /></NuxtLink
              >{{ " " }}<JaText :text="f.rest" />
            </li>
          </ul>
        </section>

        <!-- The sections; stays in view below the header -->
        <JumpNav
          class="mt-8"
          :items="contentLinks"
          aria-label="Sections of this page"
          testid="pattern-contents"
        />

        <!-- Layers -->
        <section class="mt-10 space-y-4" aria-labelledby="layers-heading">
          <h2 id="layers-heading" class="section-title below-header">Layers</h2>
          <ul data-testid="pattern-strata" class="charm space-y-3 p-4 sm:p-5">
            <li v-for="s in patterns.strata" :key="s.value">
              <NuxtLink
                :to="explorePath({ stratum: [s.value] })"
                class="group block touch:flex touch:min-h-11 touch:flex-col touch:justify-center"
              >
                <span class="flex items-baseline justify-between gap-3 text-sm">
                  <span
                    class="group-hover:text-primary-600 dark:group-hover:text-primary-400"
                    ><JaText :text="layerName(s.value)"
                  /></span>
                  <span class="tabular-nums text-stone-600 dark:text-stone-400"
                    >{{ formatCount(s.count) }} ·
                    {{ percentText(s.count, patterns.total) || "0%" }}</span
                  >
                </span>
                <span
                  class="mt-1 block charm-bar h-3 bg-stone-200/70 dark:bg-stone-800"
                >
                  <span
                    :class="['block h-full', STRATUM_DOT[s.value]]"
                    :style="{ width: width(s.count, maxStratum) }"
                  />
                </span>
                <span
                  data-testid="pattern-stratum-description"
                  class="mt-0.5 block text-xs text-stone-600 dark:text-stone-400"
                  >{{ layerDescription(s.value) }}</span
                >
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Levels × layers -->
        <section class="mt-12 space-y-4" aria-labelledby="levels-heading">
          <h2 id="levels-heading" class="section-title below-header">
            Each JLPT level, by layer
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            Every bar is one level scaled to 100%, so you can compare their mix
            rather than their size.
          </p>
          <ul data-testid="pattern-levels" class="charm space-y-3 p-4 sm:p-5">
            <li v-for="row in patterns.levels" :key="row.value">
              <NuxtLink
                :to="explorePath({ level: [row.value] })"
                class="group block touch:flex touch:min-h-11 touch:flex-col touch:justify-center"
              >
                <span class="flex items-baseline justify-between gap-3 text-sm">
                  <span
                    class="font-semibold group-hover:text-primary-600 dark:group-hover:text-primary-400"
                    >{{ row.value }}</span
                  >
                  <span class="tabular-nums text-stone-600 dark:text-stone-400"
                    >{{ formatCount(row.count) }} words</span
                  >
                </span>
                <span
                  class="mt-1 flex charm-bar h-4 bg-stone-200/70 dark:bg-stone-800"
                  role="img"
                  :aria-label="breakdown(row.value, row.byStratum)"
                >
                  <span
                    v-for="seg in segments(row.byStratum, row.count)"
                    :key="seg.key"
                    :class="['h-full', STRATUM_DOT[seg.key]]"
                    :style="{ width: seg.width }"
                  />
                </span>
                <span class="hint mt-1 block"
                  ><JaText :text="shares(row.byStratum, row.count)"
                /></span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Processes -->
        <section class="mt-12 space-y-4" aria-labelledby="processes-heading">
          <h2 id="processes-heading" class="section-title below-header">
            Processes
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            How many words carry each process. A word can carry several, so
            these add up to more than the number of words. The colours show
            which layers the process turns up in.
          </p>
          <ul
            data-testid="pattern-processes"
            class="charm space-y-3 p-4 sm:p-5"
          >
            <li
              v-for="row in shown(
                'processes',
                patterns.processes,
                PATTERN_PREVIEW_GROUPS,
              )"
              :key="row.value"
            >
              <NuxtLink
                :to="explorePath({ process: [row.value] })"
                class="group block touch:flex touch:min-h-11 touch:flex-col touch:justify-center"
              >
                <span class="flex items-baseline justify-between gap-3 text-sm">
                  <span
                    class="group-hover:text-primary-600 dark:group-hover:text-primary-400"
                    >{{ WORD_PROCESSES[row.value].label }}</span
                  >
                  <span
                    class="tabular-nums text-stone-600 dark:text-stone-400"
                    >{{ formatCount(row.count) }}</span
                  >
                </span>
                <span
                  class="mt-1 flex charm-bar h-3"
                  role="img"
                  :aria-label="
                    breakdown(WORD_PROCESSES[row.value].label, row.byStratum)
                  "
                  :style="{ width: width(row.count, maxProcess) }"
                >
                  <span
                    v-for="seg in segments(row.byStratum, row.count)"
                    :key="seg.key"
                    :class="['h-full', STRATUM_DOT[seg.key]]"
                    :style="{ width: seg.width }"
                  />
                </span>
                <span
                  class="mt-0.5 block text-xs text-stone-600 dark:text-stone-400"
                  >{{ WORD_PROCESSES[row.value].description }}</span
                >
                <span class="hint mt-0.5 block"
                  ><JaText :text="shares(row.byStratum, row.count)"
                /></span>
              </NuxtLink>
            </li>
          </ul>
          <ShowAllButton
            v-if="patterns.processes.length > PATTERN_PREVIEW_GROUPS"
            :open="isOpen('processes')"
            :total="patterns.processes.length"
            noun="processes"
            @toggle="toggle('processes')"
          />
        </section>

        <!-- Pairs -->
        <section
          v-if="patterns.pairs.length"
          class="mt-12 space-y-4"
          aria-labelledby="pairs-heading"
        >
          <h2 id="pairs-heading" class="section-title below-header">
            Processes that travel together
          </h2>
          <ul
            data-testid="pattern-pairs"
            class="grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <li
              v-for="pair in shown(
                'pairs',
                patterns.pairs,
                PATTERN_PREVIEW_GROUPS,
              )"
              :key="`${pair.a}-${pair.b}`"
              class="charm charm--tile px-4 py-3"
            >
              <p class="flex items-baseline justify-between gap-3">
                <span class="font-semibold"
                  >{{ WORD_PROCESSES[pair.a].label }} +
                  {{ WORD_PROCESSES[pair.b].label }}</span
                >
                <span
                  class="tabular-nums text-sm text-stone-600 dark:text-stone-400"
                  >{{ formatCount(pair.count) }} words</span
                >
              </p>
              <p lang="ja" class="mt-1 text-sm font-serif">
                <NuxtLink
                  v-for="(ex, i) in pair.examples"
                  :key="ex.date"
                  :to="`/words/${ex.date}`"
                  class="tap-target touch:inline-flex touch:items-center touch:justify-center text-primary-600 dark:text-primary-400 hover:underline"
                  >{{ ex.term
                  }}<span v-if="i < pair.examples.length - 1"
                    >、</span
                  ></NuxtLink
                >
              </p>
            </li>
          </ul>
          <ShowAllButton
            v-if="patterns.pairs.length > PATTERN_PREVIEW_GROUPS"
            :open="isOpen('pairs')"
            :total="patterns.pairs.length"
            noun="pairs"
            @toggle="toggle('pairs')"
          />
        </section>

        <!-- Larger combinations -->
        <section
          v-if="patterns.combinations.length"
          class="mt-12 space-y-4"
          aria-labelledby="combinations-heading"
        >
          <h2 id="combinations-heading" class="section-title below-header">
            Three or more together
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            Sets of three or four tags, counting a word's layer as one, that the
            same words carry. A word that also has other tags is counted too.
            Each set opens in Explore with “All of them” on.
          </p>
          <ul
            data-testid="pattern-combinations"
            class="grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <li
              v-for="combo in shown(
                'combinations',
                patterns.combinations,
                PATTERN_PREVIEW_GROUPS,
              )"
              :key="combinationKey(combo)"
              class="charm charm--tile px-4 py-3"
            >
              <p class="flex items-baseline justify-between gap-3">
                <NuxtLink
                  :to="combinationPath(combo)"
                  class="tap-row font-semibold hover:text-primary-600 dark:hover:text-primary-400"
                  ><JaText :text="combinationLabel(combo)"
                /></NuxtLink>
                <span
                  class="tabular-nums text-sm text-stone-600 dark:text-stone-400"
                  >{{ formatCount(combo.count) }} words</span
                >
              </p>
              <p lang="ja" class="mt-1 text-sm font-serif">
                <NuxtLink
                  v-for="(ex, i) in combo.examples"
                  :key="ex.date"
                  :to="`/words/${ex.date}`"
                  class="tap-target touch:inline-flex touch:items-center touch:justify-center text-primary-600 dark:text-primary-400 hover:underline"
                  >{{ ex.term
                  }}<span v-if="i < combo.examples.length - 1"
                    >、</span
                  ></NuxtLink
                >
              </p>
            </li>
          </ul>
          <ShowAllButton
            v-if="patterns.combinations.length > PATTERN_PREVIEW_GROUPS"
            :open="isOpen('combinations')"
            :total="patterns.combinations.length"
            noun="sets"
            @toggle="toggle('combinations')"
          />
        </section>

        <!-- Rendaku -->
        <section
          v-if="patterns.rendaku.words"
          class="mt-12 space-y-4"
          aria-labelledby="rendaku-heading"
        >
          <h2 id="rendaku-heading" class="section-title below-header">
            Readings that change inside a word
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            In {{ formatCount(patterns.rendaku.words) }} of the
            {{ formatCount(patterns.total) }} words, the “Taken apart” row
            records a part whose reading differs from its own —
            <span lang="ja">日</span> is <span lang="ja">ひ</span> alone but
            <span lang="ja">び</span> in <span lang="ja">日曜日</span>. This is
            what these entries show, not a rule of the language: it is a small
            sample, and the parts come from parsing Wiktionary's text.
            <NuxtLink
              :to="explorePath({ process: ['rendaku'] })"
              class="text-primary-600 dark:text-primary-400 hover:underline"
              >Browse the rendaku words</NuxtLink
            >.
          </p>

          <ul data-testid="rendaku-voiced" class="space-y-3">
            <li
              v-for="sound in shown(
                'voiced',
                patterns.rendaku.voiced,
                PATTERN_PREVIEW_GROUPS,
              )"
              :key="sound.from"
              class="charm charm--tile px-4 py-3"
            >
              <p class="flex items-baseline justify-between gap-3">
                <span lang="ja" class="font-serif text-xl font-bold"
                  >{{ sound.from }} → {{ sound.to }}</span
                >
                <span
                  class="tabular-nums text-sm text-stone-600 dark:text-stone-400"
                  >{{ formatCount(sound.count) }}
                  {{ wordNoun(sound.count) }}</span
                >
              </p>
              <span
                class="mt-1 block charm-bar h-2 bg-stone-200/70 dark:bg-stone-800"
              >
                <span
                  class="block h-full bg-primary-500"
                  :style="{ width: width(sound.count, maxVoiced) }"
                />
              </span>
              <ul class="mt-2 space-y-1 text-sm">
                <li
                  v-for="r in shown(
                    `voiced-${sound.from}`,
                    sound.readings,
                    PATTERN_PREVIEW_ROWS,
                  )"
                  :key="`${r.part}-${r.base}-${r.reading}-${r.position}`"
                  data-testid="rendaku-reading"
                >
                  <ReadingChangeRow
                    :reading="r"
                    :more="moreCount(r)"
                    show-position
                  />
                </li>
              </ul>
              <ShowAllButton
                v-if="sound.readings.length > PATTERN_PREVIEW_ROWS"
                :open="isOpen(`voiced-${sound.from}`)"
                :total="sound.readings.length"
                noun="readings"
                @toggle="toggle(`voiced-${sound.from}`)"
              />
            </li>
          </ul>
          <ShowAllButton
            v-if="patterns.rendaku.voiced.length > PATTERN_PREVIEW_GROUPS"
            :open="isOpen('voiced')"
            :total="patterns.rendaku.voiced.length"
            noun="sound changes"
            @toggle="toggle('voiced')"
          />

          <div
            v-for="group in otherChanges"
            :key="group.id"
            :data-testid="`rendaku-${group.id}`"
            class="charm charm--tile px-4 py-3"
          >
            <p class="font-semibold">
              <JaText :text="group.title" />
            </p>
            <p class="text-sm text-stone-600 dark:text-stone-400">
              <JaText :text="group.note" />
            </p>
            <ul class="mt-2 space-y-1 text-sm">
              <li
                v-for="r in shown(
                  `other-${group.id}`,
                  group.readings,
                  PATTERN_PREVIEW_ROWS,
                )"
                :key="`${r.part}-${r.reading}`"
              >
                <ReadingChangeRow :reading="r" :more="moreCount(r)" />
              </li>
            </ul>
            <ShowAllButton
              v-if="group.readings.length > PATTERN_PREVIEW_ROWS"
              :open="isOpen(`other-${group.id}`)"
              :total="group.readings.length"
              noun="readings"
              @toggle="toggle(`other-${group.id}`)"
            />
          </div>
        </section>

        <!-- Pitch accent by layer -->
        <section
          v-if="patterns.pitch.length"
          class="mt-12 space-y-4"
          aria-labelledby="pitch-heading"
        >
          <h2 id="pitch-heading" class="section-title below-header">
            How the pitch falls, by layer
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            Every accent the entries show, sorted by where it falls and grouped
            by the word's layer. Each bar is one layer scaled to 100%. A word
            with two accents counts in both, and a word with none shown is left
            out.
          </p>
          <ul
            class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-600 dark:text-stone-400"
            aria-label="Accent patterns"
          >
            <li
              v-for="p in PITCH_IDS"
              :key="p"
              class="flex items-center gap-1.5"
            >
              <span
                :class="['inline-block h-2.5 w-2.5 rounded-sm', PITCH_DOT[p]]"
              />
              <NuxtLink
                :to="explorePath({ pitch: [p] })"
                class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
                >{{ PITCH_TYPES[p].label }}</NuxtLink
              >
            </li>
          </ul>
          <ul data-testid="pattern-pitch" class="charm space-y-3 p-4 sm:p-5">
            <li v-for="row in patterns.pitch" :key="row.value">
              <span class="flex items-baseline justify-between gap-3 text-sm">
                <span><JaText :text="layerName(row.value)" /></span>
                <span class="tabular-nums text-stone-600 dark:text-stone-400"
                  >{{ formatCount(row.words) }} words</span
                >
              </span>
              <span
                class="mt-1 flex charm-bar h-4 bg-stone-200/70 dark:bg-stone-800"
                role="img"
                :aria-label="pitchBreakdown(row)"
              >
                <span
                  v-for="p in PITCH_IDS.filter((id) => row.accents[id] > 0)"
                  :key="p"
                  :class="['h-full', PITCH_DOT[p]]"
                  :style="{ width: pitchWidth(row, p) }"
                />
              </span>
              <span class="hint mt-1 block"
                ><JaText :text="pitchBreakdown(row)"
              /></span>
            </li>
          </ul>
        </section>

        <!-- How long the words are -->
        <section
          v-if="patterns.lengths.length"
          class="mt-12 space-y-4"
          aria-labelledby="lengths-heading"
        >
          <h2 id="lengths-heading" class="section-title below-header">
            How long the words are, by level
          </h2>
          <p
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            The mean length of each level's words so far: the beats (morae) in
            the reading and the kanji in the spelling.
          </p>
          <div class="charm charm--tile charm--scroll">
            <table
              data-testid="pattern-lengths"
              class="w-full min-w-[34rem] border-collapse font-sans text-sm tabular-nums"
            >
              <thead>
                <tr
                  class="text-left text-xs uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  <th scope="col" class="px-4 py-3 font-semibold">Level</th>
                  <th scope="col" class="px-4 py-3 font-semibold text-right">
                    Words
                  </th>
                  <th scope="col" class="px-4 py-3 font-semibold text-right">
                    Morae per word
                  </th>
                  <th scope="col" class="px-4 py-3 font-semibold text-right">
                    Kanji per word
                  </th>
                  <th scope="col" class="px-4 py-3 font-semibold text-right">
                    Written without kanji
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in patterns.lengths"
                  :key="row.value"
                  class="border-t border-stone-300/70 dark:border-stone-700/70"
                >
                  <th scope="row" class="px-4 py-3 text-left font-semibold">
                    <NuxtLink
                      :to="explorePath({ level: [row.value] })"
                      class="tap-target touch:inline-flex touch:items-center touch:justify-center underline hover:text-primary-600 dark:hover:text-primary-400"
                      >{{ row.value }}</NuxtLink
                    >
                  </th>
                  <td class="px-4 py-3 text-right">
                    {{ formatCount(row.words) }}
                  </td>
                  <td class="px-4 py-3 text-right">{{ row.meanMorae }}</td>
                  <td class="px-4 py-3 text-right">{{ row.meanKanji }}</td>
                  <td class="px-4 py-3 text-right">
                    {{ formatCount(row.kanaOnly) }} ({{
                      percentText(row.kanaOnly, row.words) || "0%"
                    }})
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Words that sound the same -->
        <section
          v-if="patterns.soundAlikes?.readings"
          class="mt-12 space-y-4"
          aria-labelledby="sound-alikes-heading"
        >
          <h2 id="sound-alikes-heading" class="section-title below-header">
            Words that sound the same
          </h2>
          <p
            data-testid="pattern-sound-alikes-summary"
            class="text-stone-600 dark:text-stone-400 font-body-serif max-w-2xl"
          >
            {{ formatCount(patterns.soundAlikes.readings) }} readings are each
            shared by two or more words so far,
            {{ formatCount(patterns.soundAlikes.words) }} words in all. In
            {{ formatCount(patterns.soundAlikes.withAccents) }} of them every
            word shows a pitch accent, and in
            {{ formatCount(patterns.soundAlikes.toldApart) }} of those no two
            words share one, so the pitch alone tells them apart. The readings
            with the most words are below; only the readings are compared, not
            how the words are related.
          </p>
          <ul
            data-testid="pattern-sound-alikes"
            class="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <li
              v-for="g in shown(
                'sound-alikes',
                patterns.soundAlikes.groups,
                PATTERN_PREVIEW_GROUPS,
              )"
              :key="g.reading"
              class="charm charm--tile px-4 py-3 space-y-2"
            >
              <p class="flex flex-wrap items-baseline justify-between gap-2">
                <span
                  lang="ja"
                  class="text-xl font-serif font-bold text-primary-600 dark:text-primary-400"
                  >{{ g.reading }}</span
                >
                <span
                  v-if="g.toldApart"
                  class="kicker text-stone-600 dark:text-stone-400"
                  >Told apart by pitch</span
                >
              </p>
              <ul class="space-y-1 text-sm">
                <li
                  v-for="w in g.words"
                  :key="w.date"
                  class="flex flex-wrap items-baseline gap-x-3"
                >
                  <NuxtLink
                    :to="`/words/${w.date}`"
                    lang="ja"
                    class="tap-target touch:inline-flex touch:items-center touch:justify-center font-serif text-lg text-stone-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400"
                    >{{ w.term }}</NuxtLink
                  >
                  <span lang="ja" class="text-stone-600 dark:text-stone-400">{{
                    w.pitch
                      ? w.pitch.map((a) => markFall(g.reading, a)).join(", ")
                      : "no accent shown"
                  }}</span>
                </li>
              </ul>
            </li>
          </ul>
          <ShowAllButton
            v-if="patterns.soundAlikes.groups.length > PATTERN_PREVIEW_GROUPS"
            :open="isOpen('sound-alikes')"
            :total="patterns.soundAlikes.groups.length"
            noun="readings"
            @toggle="toggle('sound-alikes')"
          />
        </section>

        <p class="mt-12 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
          These count the tags on the entries so far — what KANJIDIC2 and the
          quoted Wiktionary text establish for each word — not the Japanese
          language as a whole. The words are drawn from the JLPT
          {{ JLPT_RANGE }} lists, and a layer or process is counted only where a
          source establishes it, so the mix reflects what the sources hold. A
          layer is left unstated where neither source settles it.
        </p>
        <PitchCredit
          v-if="patterns.pitch.length || patterns.soundAlikes?.readings"
          class="mt-3"
        />
      </template>

      <PageSkeleton v-else />
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { JLPT_RANGE } from "~~/shared/jlpt";
import { SECTION_PATHS } from "~~/shared/nav";
import JaText from "../components/JaText.vue";
import AppShell from "../components/AppShell.vue";
import { computed, ref } from "vue";
import JumpNav from "../components/JumpNav.vue";
import ShowAllButton from "../components/ShowAllButton.vue";
import ReadingChangeRow from "../components/ReadingChangeRow.vue";
import TrendingFallback from "../components/TrendingFallback.vue";
import PageHero from "../components/PageHero.vue";
import PitchCredit from "../components/PitchCredit.vue";
import PageSkeleton from "../components/PageSkeleton.vue";
import { usePatterns } from "../composables/useExplore";
import { usePageSeo } from "../composables/usePageSeo";
import { explorePath } from "../utils/seo";
import { STRATUM_DOT } from "../utils/stratum";
import { formatCount, wordNoun } from "~~/shared/count";
import { percentText } from "~~/shared/catalogue";
import { PATTERN_PREVIEW_GROUPS, PATTERN_PREVIEW_ROWS } from "~~/shared/limits";
import {
  STRATUM_KEYS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import { PITCH_TYPES, markFall } from "../utils/pitch";
import type { PitchType } from "../utils/pitch";
import type {
  PitchByLayer,
  RendakuReading,
  StratumKey,
  TagCombination,
} from "~~/types/index";

const { patterns, loading, error, refresh } = usePatterns();

usePageSeo({
  title: "What the vocabulary is made of",
  description:
    "NipponDaily's words counted across the whole set: layers of the vocabulary, JLPT levels, the processes that shaped them and which ones turn up together.",
  path: SECTION_PATHS.patterns,
});

const layerName = (key: StratumKey): string =>
  key === "unstated"
    ? STRATUM_UNSTATED.label
    : `${WORD_STRATA[key].native} ${WORD_STRATA[key].label}`;

/** What a layer is, from the same table the word page explains it with. */
const layerDescription = (key: StratumKey): string =>
  key === "unstated"
    ? STRATUM_UNSTATED.description
    : WORD_STRATA[key].description;

/** "Compound + Rendaku + 和語 Native Japanese" */
const combinationLabel = (c: TagCombination): string =>
  [
    ...c.processes.map((p) => WORD_PROCESSES[p].label),
    ...(c.stratum ? [layerName(c.stratum)] : []),
  ].join(" + ");

const combinationKey = (c: TagCombination): string =>
  [...c.processes, c.stratum ?? ""].join("|");

const combinationPath = (c: TagCombination): string =>
  explorePath({
    process: c.processes,
    stratum: c.stratum ? [c.stratum] : undefined,
    match: "all",
  });

// Which long lists the reader has opened. Page state only: it resets on the
// next visit and is never stored.
const opened = ref(new Set<string>());
const isOpen = (key: string): boolean => opened.value.has(key);
const toggle = (key: string): void => {
  const next = new Set(opened.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  opened.value = next;
};
/** A long list's first `n` rows, or all of it once opened. */
const shown = <T,>(key: string, list: readonly T[], n: number): readonly T[] =>
  isOpen(key) ? list : list.slice(0, n);

/** The row with the highest count, or undefined for an empty list. */
const largest = <T extends { count: number }>(rows: readonly T[]) =>
  rows.reduce<T | undefined>(
    (best, row) => (!best || row.count > best.count ? row : best),
    undefined,
  );

/** The biggest numbers on this page in one sentence each, each linked to the
 *  words it counts. Read from the same counts as the sections below. */
const findings = computed(() => {
  const p = patterns.value;
  if (!p) return [];
  const out: { lead: string; rest: string; to: string }[] = [];
  const layer = largest(
    p.strata.filter((s) => s.value !== "unstated" && s.count > 0),
  );
  if (layer)
    out.push({
      lead: layerName(layer.value),
      rest: `is the largest layer: ${formatCount(layer.count)} of ${formatCount(p.total)} words (${percentText(layer.count, p.total) || "0%"}).`,
      to: explorePath({ stratum: [layer.value] }),
    });
  const process = largest(p.processes.filter((r) => r.count > 0));
  if (process)
    out.push({
      lead: WORD_PROCESSES[process.value].label,
      rest: `is the most common process, in ${formatCount(process.count)} ${wordNoun(process.count)}.`,
      to: explorePath({ process: [process.value] }),
    });
  const pair = largest(p.pairs);
  if (pair)
    out.push({
      lead: `${WORD_PROCESSES[pair.a].label} + ${WORD_PROCESSES[pair.b].label}`,
      rest: `turn up together most often, in ${formatCount(pair.count)} ${wordNoun(pair.count)}.`,
      to: explorePath({ process: [pair.a, pair.b], match: "all" }),
    });
  return out;
});

/** The sections this page shows, in order, for its contents nav. */
const contents = computed(() => {
  const p = patterns.value;
  if (!p) return [];
  return [
    { id: "layers-heading", label: "Layers", show: true },
    { id: "levels-heading", label: "By JLPT level", show: true },
    { id: "processes-heading", label: "Processes", show: true },
    { id: "pairs-heading", label: "Pairs", show: p.pairs.length > 0 },
    {
      id: "combinations-heading",
      label: "Three or more",
      show: p.combinations.length > 0,
    },
    {
      id: "rendaku-heading",
      label: "Changed readings",
      show: p.rendaku.words > 0,
    },
    { id: "pitch-heading", label: "Pitch", show: p.pitch.length > 0 },
    { id: "lengths-heading", label: "Length", show: p.lengths.length > 0 },
    {
      id: "sound-alikes-heading",
      label: "Sound-alikes",
      show: !!p.soundAlikes?.readings,
    },
  ].filter((c) => c.show);
});

const contentLinks = computed(() =>
  contents.value.map((c) => ({ href: `#${c.id}`, label: c.label })),
);

const totals = computed(() =>
  patterns.value
    ? [
        { label: "Words open", value: patterns.value.total },
        { label: "Taken into parts", value: patterns.value.withParts },
        { label: "With a changed reading", value: patterns.value.withBase },
      ]
    : [],
);

const maxStratum = computed(() =>
  Math.max(1, ...(patterns.value?.strata.map((s) => s.count) ?? [])),
);
const maxProcess = computed(() =>
  Math.max(1, ...(patterns.value?.processes.map((p) => p.count) ?? [])),
);

const width = (count: number, max: number): string =>
  `${Math.max(count > 0 ? 2 : 0, (count / max) * 100)}%`;

/** The layer segments of one bar, in a fixed order, empty ones dropped. */
const segments = (by: Record<StratumKey, number>, total: number) =>
  STRATUM_KEYS.filter((key) => by[key] > 0).map((key) => ({
    key,
    count: by[key],
    width: `${(by[key] / (total || 1)) * 100}%`,
  }));

/** "Native Japanese 12 (40%)": one part's count and share of the total, as text. */
const sharePart = (label: string, count: number, total: number): string =>
  `${label} ${formatCount(count)} (${percentText(count, total) || "0%"})`;

/** "Native Japanese 12 (40%) · Loanword 8 (27%)": the non-zero parts, joined. */
const shareList = (parts: [string, number][], total: number): string =>
  parts
    .filter(([, count]) => count > 0)
    .map(([label, count]) => sharePart(label, count, total))
    .join(" · ");

const shares = (by: Record<StratumKey, number>, total: number): string =>
  shareList(
    STRATUM_KEYS.map((key) => [layerName(key), by[key]]),
    total,
  );

const breakdown = (label: string, by: Record<StratumKey, number>): string =>
  `${label}: ${STRATUM_KEYS.filter((k) => by[k] > 0)
    .map((k) => `${layerName(k)} ${by[k]}`)
    .join(", ")}`;

const PITCH_IDS = Object.keys(PITCH_TYPES) as PitchType[];

/** Four tones of the accent colour, so a bar still reads in one hue. */
const PITCH_DOT: Record<PitchType, string> = {
  heiban: "bg-primary-700",
  atamadaka: "bg-primary-500",
  nakadaka: "bg-primary-300",
  odaka: "bg-stone-400",
};

const pitchTotal = (row: PitchByLayer): number =>
  PITCH_IDS.reduce((sum, id) => sum + row.accents[id], 0);

const pitchWidth = (row: PitchByLayer, id: PitchType): string =>
  `${(row.accents[id] / (pitchTotal(row) || 1)) * 100}%`;

const pitchBreakdown = (row: PitchByLayer): string =>
  shareList(
    PITCH_IDS.map((id) => [PITCH_TYPES[id].label, row.accents[id]]),
    pitchTotal(row),
  );

const maxVoiced = computed(() =>
  Math.max(1, ...(patterns.value?.rendaku.voiced.map((s) => s.count) ?? [])),
);

/** The recorded changes that are not a first kana voicing, each with a plain note. */
const otherChanges = computed(() => {
  const r = patterns.value?.rendaku;
  if (!r) return [];
  return [
    {
      id: "sokuon",
      title: "Ending in っ",
      note: "The part's last kana became っ in the word.",
      readings: r.sokuon,
    },
    {
      id: "other",
      title: "Other changes",
      note: "Recorded in the entries, but not a voiced first kana or an ending in っ.",
      readings: r.other,
    },
  ].filter((group) => group.readings.length);
});

/** "手袋、手紙 and 1 more" — a change's examples, linked, with how many words it covers. */
const moreCount = (r: RendakuReading): number => r.count - r.examples.length;
</script>
