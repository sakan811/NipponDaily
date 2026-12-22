<template>
  <DocsBook slug="seasons">
    <template #lede>
      The seasonal palette of the site. A season sets the site's colours,
      omamori brocade weave and ambient effects through a
      <code>data-season</code> attribute on <code>&lt;html&gt;</code>. The
      browser works the season out from the date in Japan and checks again at
      every midnight, so nothing about it is stored or fetched.
    </template>

    <h2>The {{ countWord(SEASON_IDS.length) }} seasons</h2>
    <p>
      <code>SeasonId</code> is a closed union in <code>types/index.ts</code>,
      and <code>shared/seasons.ts</code> lists the ids and presets. A season may
      be added only once its CSS preset exists in
      <code>app/assets/css/tailwind.css</code> <em>and</em> its id is in both.
    </p>
    <p>
      Two presets own day windows rather than whole months (a preset's
      <code>window</code> wins over the month table):
      <strong>Sakura</strong> covers peak <em>hanami</em> ({{ sakuraDays }})
      inside spring's March to May, and <strong>Christmas</strong> covers
      {{ christmasDays }} inside winter's December to February (in Japan the
      Christmas decorations come down on Christmas Day itself and the New Year
      ones go up). Each is a full palette preset of its own, with its own
      brocade weave and ambient effects.
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Season</th>
            <th>Id</th>
            <th>Months</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in seasons" :key="s.id">
            <td>{{ s.glyph.light }} {{ s.label }}</td>
            <td>
              <code>{{ s.id }}</code
              ><template v-if="s.id === DEFAULT_SEASON"> (default)</template>
            </td>
            <td>{{ seasonSpanText(s) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>How a season reaches the page</h2>
    <DocDiagram
      label="The date in Japan gives the season; the reader's own pick wins over it"
      :nodes="flow.nodes"
      :edges="flow.edges"
      :groups="flow.groups"
    />
    <ul>
      <li>
        <strong>The date.</strong> <code>seasonForDate()</code> in
        <code>shared/seasons.ts</code> maps the month in Japan (UTC+9, no
        daylight saving) to a season: a preset's day window first, then the
        month. It is a pure function of the date, which is why no server, cron
        or datastore is involved: the same answer is worked out anywhere, and it
        cannot go stale.
      </li>
      <li>
        <strong>Before first paint.</strong> An inline script in
        <code>nuxt.config.ts</code> (built by <code>seasonBootScript()</code>)
        sets <code>data-season</code> on <code>&lt;html&gt;</code>: the reader's
        <code>{{ STORAGE_KEYS.seasonChoice }}</code> if there is one, else the
        season for this month in Japan, read from the month table and the day
        windows embedded in the script. A first visit therefore never flashes
        the default palette, and blocked storage cannot stop it. The season is
        applied in the browser, never in the HTML, which is why a page cached
        for everyone is safe.
      </li>
      <li>
        <strong>The daily check.</strong> Once the page is up,
        <code>useSiteTheme()</code> (started by <code>useAppStart()</code>)
        applies the season again, then checks at the next midnight in Japan and
        at every midnight after, and whenever the tab becomes visible again. A
        page left open past the turn of a season (Christmas included) therefore
        changes season without a reload, and a hidden tab, whose timers sleep,
        catches up the moment it returns. The check does nothing while the
        reader has picked a season.
      </li>
    </ul>

    <p>
      <strong>Season effects.</strong> <code>SeasonalEffects.vue</code> draws
      each season's falling or rising particles, its glyph and its corner
      graphic over the backdrop. They are decoration, not content, and are
      hidden entirely when the reader's system asks for reduced motion
      (<code>prefers-reduced-motion</code>).
    </p>

    <h2 id="controls">The reader's controls</h2>
    <p>
      <strong>Season button.</strong> <code>SeasonButton.vue</code> lets a
      reader pick any season or “Follow the season”. The pick lives only in
      <code>localStorage</code> (<code>{{ STORAGE_KEYS.seasonChoice }}</code
      >).
    </p>
    <p>
      <strong>Music.</strong> <code>BgmControl.vue</code> and
      <code>useBgm.ts</code> play a looping track for each season (spring and
      sakura share the spring track), all encoded to the same integrated
      loudness (−{{ Math.abs(BGM_LOUDNESS_LUFS) }} LUFS, measured on the MP3s)
      so a season change never changes the level. Christmas has its own track,
      like every other season. It is off on every load; only the volume (<code
        >{{ STORAGE_KEYS.bgmVolume }}</code
      >) is remembered. Looping is gapless through a decoded audio buffer and a
      <code>GainNode</code> (iOS ignores <code>element.volume</code>); a browser
      without Web Audio falls back to a plain looping audio element, with no
      crossfade. When the season changes mid-song the old track keeps playing
      until the new one has loaded, then the two crossfade over
      {{ BGM_CROSSFADE_MS / 1000 }} seconds. The music pauses while the tab is
      hidden. To make the switch easy to find, the music button gives off a
      slow, quiet ring a few times while the music is off and the panel has not
      been opened this visit, and the switch reads "Play … music"; the ring
      never starts sound and is off for reduced motion. While the music plays,
      <code>useBgm</code> sets <code>{{ BGM_ROOT_ATTRIBUTE }}="on"</code> on
      <code>&lt;html&gt;</code> and the scene answers it in CSS. A few times a
      second ({{ BGM_LEVEL_HZ }}) it also reads how loud the track is, smooths
      it (quick to rise, slow to fall) and writes it, 0 to 1, to
      <code>{{ BGM_LEVEL_PROPERTY }}</code
      >, so the scene breathes with the music: every drifting particle takes a
      glow in the season's colour that widens and swells on the louder passages,
      the corner accent glows brighter and the music button pulses with them. It
      follows the track, not the volume slider. Without Web Audio the particles
      keep a slow steady swell (<code>{{ BGM_LIVE_ATTRIBUTE }}</code> is then
      absent). It is a gentle reward for switching the music on, adds nothing
      over the text, never flashes, and for reduced motion the level is not read
      and the scene stays still.
    </p>

    <p>
      The palettes and shapes themselves are in
      <NuxtLink to="/docs/color-palette">Colour and shape</NuxtLink>.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import DocDiagram from "../../components/DocDiagram.vue";
import type { DiagramSpec } from "../../utils/diagram";
import {
  DEFAULT_SEASON,
  seasonSpanText,
  SEASON_IDS,
  SEASONS,
} from "~~/shared/seasons";
import {
  BGM_CROSSFADE_MS,
  BGM_LOUDNESS_LUFS,
  BGM_LEVEL_HZ,
  BGM_LEVEL_PROPERTY,
  BGM_LIVE_ATTRIBUTE,
  BGM_ROOT_ATTRIBUTE,
} from "~~/shared/audio";
import { countWord } from "~~/shared/count";
import { STORAGE_KEYS } from "~~/shared/storage-keys";

const seasons = SEASON_IDS.map((id) => SEASONS[id]);
const sakuraDays = seasonSpanText(SEASONS.sakura);
const christmasDays = seasonSpanText(SEASONS.christmas);

const flow: Required<DiagramSpec> = {
  nodes: [
    {
      id: "date",
      label: "Date\n(Japan, JST)",
      col: 0,
      row: 0,
      kind: "actor",
    },
    {
      id: "season",
      label: "A season",
      sub: "seasonForDate()",
      col: 1,
      row: 0,
    },
    {
      id: "script",
      label: "Inline script",
      sub: "applies it before paint",
      col: 2,
      row: 0,
    },
    {
      id: "pick",
      label: "Reader's pick",
      sub: "localStorage",
      col: 0,
      row: 1.5,
      kind: "actor",
    },
    {
      id: "hook",
      label: "useSiteTheme()",
      sub: "checks every midnight",
      col: 1,
      row: 1.5,
    },
    {
      id: "html",
      label: "The site's look",
      sub: "data-season on <html>",
      col: 2,
      row: 1.5,
      kind: "check",
    },
  ],
  edges: [
    { from: "date", to: "season" },
    { from: "season", to: "script" },
    { from: "script", to: "html", out: "b", into: "t" },
    { from: "season", to: "hook", label: "daily check" },
    { from: "pick", to: "hook", label: "wins" },
    { from: "hook", to: "html" },
  ],
  groups: [
    { label: "In the browser", ids: ["season", "script", "hook", "html"] },
  ],
};
</script>
