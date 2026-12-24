<template>
  <DocsBook slug="development">
    <template #lede>
      Everything for running a copy of your own and working on the code: setup,
      environment, commands, tests, releases, hosting behind Cloudflare or a
      serverless host, and the rules that keep these docs true. Use
      <strong>pnpm</strong> only.
    </template>

    <h2>Setup</h2>
    <p>Node {{ stack.node }} (Nuxt's supported range) and pnpm.</p>
    <pre class="charm charm--tile charm--scroll"><code>pnpm install
cp .env.example .env
pnpm dev          # http://localhost:3000</code></pre>
    <p>
      The site needs no configuration: the daily words are in-repo data and the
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
      Optional, and for one person: you, on the copy you run. The site's domain
      must go through Cloudflare's proxy.
    </p>
    <ol>
      <li>
        Create a Supabase project and run the files in
        <code>supabase/migrations/</code> on it, oldest first; after an update,
        run any new one before you deploy.
      </li>
      <li>
        In Cloudflare Zero Trust, add one self-hosted Access application, with a
        policy that allows your email address alone. Cover the paths
        <code>review</code> and <code>api/review</code> (which covers what is
        under it), or <a href="#hosting-private">the whole site</a>.
      </li>
      <li>
        Set the <code>NUXT_REVIEW_</code> variables above on the host and deploy
        again. The key is the one that starts with <code>sb_secret_</code>; with
        the publishable one, the page says the database refused the key.
      </li>
      <li>
        Open <code>/review</code> on the domain: it signs you in and leads to
        the Learn page's reviews. On the host's own address you get the free
        flashcards, which is right.
      </li>
    </ol>
    <p>
      To start over, empty <code>review_cards</code>, <code>review_log</code>,
      <code>practice_log</code>, <code>deck_cards</code> and
      <code>deck_log</code> in the Supabase project; nothing in the app does it.
    </p>

    <h2>Commands</h2>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Command</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in commands" :key="c.cmd">
            <td>
              <code>{{ c.cmd }}</code>
            </td>
            <td><RichText :text="c.does" /></td>
          </tr>
        </tbody>
      </table>
    </div>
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
        in the HTML, that every part, kanji and chapter page answers, that a day
        that has not arrived is a <code>404</code> and the old links redirect,
        that the share image is a PNG, and that the cache header is on an answer
        and not on an error. It has no setup file, because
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
      only to see the build's output. CI
      (<code>.github/workflows/webpage-test.yml</code>; every job sets up
      through <code>.github/actions/setup</code>, which names the pnpm version
      once and takes Node's from <code>engines</code> in
      <code>package.json</code>) checks lint, formatting and types in one job,
      runs <code>pnpm exec vitest run</code> over each of its folders in
      parallel jobs, the browser tests as one job per Playwright project (<code
        >pnpm build && pnpm exec playwright test --project</code
      >
      with that project's name) and <code>pnpm test:e2e:dev</code>, the browser
      jobs inside the Playwright Docker image (its tag is the Playwright version
      in the lockfile), on pushes to <code>main</code> and on pull requests
      targeting it. A new push to a pull request cancels the run it supersedes.
      A pull request from Dependabot for a minor or patch version is set to
      merge by itself, by rebase, once the checks <code>main</code> requires
      pass (<code>.github/workflows/dependabot-auto.yml</code>); a major version
      waits for a person.
    </p>
    <h3 id="test-speed">Test speed</h3>
    <p>
      The slowest checks keep to a fixed sample, the same calls each time, when
      run on a developer machine: the cached search is compared with its plain
      reference on that sample of a large grid (see
      <code>test/server/shared-explore-cache.test.ts</code>, which reads
      <code>CI</code> and <code>TEST_FULL</code>), and on every call when either
      is set.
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
        WCAG AA (fills, shaded text and the muted grey of captions and labels,
        on the canvas, a card, a tint and a badge), that no class sets text in a
        500 step or in a neutral step below AA, that the focus ring, the search
        box's border, a chip's border, the music switch's off track and a
        pressed chip's border reach 3:1 and that the classes shipping are the
        ones measured, and that text reaches AA under each seasonal backdrop
        wash.
      </li>
      <li>
        <code>single-source</code>: a fact owned by one module (Japan's offset,
        the <code>localStorage</code> keys, the JSON envelope, the JLPT levels,
        the page chrome, the section paths, the page's paper colour) is not
        written out again beside it.
      </li>
      <li>
        <code>principles</code>: the principles no other test sees. Nothing
        leaves the app (no other origin, script, frame, download, beacon or
        server write) and no reader data (no cookie, no storage but the named
        <code>localStorage</code> keys, no address read but by the rate limiter,
        and no other request header but by the response cache and the bot
        guard's User-Agent check).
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
        source: the Node range against Nuxt's, the loudness in
        <code>shared/audio.ts</code> against ffmpeg's measure of the tracks
        (skipped without ffmpeg), the download sizes in Adding and fixing words
        against the pins, that every list of a sentence's furigana sources names
        them all, a link to the Roadmap while it is empty, and a word typed
        twice in a row.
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
      light and dark modes (add <code>--full</code> for tablet and every season
      preset, <code>--quick</code> for a fast loop while editing, or
      <code>--compare DIR</code> to diff screenshots against an earlier run;
      <code>--only TEXT</code> narrows the pages or playtests,
      <code>--no-flows</code> leaves the playtests out). The browser is
      installed once, with <code>pnpm exec playwright install chromium</code>.
      Output is written to <code>--out</code> outside the repository, never
      committed.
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
              return via Back, inspect a kanji and its parts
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
        measurement (rank, pixel offset, keystrokes) and severity —
        <strong>P1</strong> blocks or misleads, <strong>P2</strong> friction,
        <strong>P3</strong> polish — reproduce it twice, fix it, re-measure on
        the rebuilt app and add a regression playtest to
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
        <strong>Notes are for readers of the app.</strong> Work on the
        contributor tooling is left out.
      </li>
      <li>Run <code>pnpm check-qa</code> on the commit being tagged.</li>
    </ul>

    <h2 id="hosting-cloudflare">Hosting behind Cloudflare</h2>
    <p>
      Whichever host runs the app, a free Cloudflare zone in front of it keeps
      crawlers off the compute. In order:
    </p>
    <ol>
      <li>Proxy the hostname (orange cloud).</li>
      <li>
        Cache Rule: cache <code>/words/*</code>, <code>/api/*</code> and
        <code>/og.png</code>, using the origin's lifetime
        (<code>CDN-Cache-Control</code>, <code>s-maxage</code>).
      </li>
      <li>
        Rate Limiting rule on <code>/api/*</code>, <code>/og.png</code> and any
        page with a query string.
      </li>
      <li>Turn on Bot Fight Mode.</li>
      <li>
        Self-hosted: run behind a Cloudflare Tunnel with
        <code>PRERENDER_PAST_DAYS</code> set (see
        <NuxtLink to="/docs/development#environment">Environment</NuxtLink>),
        then <code>pnpm build</code> and <code>pnpm start</code>. Build and
        restart at least weekly: the related lists on those pages are as of the
        build.
      </li>
      <li>
        Set <code>NUXT_PUBLIC_SITE_URL</code>, so canonical and share-image
        links never follow a made-up <code>Host</code> header.
      </li>
    </ol>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>How visitors reach the app</th>
            <th>What to do</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>The tunnel reaches the app directly</td>
            <td>
              Set <code>NUXT_TRUST_CF_CONNECTING_IP</code> to <code>true</code>
            </td>
          </tr>
          <tr>
            <td>
              A proxy in between puts the visitor's address in
              <code>X-Forwarded-For</code>
            </td>
            <td>Nothing: the rate limiter reads that header</td>
          </tr>
          <tr>
            <td>
              The app is also open on a private or loopback address (do not): a
              client there sends its own <code>X-Forwarded-For</code> and so
              chooses the address the rate limiter counts
            </td>
            <td>Close that address</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      The app sends <code>Strict-Transport-Security</code> itself on HTTPS
      requests (see
      <NuxtLink to="/docs/architecture#caching">Architecture</NuxtLink>); a
      proxy that rewrites headers must keep it.
    </p>

    <h2 id="hosting-private">Keeping your copy to yourself</h2>
    <p>
      The app is made for one person and has no accounts, so a login goes in
      front of it. With the domain proxied by Cloudflare:
    </p>
    <ol>
      <li>
        Add a self-hosted Access application for the whole domain that allows
        your email address alone. If the host renews its own certificate, add a
        second one for <code>/.well-known/acme-challenge</code> that lets
        everyone through.
      </li>
      <li>
        Close the ways around it. The host's own address, and a request sent
        straight to the host, never meet Cloudflare: add a Request Header
        Transform Rule that sets a secret header, and a firewall rule on the
        host that refuses any request without it. Keep the secret out of the
        repository.
      </li>
    </ol>

    <h2 id="hosting-serverless">Hosting on a serverless host</h2>
    <p>
      The build leaves the past days to the host's CDN, which keeps each page
      after its first request, so a deploy stores no archive. Build only the
      main branch, so previews do not pile up. The in-process rate limiter
      counts per instance and so cannot hold there: add the host's own rate
      limit rule on <code>/api/*</code> and <code>/og.png</code>, turn on its
      bot protection, and set a short deployment retention.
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
        <strong>One owner per topic.</strong> A chapter either owns a topic or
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
                  setup, commands, tests, releases, hosting, how these docs are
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
        chapter needs a fact, in this order: <strong>read it</strong> from the
        module that owns it (move the constant into <code>shared/</code> first
        if it is private, and use <code>countWord()</code> for a count in
        words); <strong>generate it</strong> where the page is Markdown, with a
        <code>pnpm docs:sync</code> region; and only when the owner cannot be
        imported (a pin in a script, a measurement of a file) type it once and
        add a case to <code>test/server/docs-claims.test.ts</code> that checks
        it against the owner.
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
        range or count, a source URL or licence, a route that doesn't exist, a
        <code>pnpm</code> command that isn't a script, a path in
        <code>&lt;code&gt;</code> that isn't in the repo, a chapter list that
        disagrees with the page files, a script, environment variable or
        composable the book does not mention.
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
import DocsBook from "../../components/DocsBook.vue";
import RichText from "../../components/RichText.vue";
import pkg from "~~/package.json";
import { stackOf } from "~~/shared/stack";

const stack = stackOf(pkg);

const env = [
  {
    name: "NUXT_PUBLIC_SITE_URL",
    use: "Optional canonical origin for canonical and Open Graph URLs and the sitemap; otherwise each request's own origin. Set it on a self-hosted server: the in-memory page cache then keys on the path alone, not on the Host header.",
  },
  {
    name: "NUXT_TRUST_CF_CONNECTING_IP",
    use: "Set `true` only when the server is reachable through Cloudflare alone: the rate limiter then counts by `CF-Connecting-IP`. Off by default, because the header can be forged on any other route; without it, Cloudflare's public edge addresses stand in for visitors, so many share one count.",
  },
  {
    name: "NUXT_REVIEW_SUPABASE_URL",
    use: "The owner's reviews, off unless this and the four below are all set: the address of the Supabase project.",
  },
  {
    name: "NUXT_REVIEW_SUPABASE_SECRET_KEY",
    use: "The project's secret key. It opens the whole database, so keep it on the server.",
  },
  {
    name: "NUXT_REVIEW_ACCESS_ISSUER",
    use: "The Cloudflare Access team address, with its `https://`.",
  },
  {
    name: "NUXT_REVIEW_ACCESS_AUDIENCE",
    use: "The audience tag of the Access application.",
  },
  {
    name: "NUXT_REVIEW_OWNER_EMAIL",
    use: "The one email address let in.",
  },
  {
    name: "SERVERLESS",
    use: "`1` runs the app as on a serverless host: no in-process response cache and no pre-compressed `.br` or `.gz` copies or developer modules in the build. `0` turns that off where a host would switch it on. A host that announces itself needs neither.",
  },
  {
    name: "PRERENDER_PAST_DAYS",
    use: "Build time only. `1` writes the page of every past day as a static file; `0` turns that off. Unset, it is off, on a serverless host too (a local build skips the minutes of rendering). Set `PRERENDER_PAST_DAYS=1` for a production build you serve yourself, so a crawler walking the archive is answered from files. Leave it off on a serverless host: thousands of files would count against the deploy's storage every time, and the host's CDN keeps each past day's page after its first request.",
  },
  {
    name: "TATOEBA_DIR",
    use: "Where `pnpm data:sentences` finds the extracted Tatoeba export, when it is not in the repo root (`--dir` says the same for one run).",
  },
  {
    name: "CHROMIUM_PATH",
    use: "The browser `pnpm assets:showcase` starts, when it is not the one Playwright installs.",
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
    cmd: "pnpm docs:sync / docs:check",
    does: "Fill, or verify, the README's generated regions.",
  },
  {
    cmd: "pnpm visual",
    does: "See and play the built app in Playwright's Chromium: screenshots of every page at phone, narrow and desktop widths in light and dark, scripted playtests of the main flows, and measured checks (overflow, stacked or overlapping controls, contrast, touch size, focus, layout shift, console errors, requests that leave the app). Writes `report.md`, contact sheets and shots to `--out` and exits 1 on an error. `--quick` for the key pages, `--full` for a tablet and every season, `--compare DIR` to diff against an earlier run, `--only TEXT` to narrow. Rebuilds a stale build first. Run it before calling a visual change done, then read the contact sheets it lists.",
  },
  {
    cmd: "pnpm assets:showcase",
    does: "Record the README's GIFs, the tour `.github/showcase.gif` and one clip per feature in `.github/gifs/` (name clips to record only those), from the built app in Playwright's Chromium (run `pnpm build` first; needs `ffmpeg`). Re-record it when a change alters how the pages look.",
  },
];
</script>
