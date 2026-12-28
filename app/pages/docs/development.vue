<template>
  <DocsBook slug="development">
    <template #lede>
      Everything for working on the code: setup, environment, commands, tests,
      releases, wording, and the rules that keep these docs true. Use
      <strong>pnpm</strong> only.
    </template>

    <h2>Setup</h2>
    <p>Node {{ stack.node }} (Nuxt's supported range) and pnpm.</p>
    <pre class="charm charm--tile charm--scroll"><code>pnpm install
cp .env.example .env
pnpm dev          # http://localhost:3000</code></pre>
    <p>
      The app needs no configuration: the daily words are in-repo data and the
      season is worked out in the browser from the date. The data scripts
      (<code>scripts/build-*.mjs</code>) run through the
      <code>data:*</code> commands under plain <code>node</code> and need no
      credentials.
    </p>

    <h2 id="environment">Environment</h2>
    <p>
      See <code>.env.example</code>. All variables are optional; the site URL is
      read from <code>runtimeConfig.public</code>, and the build reads the
      prerender switch from the environment.
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Variable</th>
            <th>Used for</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in env" :key="v.name">
            <td>
              <code>{{ v.name }}</code>
            </td>
            <td><RichText :text="v.use" /></td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="reviews">Setting up the reviews</h2>
    <p>
      Optional. The reviews save your answers in a study database, and your
      progress is counted from them. Without them the flashcards work and save
      nothing.
    </p>
    <ol>
      <li>
        <strong>Database.</strong> Create a Supabase project and run the files
        in <code>supabase/migrations/</code> on it, oldest first. After an
        update, run any new one.
      </li>
      <li>
        <strong>Sign-in.</strong> The app holds no password. A sign-in service
        in front of <code>/review</code> and <code>/api/review</code> (with what
        is under it) adds a signed token to each request, in the
        <code>Cf-Access-Jwt-Assertion</code> header, and the server checks it.
        The token is an RS256 JWT with <code>exp</code>, <code>iss</code>,
        <code>aud</code> and <code>email</code> claims, and its public keys are
        at <code>/cdn-cgi/access/certs</code> under the issuer's address.
      </li>
      <li>
        <strong>Settings.</strong> Set every <code>NUXT_REVIEW_</code>
        variable above. The key is the one that starts with
        <code>sb_secret_</code>; with the publishable one, the page says the
        database refused the key.
      </li>
      <li>
        Open <code>/review</code>: it signs you in and leads to the reviews on
        the Learn page.
      </li>
    </ol>
    <p>
      To start over, empty <code>review_log</code>, <code>deck_log</code>,
      <code>practice_log</code>, <code>review_cards</code> and
      <code>deck_cards</code> in the Supabase project, in that order (the logs
      point at the cards); nothing in the app does it.
    </p>

    <h2 id="hosting">Hosting</h2>
    <p>
      NipponDaily is a personal app, hosted on Vercel.
      <code>vercel.json</code> has it build <code>main</code> and no other
      branch. There is no account to sign up for: the reviews and the progress
      open only to the email address in the settings above.
    </p>

    <h2>Commands</h2>
    <CommandTable :commands="commands" />
    <p>
      The <code>data:*</code> commands, <code>pnpm assets:web-fonts</code> and
      <code>pnpm assets:og-font</code> are listed once, with what they read and
      write, in
      <NuxtLink to="/docs/authoring">Adding and fixing words</NuxtLink>. A test
      fails if a script in <code>package.json</code> is in neither table.
    </p>

    <h2>Tests</h2>
    <p>
      Vitest, in the projects <code>vitest.config.ts</code> defines, and
      Playwright for the browser tests in <code>e2e/</code>.
    </p>
    <ul>
      <li>
        <strong><code>test/unit</code></strong> (happy-dom; the
        <code>unit</code> project, <code>pnpm test:unit</code>): components,
        pages, composables and helpers. <code>test/setup.ts</code> mocks
        <code>#app</code> (<code>useRoute</code>, <code>useRouter</code>, a
        working <code>useAsyncData</code>, no-op <code>useSeoMeta</code> and
        <code>useHead</code>); add to it and to <code>test/mocks/app.ts</code>
        when a page needs another composable.
      </li>
      <li>
        <strong><code>test/server</code></strong> (node; the
        <code>server</code> project, <code>pnpm test:server</code>): API
        handlers, the <code>shared/</code> modules, the data scripts and the
        server utilities, and every route fuzzed with hostile input
        (<code>test/server/api/hostile-input.test.ts</code>). The word endpoints
        need no mock because they read in-repo data; their tests freeze the
        clock with <code>vi.useFakeTimers()</code>.
      </li>
      <li>
        <strong><code>test/content</code></strong> (fully offline): every entry
        and every word-list word against the committed snapshots (<NuxtLink
          to="/docs/data-integrity"
          >Data integrity</NuxtLink
        >).
      </li>
      <li>
        <strong><code>test/integration</code></strong> (node): builds Nuxt into
        a throwaway directory, starts the built server and requests every route
        over HTTP. It checks that the home page and a day's page hold their word
        in the HTML, and that every part, kanji and chapter page answers. A day
        that has not arrived must be a <code>404</code>, the old links must
        redirect and the share image must be a PNG. The cache header must be on
        an answer and not on an error. It has no setup file, because
        <code>test/setup.ts</code> replaces the global <code>fetch</code> with a
        mock. To run it alone:
        <code>pnpm exec vitest run --project integration</code>.
      </li>
      <li>
        <strong><code>e2e</code></strong> (Playwright; the desktop browsers and
        phones <code>playwright.config.ts</code> lists):
        <ul>
          <li>
            <code>pnpm test:e2e</code> builds the app, starts it on its own port
            and drives every page and the main flows in each browser, checking
            for uncaught and console errors and sideways scrolling. The specs
            are in <code>e2e/</code>.
          </li>
          <li>
            Playwright needs its browsers (<code
              >pnpm exec playwright install chromium firefox webkit</code
            >) and the system libraries behind them.
          </li>
          <li>
            It is not part of <code>pnpm check-qa</code>. The API is rate
            limited per address and every test comes from one, so keep the tests
            few.
          </li>
        </ul>
      </li>
      <li>
        <strong><code>e2e-dev</code></strong> (Playwright, Chromium):
        <ul>
          <li>
            <code>pnpm test:e2e:dev</code> starts <code>nuxt dev</code> and
            visits every page, a word, a kanji and a part, and each season in
            dark mode, failing on any Vue warning, hydration mismatch, console
            error or uncaught exception.
          </li>
          <li>
            A production build prints none of these, so this is where a template
            naming something its script never defines is found. The unit test
            for the docs chapters makes the same check without a browser.
          </li>
          <li>
            The <code>hints:hydration</code> notes from
            <code>@nuxt/hints</code> are not counted: they also flag what the
            app changes on purpose once mounted.
          </li>
        </ul>
      </li>
    </ul>
    <p>
      The integration test builds the app, so <code>pnpm test:run</code> passing
      does prove it builds and serves; run <code>pnpm build</code> on its own
      only to see the build's output.
    </p>
    <p>
      CI (<code>.github/workflows/webpage-test.yml</code>) runs on pushes to
      <code>main</code> and on pull requests targeting it. Every job sets up
      through <code>.github/actions/setup</code>, which names the pnpm version
      once and takes Node's from <code>engines</code> in
      <code>package.json</code>. One job checks lint, formatting and types, and
      parallel jobs run <code>pnpm exec vitest run</code> over each of its
      folders. The browser tests are one job per Playwright project (<code
        >pnpm build && pnpm exec playwright test --project</code
      >
      with that project's name), and another job runs
      <code>pnpm test:e2e:dev</code>. The browser jobs run inside the Playwright
      Docker image, whose tag is the Playwright version in the lockfile. A new
      push to a pull request cancels the run it supersedes.
      <code>.github/workflows/codeql.yml</code> scans the code and the workflows
      with CodeQL on the same events and once a week. A pull request from
      Dependabot for a minor or patch version is set to merge by itself, by
      rebase, once the checks <code>main</code> requires pass
      (<code>.github/workflows/dependabot-auto.yml</code>); a major version
      waits for a person.
    </p>
    <h3 id="test-speed">Test speed</h3>
    <p>
      The slowest checks keep to a fixed sample, the same calls each time, when
      run on a developer machine. The cached search, for one, is compared with
      its plain reference on that sample of a large grid. When
      <code>CI</code> or <code>TEST_FULL</code> is set, it is compared on every
      call (<code>test/server/shared-explore-cache.test.ts</code>).
    </p>
    <p>
      Run <code>pnpm metrics</code> before and after a change to a test or to
      the test setup, and keep the change only if the numbers it prints (time,
      memory, tests run) show a gain without losing a test. Pass
      <code>--visual DIR</code> to record the duration and counts of a
      <code>pnpm visual</code> run beside the vitest stages.
    </p>
    <p>
      The server and content projects share one worker between files (<code
        >isolate: false</code
      >
      in <code>vitest.config.ts</code>), because they mock nothing global; the
      unit project keeps files isolated, since its <code>vi.mock</code> calls
      would leak.
    </p>
    <h3 id="test-drift">Tests that guard against drift</h3>
    <p>
      <code>pnpm test:guards</code> runs these, but for the two on fonts, which
      are slower.
    </p>
    <ul>
      <li>
        <code>no-future-leak</code>: nothing under <code>app/</code> imports the
        entries.
      </li>
      <li>
        <code>seasons-css-sync</code>: <code>shared/seasons.ts</code> against
        the CSS.
      </li>
      <li>
        <code>icons</code>: every <code>i-heroicons-*</code> name used has a
        path in <code>app/data/icons.ts</code>.
      </li>
      <li>
        <code>og-font</code>: the share-image fonts can draw every word, reading
        and meaning, and nearly every headline.
      </li>
      <li>
        <code>web-fonts</code>: the committed font chunks cover every character
        of the app and the data, regenerating with one extra character adds
        exactly one chunk and leaves every existing chunk and rule untouched,
        and the generated stylesheet lists each chunk.
      </li>
      <li>
        <code>contrast</code>: text on colour in every season and mode against
        WCAG AA. It measures fills, shaded text and the muted grey of captions
        and labels, on the canvas, a card, a tint and a badge, and text under
        each seasonal backdrop wash. No class may set text in a 500 step or in a
        neutral step below AA. The focus ring, the search box's border, a chip's
        border (pressed or not) and the music switch's off track must reach 3:1.
        The classes shipping must be the ones measured.
      </li>
      <li>
        <code>single-source</code>: a fact owned by one module (Japan's offset,
        the <code>localStorage</code> keys, the JSON envelope, the JLPT levels,
        the page chrome, the section paths, the page's paper colour) is not
        written out again beside it.
      </li>
      <li>
        <code>copied-code</code>: no block of code is written twice, in the app,
        the server or the scripts. It finds the copy nobody thought to name in
        <code>single-source</code>.
      </li>
      <li>
        <code>theme-tokens</code>: no page or component types a colour or a
        typeface; each names a token, so the season and the mode reach all of
        them.
      </li>
      <li>
        <code>principles</code>: a list in the test says what holds each
        principle of <NuxtLink to="/docs/core-theme">Core theme</NuxtLink>, so a
        new one cannot go unguarded. The test itself holds the ones no other
        test sees. One is that nothing leaves the app: no other origin, script,
        frame, download, beacon or server write. Another is that no reader data
        is kept: no cookie, and no storage but the named
        <code>localStorage</code> keys. Only the rate limiter reads an address.
        Four others read a request header: the response cache, the bot guard
        (the User-Agent), the security headers (whether the request came over
        HTTPS) and the reviews (the sign-in and the kind of body sent).
      </li>
      <li>
        <code>wording</code>: no new text in the app, these docs or the README
        is hard to read, by the rules under <a href="#wording">Wording</a>.
      </li>
      <li>
        <code>server-only-modules</code>: the import rule's list in
        <code>shared/server-only.ts</code> against the imports, so a new module
        that reads the entries cannot go unlisted.
      </li>
      <li>
        <code>docs-sync</code>: the docs against the code (see below), including
        the Architecture chapter's lists of modules, components, pages and
        redirects.
      </li>
      <li>
        <code>docs-claims</code>: the figures the docs quote against their
        source. It compares the Node range with Nuxt's, the loudness in
        <code>shared/audio.ts</code> with ffmpeg's measure of the tracks
        (skipped without ffmpeg), and the download sizes in Adding and fixing
        words with the pins. Every list of a sentence's furigana sources must
        name them all. It also catches a link to the Roadmap while it is empty,
        and a word typed twice in a row.
      </li>
    </ul>

    <h2 id="visual-and-reader-testing">Visual, UX and real-user testing</h2>
    <p>
      Unit tests and a clean build prove nothing crashed; they do not prove the
      app looks right or feels natural to use. Any visual, theme or UX change is
      verified in a real browser in two stages: an automated visual sweep and a
      real-user (“reader”) walkthrough.
    </p>
    <h3>1. Automated visual and UX sweep (<code>pnpm visual</code>)</h3>
    <p>
      <code>scripts/visual-test.mjs</code> serves the built app and drives
      Playwright's Chromium across phone, narrow-phone and desktop viewports in
      light and dark modes. Add <code>--full</code> for tablet and every season
      preset, <code>--quick</code> for a fast loop while editing, or
      <code>--compare DIR</code> to diff screenshots against an earlier run.
      <code>--only TEXT</code> narrows the pages or playtests, and
      <code>--no-flows</code> leaves the playtests out. The browser is installed
      once, with <code>pnpm exec playwright install chromium</code>. Output is
      written to <code>--out</code> outside the repository, never committed.
    </p>
    <ul>
      <li>
        <strong>Measured checks</strong>
        (<code>scripts/lib/visual-audit.mjs</code>): horizontal overflow,
        stacked header bars, overlapping or unlabelled controls, WCAG AA
        contrast, touch-target size, visible keyboard focus rings, layout shift,
        console errors and requests leaving the app.
      </li>
      <li>
        <strong>Scripted playtests</strong>
        (<code>scripts/lib/visual-flows.mjs</code>): end-to-end flows covering
        section navigation, phone menu, today's word, front-page search, Explore
        search/sort/clear/empty states, season and colour-mode pickers, music
        controls, 404s and failed API states.
      </li>
      <li>
        <strong>Visual inspection:</strong> open the generated contact sheets
        and per-flow screenshots and inspect typography, alignment, omamori card
        framing, seasonal palettes and dark mode directly before calling a
        change done.
      </li>
    </ul>
    <h3>2. Real-user (“reader”) testing</h3>
    <p>
      Use the built app with a concrete goal through the UI only — tap, click,
      type, <code>Tab</code>, <code>Enter</code>, <code>Escape</code> and
      browser Back — jumping straight to a URL only for the entry page or a
      shared link. Run across four reader profiles:
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Reader</th>
            <th>Environment</th>
            <th>Goals</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Beginner</td>
            <td>Phone and narrowest phone (320px)</td>
            <td>
              Understand the front page, read today's word, search “water”,
              browse kana and flip ten flashcards
            </td>
          </tr>
          <tr>
            <td>Word nerd</td>
            <td>Laptop, narrow to wide</td>
            <td>
              Combine Explore filters, share and reload the URL, open a word and
              return with Back, inspect a kanji and its parts
            </td>
          </tr>
          <tr>
            <td>Access</td>
            <td>Keyboard, screen reader, zoom</td>
            <td>
              Operate every menu, filter, picker and card by keyboard; check
              larger text, forced colours and
              <code>prefers-reduced-motion</code>
            </td>
          </tr>
          <tr>
            <td>Slow network</td>
            <td>Throttled mobile network and CPU</td>
            <td>
              Check first paint, layout shift, typing responsiveness and page
              transitions
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul>
      <li>
        <strong>Questions at every step:</strong> is what the reader came for on
        the first screen? What caused hesitation? Did Back, reload or a shared
        link lose state or filters? Does every label stay accurate on short,
        long and data-poor words?
      </li>
      <li>
        <strong>Seasonal and mode sweep:</strong> inspect both light and dark
        modes across multiple seasons (including <code>spring</code> and
        <code>sakura</code> separately) to confirm the omamori shapes stay
        consistent while each seasonal palette, brocade weave and ambient layer
        reads cleanly.
      </li>
      <li>
        <strong>Triage and regression lock:</strong> record each finding with a
        measurement (rank, pixel offset, keystrokes) and a severity:
        <strong>P1</strong> blocks or misleads, <strong>P2</strong> friction,
        <strong>P3</strong> polish. Reproduce it twice, fix it and re-measure on
        the rebuilt app. Then add a regression playtest to
        <code>scripts/lib/visual-flows.mjs</code> so it cannot return.
      </li>
    </ul>

    <h2 id="releases">Releases</h2>
    <p>
      A release is a git tag on <code>main</code> plus a GitHub Release; the tag
      is the only record of the version, so <code>package.json</code> carries
      none. The Releases page is the changelog, and there is no
      <code>CHANGELOG.md</code>.
    </p>
    <ul>
      <li>
        <strong>Versions are SemVer, read for a product.</strong> Major: what
        the app is, or something readers could use, changed or was removed.
        Minor: new features or data. Patch: fixes only.
      </li>
      <li>
        <strong>Notes are written by theme</strong>, starting from
        <code>gh release create --generate-notes</code> and trimmed to Features,
        Data, Docs and Maintenance. Dependency bumps become one Maintenance
        line.
      </li>
      <li>
        <strong>A major opens with a Breaking or Pivot line</strong> saying what
        was removed and which earlier tag still has it. The tags are the
        archive, not long-lived branches.
      </li>
      <li>
        <strong>Published tags are never moved or deleted.</strong> Fix a
        mistake in the notes with <code>gh release edit</code>.
      </li>
      <li>
        <strong>Notes are about the app.</strong> Work on the contributor
        tooling is left out.
      </li>
      <li>Run <code>pnpm check-qa</code> on the commit being tagged.</li>
    </ul>

    <h2 id="wording">Wording</h2>
    <p>
      A reader should understand a text the first time, without knowing how the
      app is built. That holds for a button, an error, a chapter and the README.
    </p>
    <ul>
      <li>
        <strong>Say what it means for the reader</strong>, not how the app does
        it. “Today includes any left over from earlier days” is clear. “Today's
        count holds those …” is not.
      </li>
      <li>
        <strong>One idea a sentence.</strong> Split a long one before you cut
        it: a lost condition makes it wrong.
      </li>
      <li><strong>One name for one thing</strong>, the same on every page.</li>
      <li>
        <strong>Point clearly.</strong> After “this”, “those” or “one”, the
        reader must know which thing is meant.
      </li>
      <li><strong>Numbers say what they count</strong>, and for which days.</li>
      <li>
        <strong>An error says what to do next.</strong>
      </li>
    </ul>
    <p>
      A sentence has a limit, set by who reads it. The limits and the lists
      below are kept in <code>shared/wording.ts</code>.
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Text</th>
            <th>Most words in a sentence</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in sentenceLimits" :key="row.text">
            <td>{{ row.text }}</td>
            <td>{{ row.words }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>Some words have a plainer one:</p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Instead of</th>
            <th>Say</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="word in PLAIN_WORDS" :key="word.shown">
            <td>{{ word.shown }}</td>
            <td>{{ word.say }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Some terms are worth knowing, but not every learner knows them yet. A page
      explains one where it first uses it, in brackets or after a colon, or uses
      the plain words alone:
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Term</th>
            <th>In plain words</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="term in HARD_TERMS" :key="term.term">
            <td>{{ term.term }}</td>
            <td>{{ term.plain }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      <code>pnpm wording</code> checks the limits and both lists. It looks for
      unexplained terms only in the app and the chapters for learners, and
      accepts an explanation anywhere on the page. Text from before the check is
      listed in <code>test/server/wording-known.json</code>. Nothing is added to
      that list. Once you reword a text, <code>pnpm wording --prune</code> takes
      it off.
    </p>
    <p>
      A check cannot tell whether a sentence makes sense. Run
      <code>pnpm wording --read &lt;path&gt;</code> to see a page's text without
      the page. Say what each line means, then compare that with what the app
      does.
    </p>

    <h2 id="docs">Keeping the docs true</h2>
    <p>
      These docs are the pages under <code>app/pages/docs/</code>. There is no
      separate copy in the repo, so a chapter is the only place its topic is
      written.
    </p>
    <ul>
      <li>
        <strong>Add a chapter</strong> by writing
        <code>app/pages/docs/&lt;slug&gt;.vue</code> around
        <code>&lt;DocsBook slug="…"&gt;</code> and listing it in
        <code>shared/docs.ts</code>. Title, summary, path, contents, previous
        and next links, the home page and the sitemap all follow from that one
        entry. Figures are <code>DocDiagram</code> specs: boxes on a grid joined
        by arrows, drawn as inline SVG in the season's colours.
      </li>
      <li>
        <strong>Accuracy.</strong> A change that touches data, a source, a
        command or a number updates the chapter that owns it and the credit line
        on every page that shows it, in the same change. The tests that read the
        docs (<code>docs-sync</code>, <code>docs-claims</code>) fail when a
        chapter and the code disagree.
      </li>
      <li>
        <strong>One chapter per topic.</strong> A chapter either owns a topic or
        links to the one that does.
        <div class="table-wrap charm charm--tile charm--scroll">
          <table>
            <thead>
              <tr>
                <th>Chapter</th>
                <th>Owns</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><NuxtLink to="/docs/core-theme">Core theme</NuxtLink></td>
                <td>the principles</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/architecture">Architecture</NuxtLink>
                </td>
                <td>
                  the layout, the import rule, the single sources of truth
                </td>
              </tr>
              <tr>
                <td><NuxtLink to="/docs/words">Daily words</NuxtLink></td>
                <td>the entry, dates, derived pages</td>
              </tr>
              <tr>
                <td><NuxtLink to="/docs/api">API</NuxtLink></td>
                <td>the endpoints</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink>
                </td>
                <td>the evidence and checks</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>
                </td>
                <td>the terms a word page uses</td>
              </tr>
              <tr>
                <td><NuxtLink to="/docs/learning">Learning</NuxtLink></td>
                <td>what a learner can do with the app</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/authoring"
                    >Adding and fixing words</NuxtLink
                  >
                </td>
                <td>the procedures</td>
              </tr>
              <tr>
                <td><NuxtLink to="/docs/seasons">Seasons</NuxtLink></td>
                <td>the dates and controls of each season</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/color-palette">Colour and shape</NuxtLink>
                </td>
                <td>the palettes</td>
              </tr>
              <tr>
                <td>
                  <NuxtLink to="/docs/error-states">Error states</NuxtLink>
                </td>
                <td>every empty or failed state</td>
              </tr>
              <tr>
                <td><NuxtLink to="/docs/features">Core features</NuxtLink></td>
                <td>what a reader gets</td>
              </tr>
              <tr>
                <td>Development (this chapter)</td>
                <td>
                  setup, commands, tests, releases, wording, how these docs are
                  kept
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </li>
      <li>
        <strong>Facts live in code.</strong> Attribution is
        <code>shared/sources.ts</code>, routes are
        <code>shared/routes.ts</code>, endpoint rules
        <code>shared/endpoints.ts</code>, seasons are
        <code>shared/seasons.ts</code>, the limits are
        <code>shared/limits.ts</code>, the Node range and framework versions are
        <code>package.json</code>, and the word range comes from
        <code>data/words/</code> (<code>GET /api/catalogue</code>). The pages
        read them. Never type a source URL, a licence name, a route list, a word
        count, a version, a limit or a size into a chapter or the README. When a
        chapter needs a fact, take the first of these that works.
        <strong>Read it</strong> from the module that owns it. If the constant
        is private, move it into <code>shared/</code> first, and use
        <code>countWord()</code> for a count in words.
        <strong>Generate it</strong> where the page is Markdown, with a
        <code>pnpm docs:sync</code> region. Only when that module cannot be
        imported (a pin in a script, a measurement of a file),
        <strong>type it once</strong> and add a case to
        <code>test/server/docs-claims.test.ts</code> that checks it against its
        source.
      </li>
      <li>
        <strong><code>pnpm docs:sync</code></strong> fills the generated regions
        of the README (the attribution, the Node range, the stack line, the JLPT
        levels, the vocabulary layers and the chapter titles, between
        <code>&lt;!-- docs:begin … --&gt;</code> markers, never edited by hand).
        <code>pnpm docs:check</code> fails if it is stale.
      </li>
      <li>
        <strong>Change a behaviour, change its chapter</strong> in the same
        commit. <code>test/server/docs-sync.test.ts</code> catches a hand-typed
        range or count and a hand-typed source URL or licence. It catches a
        route that doesn't exist, a <code>pnpm</code> command that isn't a
        script and a path in <code>&lt;code&gt;</code> that isn't in the repo.
        It also catches a chapter list that disagrees with the page files, and a
        script, environment variable or composable the book does not mention.
      </li>
      <li>
        Wrap every command, path and identifier in <code>&lt;code&gt;</code>
        (or backticks in the strings a table renders through
        <code>RichText</code>), never bare text.
      </li>
    </ul>
  </DocsBook>
</template>

<script setup lang="ts">
import CommandTable from "../../components/CommandTable.vue";
import DocsBook from "../../components/DocsBook.vue";
import RichText from "../../components/RichText.vue";
import pkg from "~~/package.json";
import { stackOf } from "~~/shared/stack";
import { HARD_TERMS, PLAIN_WORDS, SENTENCE_WORDS } from "~~/shared/wording";

const stack = stackOf(pkg);

const sentenceLimits = [
  { text: "A page of the app", words: SENTENCE_WORDS.app },
  { text: "A chapter for learners", words: SENTENCE_WORDS.guide },
  { text: "Any other chapter, and the README", words: SENTENCE_WORDS.manual },
];

const env = [
  {
    name: "NUXT_PUBLIC_SITE_URL",
    use: "Optional canonical origin for canonical and Open Graph URLs and the sitemap; otherwise each request's own origin. With it set, the in-memory page cache keys on the path alone, not on the Host header.",
  },
  {
    name: "NUXT_TRUST_CF_CONNECTING_IP",
    use: "Set `true` only when every request comes through a proxy that sets `CF-Connecting-IP`: the rate limiter then counts by that address. Off by default, because the header can be forged on any other route.",
  },
  {
    name: "NUXT_REVIEW_SUPABASE_URL",
    use: "Your reviews and progress, off unless every `NUXT_REVIEW_` variable is set: the address of the study database (a Supabase project).",
  },
  {
    name: "NUXT_REVIEW_SUPABASE_SECRET_KEY",
    use: "The database's secret key. It opens the whole database, so keep it on the server.",
  },
  {
    name: "NUXT_REVIEW_ACCESS_ISSUER",
    use: "Sign-in: the issuer of the signed token, with its `https://`. Its public keys are read from `/cdn-cgi/access/certs` under it.",
  },
  {
    name: "NUXT_REVIEW_ACCESS_AUDIENCE",
    use: "Sign-in: the audience tag the token must carry.",
  },
  {
    name: "NUXT_REVIEW_OWNER_EMAIL",
    use: "Sign-in: the email address you sign in with.",
  },
  {
    name: "SERVERLESS",
    use: "`1` leaves caching and compression to a CDN in front: no in-process response cache and no pre-compressed `.br` or `.gz` files or developer modules in the build. `0` keeps them in the app. Unset, it is worked out from the environment (`shared/host.ts`).",
  },
  {
    name: "PRERENDER_PAST_DAYS",
    use: "Build time only. `1` writes the page of every past day as a static file; `0` turns that off. Unset, it is off, since it adds minutes of rendering and thousands of files to a build.",
  },
  {
    name: "TATOEBA_DIR",
    use: "Where `pnpm data:sentences` finds the extracted Tatoeba export, when it is not in the repo root (`--dir` says the same for one run).",
  },
  {
    name: "CHROMIUM_PATH",
    use: "The browser `pnpm visual` and `pnpm assets:showcase` start, when it is not the one Playwright installs.",
  },
  {
    name: "TEST_REUSE_BUILD",
    use: "`1` lets the integration test start the build already in `.output` when it is newer than its sources; `pnpm test:fast` sets it.",
  },
];

const commands = [
  {
    cmd: "pnpm dev / build / start / preview",
    does: "Dev server, production build, run the build, preview it.",
  },
  {
    cmd: "pnpm test / test:run / test:coverage",
    does: "Vitest in watch mode, once, or with coverage.",
  },
  {
    cmd: "pnpm test:unit / test:server / test:content",
    does: "One Vitest project alone (`unit`, `server`, `content`), the quick loop while working.",
  },
  {
    cmd: "pnpm test:guards",
    does: "The tests listed under Tests that guard against drift (all but the two on fonts) and a few more like them. It takes seconds, so run it after each step of a change.",
  },
  {
    cmd: "pnpm test:fast",
    does: "Vitest once, but the integration test starts the build already in `.output` when it is newer than every source it came from (it builds as usual when not). Local only: CI and `pnpm test:run` always build.",
  },
  {
    cmd: "pnpm metrics",
    does: "Run each Vitest project one after another and record wall time, peak memory, test and file counts, the slowest files, source and bundle size, and (with `--visual DIR`) the summary of a `pnpm visual` run. Each run is a line in a history file outside the repo; the table shows the change since the run before. `--show` prints the history alone.",
  },
  {
    cmd: "pnpm lint / format / type-check",
    does: "ESLint and Prettier (both rewrite files: `--fix`, `--write`), and `tsc --noEmit`.",
  },
  {
    cmd: "pnpm test:e2e",
    does: "Build, then run the Playwright browser tests in `e2e/` in every project `playwright.config.ts` lists (desktop browsers and phones).",
  },
  {
    cmd: "pnpm test:e2e:dev",
    does: "Run the app with `nuxt dev` and fail on a Vue warning (`e2e-dev/`).",
  },
  { cmd: "pnpm check-qa", does: "Lint, format, type-check, build and test." },
  {
    cmd: "pnpm wording",
    does: "List new text that is hard to read. Name files or folders to see every hard text in them, old and new. `--all` lists old text too, `--read` prints only the text, and `--prune` updates the list of old text.",
  },
  {
    cmd: "pnpm docs:sync / docs:check",
    does: "Fill, or verify, the README's generated regions.",
  },
  {
    cmd: "pnpm visual",
    does: "See and play the built app in Playwright's Chromium: screenshots of every page at phone, narrow and desktop widths in light and dark, and scripted playtests of the main flows. It also measures overflow, stacked or overlapping controls, contrast, touch size, focus, layout shift, console errors and requests that leave the app. Writes `report.md`, contact sheets and shots to `--out` and exits 1 on an error. `--quick` for the key pages, `--full` for a tablet and every season, `--compare DIR` to diff against an earlier run, `--only TEXT` to narrow. Rebuilds a stale build first. Run it before calling a visual change done, then read the contact sheets it lists.",
  },
  {
    cmd: "pnpm assets:showcase",
    does: "Record the README's GIFs, the tour `.github/showcase.gif` and one clip per feature in `.github/gifs/` (name clips to record only those), from the built app in Playwright's Chromium (run `pnpm build` first; needs `ffmpeg`). Every clip is recorded as if it were the same past day, so a clip does not depend on the date you record it. Re-record it when a change alters how the pages look.",
  },
];
</script>
