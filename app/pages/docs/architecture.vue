<template>
  <DocsBook slug="architecture">
    <template #lede>
      NipponDaily is a Nuxt {{ stack.nuxt }} app (Vue {{ stack.vue }},
      TypeScript, pnpm) with a small Nitro API. The words are JSON in the repo,
      served by date and never before their day arrives; the pages are rendered
      on the server, so the HTML already holds the word.
    </template>

    <h2>Overview</h2>
    <ul>
      <li>
        <strong>The entries are in-repo data</strong>:
        <code>data/words/YYYY-MM.json</code>, one entry per day, no gap between
        the first day and the last, running <CatalogueRange />. Only the
        headline is hand-written; everything else is generated from sources
        (<NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink>).
      </li>
      <li>
        <strong>A day is open once midnight in Japan has passed.</strong> The
        API, the sitemap and every derived page read only open days.
      </li>
      <li>
        <strong>The server stores nothing.</strong> The words are in-repo data
        and the season is worked out from the date in the browser, so the app
        needs no datastore and no required configuration. The one exception is
        optional: your reviews keep your answers and their schedule in a
        Supabase database (<a href="#reviews">below</a>).
      </li>
      <li>
        <strong>Only your answers are stored.</strong> No tracking, and no page
        loads anything from a third party: the fonts are served from the app,
        the Japanese ones cut to the characters it can show. What little stays
        in the browser is under
        <NuxtLink to="/docs/core-theme">Core theme</NuxtLink>.
      </li>
    </ul>

    <DocDiagram
      label="A page asks the API in-process; only the API reads the entries, so no upcoming word reaches the browser"
      :nodes="system.nodes"
      :edges="system.edges"
      :groups="system.groups"
    />

    <h2>Layout</h2>
    <pre
      class="charm charm--tile charm--scroll"
    ><code>app/        pages/, components/, composables/, utils/, data/, assets/css/tailwind.css
shared/     code imported by both app/ and server/ (the ~~/shared alias); not auto-imported
server/     api/ (handlers), routes/ (sitemap, robots, share images), middleware/ (bot and query guards, rate limit, response cache), plugins/ (caching), utils/, assets/og/ (share-image fonts)
scripts/    data builders run with node: reference snapshots, etymology pins, example sentences, pitch accents, kanji records, strokes, kana strokes, kanji shapes, entry generator
data/       word-plan/ (hand-written), words/ (generated), reference/ (generated evidence)
supabase/   the database migrations of the reviews
public/     static files served as they are: icons, manifests, music
types/      shared TypeScript shapes (index.ts)
test/       the Vitest projects (see Development)
e2e/        Playwright browser tests of the built app
e2e-dev/    Playwright run against nuxt dev, failing on a Vue warning</code></pre>

    <h2>The shared modules</h2>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th class="module-col">Module</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in sharedModules" :key="m.file">
            <td>
              <code>{{ m.file }}</code><template v-if="serverOnly(m.file)"
                ><br /><em>server and tests only</em></template
              >
            </td>
            <td><RichText :text="m.role" /></td>
          </tr>
        </tbody>
      </table>
    </div>

    <aside class="note charm">
      <span class="note-title">The one import rule</span>
      <p>
        Nothing under <code>app/</code> may import
        <code>{{ SERVER_ONLY_TEXT }}</code>
        or <code>{{ ENTRIES_DIR }}</code>. They carry every entry, upcoming ones
        included, and would ship them to the browser. The server fetches through
        <code>$fetch</code>, which calls the API handler in-process, so the data
        never enters the client bundle.
        <code>test/unit/no-future-leak.test.ts</code> enforces it,
        <code>shared/server-only.ts</code> lists the modules and
        <code>test/server/server-only-modules.test.ts</code> checks the list
        against the imports, and components that need labels import the
        data-free <code>shared/word-labels.ts</code>.
      </p>
    </aside>

    <h2>The app</h2>
    <ul>
      <li>
        <strong>Pages:</strong> <code>/</code> (today's word),
        <code>/words/&lt;date&gt;</code> (one word's page, at the day it first
        opened), <code>/explore</code>, <code>/patterns</code>,
        <code>/parts</code>, <code>/parts/&lt;text&gt;</code>,
        <code>/kanji</code>, <code>/kanji/&lt;character&gt;</code>,
        <code>/kana</code>, <code>/learn</code>, <code>/progress</code> and
        <code>/docs/*</code> (this book). <code>/learn</code> holds flashcards
        of the open words, read from <code>/api/explore</code>, and of the kana.
        Where your reviews are set up, it holds those too, and
        <code>/progress</code> shows what they add up to. A catch-all answers
        any other address with a real <code>404</code> and is
        <code>noindex</code>. A page that cannot be rendered at all gives way to
        <code>app/error.vue</code>, which shows the same
        <code>ErrorBody</code> with the error's status and none of its details.
        Old links to <code>/game</code> and <code>/vocab/**</code> redirect to
        <code>/</code>, the old lessons under <code>/learn/*/**</code> to
        <code>/learn</code>, <code>/kana/cards</code> to the Learn page's kana,
        and <code>/words</code> itself, which lists no dates, to
        <code>/explore</code> (<code>routeRules</code> in
        <code>nuxt.config.ts</code>).
      </li>
      <li>
        <strong>Composables</strong> are <code>useAsyncData</code>-based, so the
        server renders with data. <code>useApiData</code> is the one place that
        fetches, turns a failure into a message and, on the server, into a
        <code>404</code>. It keeps the day's last answers in the tab's memory
        (<code>app/utils/kept-answers.ts</code>), so Back draws a page whole and
        lands where the reader was. <code>useDailyWord</code>,
        <code>usePartsIndex</code>, <code>usePart</code>,
        <code>useKanjiIndex</code>, <code>useKanji</code>,
        <code>useExplore</code>, <code>usePatterns</code> and
        <code>useCatalogue</code> are each a call to it. A call may pass
        <code>transform</code> to keep only what the page reads, so the page's
        <code>__NUXT_DATA__</code> stays small. The kanji and parts indexes keep
        one short row per item: the reader sees the page's list of links, not
        that data. Any other <code>/api</code> path answers the same short JSON
        <code>404</code> as the endpoints do. <code>useReviews</code>,
        <code>useProgress</code>, <code>usePracticeSaving</code> and
        <code>usePractice</code> stand apart: they fetch in the browser only, so
        the HTML of <code>/learn</code> and <code>/progress</code> holds none of
        your answers. <code>useRelatedWords</code> is the one call that passes
        <code>quiet</code>, because its failure must never make the page a
        <code>404</code>. The others do one job each.
        <code>usePageSeo</code> works with <code>useSiteUrl</code>, the
        canonical origin. <code>useSiteTheme</code> and <code>useBgm</code> are
        the season and the music, and <code>useDropdown</code> is the open state
        of their panels in the header. <code>useIndexFilter</code> is the
        find-as-you-type box of the kanji and parts indexes, and
        <code>useShowAll</code> their “Show all” folds.
        <code>useNewDay</code> turns today's word, the date in the header, the
        reviews and the practice count with the day in Japan.
        <code>useAppStart</code> starts the season check, the music and the
        icon, once, from <code>app.vue</code> or <code>error.vue</code>.
      </li>
      <li>
        <strong>Links:</strong> the code of a page is fetched when a pointer or
        focus reaches a link to it, not for every link on screen (the phone menu
        fetches its few as it opens).
      </li>
      <li>
        <strong>Components</strong>, by where they are used:
        <ul>
          <li>
            <strong>A word's page:</strong> <code>WordEntryView</code> (one
            entry, with its pitch accent), <code>PitchDiagram</code> (a reading
            with its accent drawn over it), <code>RelatedWords</code>,
            <code>WordReferences</code> (the words JMdict points a sense at) and
            <code>SoundAlikes</code> (the words read alike, with their accents).
          </li>
          <li>
            <strong>Its sentences:</strong> <code>ExampleList</code> (a word's
            example sentences with their credit, on its page and on a card),
            <code>SentenceText</code> (a sentence, the word marked or left out),
            <code>SentenceLinks</code> and <code>SentenceNote</code> (its
            credit).
          </li>
          <li>
            <strong>Kanji, kana and parts:</strong>
            <code>KanjiStrokes</code> (a kanji's strokes, one frame each),
            <code>KanaStrokes</code> (a kana's strokes, loaded when a reader
            opens them) and <code>PracticeToggle</code> (the practice switch on
            a kanji page, which keeps nothing).
          </li>
          <li>
            <strong>The parts and kanji indexes:</strong>
            <code>GroupedIndex</code> splits each into the recurring and the
            once-seen. Its find-as-you-type filter searches what the page
            already holds, and each long list is folded behind “Show all”.
          </li>
          <li>
            <strong>Explore and Patterns:</strong> <code>WordFilters</code> (the
            filter form of Explore), <code>SearchField</code> (the search box of
            the front page and Explore),
            <code>ClearFiltersButton</code> (Explore's reset) and
            <code>ShowAllButton</code> (the “Show all” fold of a long list on
            Patterns). <code>ReadingChangeRow</code> is one changed reading on
            Patterns: its part, its base and reading, and example words.
          </li>
          <li>
            <strong>The flashcards of <code>/learn</code>:</strong>
            <code>FlashDeck</code>, <code>ModePicker</code> and
            <code>FlashHelp</code>, whose state is <code>useFlashDeck</code>.
            <code>StylePicker</code> is how the cards ask, kept in
            <code>useCardStyle</code>, and <code>CardOptions</code> folds both
            pickers on a phone. <code>FlashQuiz</code> and
            <code>WordQuiz</code> are the choices or the box a card is answered
            in, built by <code>app/utils/quiz.ts</code>.
          </li>
          <li>
            <strong>The Learn page's views:</strong>
            <code>LearnToday</code> and <code>LearnBrowse</code> (its two views
            of words), <code>LearnKanji</code> (its view of the kanji) and
            <code>LearnKana</code> (its view of the kana). The two views of
            words share <code>FlashAnswer</code> (a card's answer side),
            <code>LevelPicker</code> (the level links) and
            <code>FlashMore</code> (the links and sentence under an answer).
          </li>
          <li>
            <strong>A card's answer:</strong> <code>KanjiAnswer</code> with
            <code>KanjiCredit</code>, and <code>KanaAnswer</code>, are the
            answer sides of the kanji and the kana, in the free cards and the
            reviews. <code>KanjiRetry</code> stands where a part of a kanji's
            card could not be loaded. <code>PracticeGrade</code> is your “knew
            it” or “missed” under a free card that was only turned.
            <code>LearnSentence</code>
            is a card's first sentence, read only when asked for.
          </li>
          <li>
            <strong>Reviews:</strong> <code>ReviewTrouble</code> (why your
            reviews or progress could not be shown) and
            <code>SignInAgain</code> (the link that asks for a sign-in that ran
            out). A set has <code>ReviewMissed</code> (what a set missed),
            <code>StreakStrip</code> (the streak and the goal in one line, over
            the reviews) and <code>HanamaruMark</code> (the flower drawn at the
            end of a good set).
          </li>
          <li>
            <strong>The numbers on <code>/progress</code>:</strong>
            <code>ProgressBar</code> (the dual-layer seen and well-known bar),
            <code>ProgressKey</code> (what its tones mean) and
            <code>StatTile</code> (a number over its name).
            <code>ProgressTable</code> is a bar and its numbers for each level
            or school grade, and <code>ProgressChart</code> the reviews of each
            day.
          </li>
          <li>
            <strong>The rest of <code>/progress</code>:</strong>
            <code>ProgressDeck</code> (the kanji's or the kana's own reviews),
            <code>ProgressPractice</code> (what the answers on one free deck add
            up to), <code>ProgressStreak</code>, <code>ProgressPath</code> and
            <code>ProgressStamps</code> (the streak, the levels and the
            milestones). <code>MeterBar</code> shows how far a count is towards
            a number.
          </li>
          <li>
            <strong>The frame of every page:</strong> <code>AppShell</code> (the
            header, backdrop and footer every page sits in),
            <code>AppHeader</code>, <code>AppFooter</code>,
            <code>SeasonButton</code>, <code>BgmControl</code> and
            <code>SeasonalEffects</code>.
          </li>
          <li>
            <strong>The top of a page:</strong> <code>PageHero</code> (the
            kicker, title, rule and lede) and <code>TermHeader</code> (the
            kicker, the Japanese term and its lines, on a kanji or part page).
            <code>JumpNav</code> is the sticky bar of links to a page's
            sections, on a word and on Patterns.
          </li>
          <li>
            <strong>Loading and failing:</strong> <code>PageSkeleton</code> (the
            placeholder while a page's data loads),
            <code>DetailFrame</code> (the back link, error card and placeholder
            around a word, part or kanji page) and
            <code>TrendingFallback</code> (the generic fetch-error card). The
            two error pages share <code>ErrorBody</code>, and
            <code>NotFoundActions</code> gives the ways on from a page that does
            not exist.
          </li>
          <li>
            <strong>Small shared pieces:</strong> <code>PhoneFold</code> (detail
            a phone folds behind one button), <code>HintList</code> (the
            one-line explanations under a control or a section) and
            <code>LinkRow</code> (a row of chips whose choice is in the
            address). <code>PitchCredit</code> is the accents' source, under
            every page that shows one. <code>JaText</code> is text that mixes
            English and Japanese, each Japanese run tagged
            <code>lang="ja"</code>.
          </li>
          <li>
            <strong>Charms:</strong> <code>OmamoriCharm</code> is a hanging
            charm of <code>/kana</code>, which swings through
            <code>useCharmSwing</code>. It swings when a mouse arrives, never on
            focus or touch, and never when it holds controls.
            <code>CharmCord</code> is the cord and knot a charm hangs from.
          </li>
          <li>
            <strong>This book:</strong> <code>DocsBook</code> (a docs page),
            <code>DocsContents</code>, <code>DocDiagram</code>,
            <code>CatalogueRange</code>, <code>CommandTable</code>,
            <code>RichText</code> (the light markup in tables),
            <code>ColorSwatchBadge</code> and <code>ErrorStateHeading</code>.
          </li>
          <li>
            <strong>Primitives:</strong> small local
            <code>U*.vue</code> components mimic the <code>@nuxt/ui</code> API.
            The project does not depend on it.
          </li>
        </ul>
      </li>
      <li>
        <strong>SEO:</strong> the pages call <code>usePageSeo</code> (title,
        description, canonical, Open Graph, <code>noindex</code> for error
        states); the not-found page sets its own <code>noindex</code> head with
        <code>useSeoMeta</code>. URLs are absolute:
        <code>NUXT_PUBLIC_SITE_URL</code>, else the request origin.
      </li>
      <li>
        <strong>SSR errors:</strong> a server fetch that fails with
        <code>400</code>/<code>404</code> makes the HTTP response a
        <code>404</code> and is not logged; any other failure is. A skeleton
        shows only while a client-side fetch is pending;
        <code>TrendingFallback</code> shows on failure (<NuxtLink
          to="/docs/error-states"
          >all the states</NuxtLink
        >).
      </li>
    </ul>

    <h2 id="reviews">Your reviews</h2>
    <p>
      They are a view of <code>/learn</code>, whose HTML holds none of your
      data: only whether the reviews are set up
      (<code>server/middleware/reviews.ts</code>). The data is behind
      <code>/api/review</code>, <code>/api/review/undo</code> to take an answer
      back, <code>/api/review/practice</code> for the free flashcards and, for
      the progress page, <code>/api/review/progress</code>, which are never
      cached and answer only when you are signed in:
    </p>
    <ol>
      <li>
        A sign-in service stands in front of those paths and of
        <code>/review</code>, which only leads to the Learn page once you have
        signed in, so the app holds no password (<NuxtLink
          to="/docs/development#reviews"
          >Setting up the reviews</NuxtLink
        >).
      </li>
      <li>
        <code>server/utils/review-access.ts</code> checks the signed token again
        on every request (its signature, issuer, audience, expiry and email) and
        answers a <code>403</code> without a valid one, or a
        <code>404</code> when the reviews are not set up.
      </li>
      <li>
        <code>server/utils/review-store.ts</code> asks the database with a key
        only the server holds. The tables refuse every other key.
      </li>
    </ol>
    <p>
      The database holds each card's name (a word's day, a kanji or a kana), its
      place in the schedule and the answers given. The only text of a card it
      holds is a mix-up: a miss on a card with choices keeps the right choice
      and the wrong one you picked. The words have tables of their own; the
      kanji and the kana share a pair, told apart by their deck. An answer on a
      free flashcard is a row of its own (the word's day, the kanji or the kana,
      and whether it was known) and never moves the schedule. The Learn page
      asks whether you are signed in before it sends one. If you are not, the
      answer never leaves the browser.
      <code>shared/review.ts</code> works out the schedule (a form of SM-2), how
      the days away fit the last answers, which due cards come first and the
      pace of new cards. <code>server/utils/weak-cards.ts</code> picks a
      revision, and <code>app/utils/session.ts</code> orders a set. Each answer
      carries an id of its own, so one sent twice counts once. It also keeps
      where its card stood before, so the last one can be undone. The progress
      page is counted from the same rows and stores nothing more, and so are the
      streak, the points and the stamps (<code>shared/streak.ts</code>); what is
      left today comes from the function the reviews themselves ask, so the two
      agree. The tables are in <code>supabase/migrations/</code>.
    </p>

    <h2 id="caching">Caching</h2>
    <p>
      Your reviews aside, no answer depends on who asks, so every successful
      page and API answer stays the same until the next midnight in Japan, when
      the day's word opens.
      <code>server/plugins/day-cache.ts</code> marks each successful
      <code>GET</code> with <code>s-maxage</code> set to the seconds left until
      then (<code>server/utils/day-cache.ts</code>), so a CDN serves it without
      running the app and the copy expires at the moment a new word opens. It
      sets no <code>stale-while-revalidate</code>, which would show yesterday's
      word after the day had turned, and it never marks an error. The exception
      is the share image, which never changes once its day has opened and so
      keeps longer. Drawing one is the costliest route, so the server keeps in
      memory the rendered image of the last
      {{ OG_IMAGE_CACHE_MAX_ENTRIES }} days it was asked for. Its rule is in
      <code>shared/endpoints.ts</code> and the
      <NuxtLink to="/docs/api">API</NuxtLink>
      chapter. The season is applied in the browser, never in the HTML, which is
      why a cached page is safe. Without a CDN that honours
      <code>s-maxage</code> every request runs the app, which is correct but
      slower, which is why the server keeps its own copy (below).
    </p>
    <p>
      <strong>In-process response cache.</strong> Whatever sits in front of the
      Node server (a CDN, a reverse proxy or nothing), the first request for a
      page or answer renders it and the rest are served from memory
      (<code>server/middleware/response-cache.ts</code>, with
      <code>server/utils/response-cache.ts</code>). A copy lives exactly as long
      as the <code>s-maxage</code> above, read from the same function
      (<code>dayCacheMs</code>), and is timed from when its request
      <em>began</em>, so it never survives the midnight that opens a new word.
      Only a <code>200</code> that the day-cache plugin marked is kept, never an
      error, a route with its own <code>cache-control</code>, a response with a
      cookie or a <code>Vary</code> beyond <code>Accept-Encoding</code>, and the
      pages' in-process calls to the API are left alone. The key is the host,
      the forwarding headers and the path with its query sorted, since pages
      carry absolute URLs. The store keeps at most
      {{ RESPONSE_CACHE_MAX_ENTRIES }} copies and
      {{ RESPONSE_CACHE_MAX_BYTES / 1024 / 1024 }} MB, the least recently used
      first. Each copy is compressed once, when it enters the cache (brotli and
      gzip, skipped under {{ RESPONSE_CACHE_MIN_COMPRESS_BYTES }} bytes). The
      request that rendered it is answered from that copy too. So the first
      reader (often the proxy in front, which then stores it) gets the
      compressed body, marked <code>X-Cache: miss</code>. A hit serves the
      stored encoding with <code>Vary: Accept-Encoding</code>, an
      <code>ETag</code> (so <code>If-None-Match</code> gets a <code>304</code>)
      and <code>X-Cache: hit</code>, so a proxy can pass it through. A hit costs
      a map lookup, not a render. Nitro's own cache handler was not used: it
      cannot expire at a day boundary or keep a past day longer, keeps no bound
      and stores nothing compressed. Static files are the other half:
      <code>compressPublicAssets</code> writes a <code>.br</code> and a
      <code>.gz</code> beside each at build time, the hashed
      <code>/_nuxt/**</code> files are sent
      <code>public, max-age=31536000, immutable</code> by the Node server
      itself, and the icons in <code>public/</code> keep a day
      (<code>PUBLIC_FILE_CACHE_CONTROL</code>). Where a CDN fronts short-lived
      instances (<code>onServerlessHost()</code> in <code>shared/host.ts</code>,
      or <code>SERVERLESS=1</code>) both are switched off: the CDN compresses
      and caches, so the in-process cache and the <code>.br</code> and
      <code>.gz</code> files would only cost memory and build size.
    </p>
    <p id="crawlers">
      <strong>Crawlers.</strong> Rendering a page costs CPU time, so the app is
      built to answer a crawler without it. A CDN keeps every page after its
      first request, a past day's for {{ PAST_DAY_CACHE_DAYS }} days and any
      other until midnight in Japan, so only the first request for a URL is
      rendered. Four guards keep a crawler from making URLs new.
      <code>robots.txt</code> turns away the bulk scrapers and asks the rest to
      wait, to stay off the API and to skip query strings (the share image stays
      allowed). The same scraper list is enforced by
      <code>server/middleware/bot-guard.ts</code>, which answers
      <code>403</code> to one that ignores the file.
      <code>server/middleware/query-guard.ts</code> answers a page request with
      a trailing slash, or with a query parameter its path does not read, with a
      <code>301</code> to the clean address. The names each path reads are
      <code>PAGE_QUERY_KEYS</code>. So <code>?x=1</code>, <code>?x=2</code> and
      the like cost one cached page and a cheap redirect each, not a render
      each. New values of a parameter a page does read are new pages: the rate
      limiter counts them with the API's requests (<NuxtLink
        to="/docs/api#rate-limit"
        >API</NuxtLink
      >). A <code>404</code> is kept by a CDN until midnight too, so a made-up
      path costs one render a day. The share-image route draws at most a fixed
      number of new images a minute per instance
      (<code>OG_RENDERS_PER_MINUTE</code>) and answers <code>429</code> beyond
      it. The rate limiter keeps its count in one instance's memory, so with
      several instances it only softens a burst.
    </p>
    <p>
      <strong>Headers on every response.</strong> One Nitro plugin
      (<code>server/plugins/response-headers.ts</code>) sets
      <code>X-Content-Type-Options: nosniff</code>,
      <code>Referrer-Policy: strict-origin-when-cross-origin</code>,
      <code>X-Frame-Options: DENY</code>,
      <code>Permissions-Policy: camera=(), microphone=(), geolocation=()</code>,
      <code>Cross-Origin-Opener-Policy: same-origin</code>,
      <code>Cross-Origin-Resource-Policy: same-origin</code> (the share image is
      <code>cross-origin</code>) and <code>Content-Security-Policy</code> (the
      list is <code>SECURITY_HEADERS</code>) on pages, answers, errors, files
      and the cache's hits alike, and removes <code>X-Powered-By</code>. On an
      HTTPS request (a TLS socket, or <code>X-Forwarded-Proto: https</code> from
      the proxy) it also sends
      <code>Strict-Transport-Security</code> (<code>HSTS_HEADER</code>). The
      policy closes framing, <code>&lt;base&gt;</code>, forms and plugins, and
      lets a page load connections, images, fonts and sound only from this
      origin. The share image stays fetchable by crawlers. Scripts are closed
      too, by a <code>&lt;meta&gt;</code> policy on each page
      (<code>server/plugins/script-policy.ts</code>): only files from this
      origin and the page's own inline scripts may run. Those are hashed from
      the HTML as it is rendered, so no hash is copied by hand and none can
      drift. Any method other than <code>GET</code> or <code>HEAD</code> on a
      page or file is a <code>405</code> with
      <code>Allow: GET, HEAD</code>
      (<code>server/middleware/method-guard.ts</code>); <code>/api</code> keeps
      its own <code>404</code>. A <code>HEAD</code> is routed as the
      <code>GET</code> it asks about. An error on <code>/api</code>, the share
      image, <code>robots.txt</code> or the sitemap is short JSON without the
      request's URL (<code>server/plugins/error-body.ts</code>). The same plugin
      turns a long public <code>cache-control</code> that
      <code>nuxt.config.ts</code> gives <code>/audio</code>,
      <code>/light</code> and <code>/dark</code> into <code>no-store</code> on
      an error, so a proxy never keeps a missing file.
    </p>
    <p>
      A day that has already passed is the one exception: its page, and its
      <code>/api/daily-word</code> and <code>/api/related</code> answers, are
      kept for {{ PAST_DAY_CACHE_DAYS }} days. Its word cannot change, but a
      crawler walks every word page, and rendering all of them again at each
      midnight would waste CPU time. The cost is that the related list beside an
      old word can be that many days behind a word that has just opened.
    </p>
    <p>
      A build can go further and write those pages to disk. It prerenders
      <code>/words/&lt;date&gt;</code> for every day before today
      (<code>scripts/lib/past-day-routes.ts</code>, read by
      <code>nuxt.config.ts</code>) when <code>PRERENDER_PAST_DAYS</code> asks
      for it (<NuxtLink to="/docs/development#environment"
        >Development</NuxtLink
      >
      says when to set it), and the server serves those files without running
      the app. Today and every later day stay dynamic, so an upcoming word is
      still a <code>404</code>. The related lists on a prerendered page are as
      of the build. The same responses carry <code>CDN-Cache-Control</code>, the
      header a CDN reads first, and <code>robots.txt</code> turns bulk scrapers
      away, AI and SEO crawlers alike, and the sitemap lists only the newest
      days, so a crawler does not walk every date route.
    </p>
    <p>
      This saves invocations, not computation: with every entry in memory a
      patterns, parts or explore answer takes a few milliseconds. The one
      in-process exception is the answers that depend only on the day: the
      patterns, parts and kanji indexes, the catalogue's coverage and the
      sitemap's paths. <code>shared/day-memo.ts</code> keeps one slot per
      answer, keyed by the Japan date. The first request of a day computes the
      answer, the rest reuse it, and a new day replaces it. The related,
      kanji-detail and part answers also depend on the entry, kanji or part
      asked for. They keep one answer per key for that day instead, up to
      {{ KEYED_MEMO_MAX_KEYS }} keys (the oldest is dropped first), and a new
      day clears them all. Each instance keeps its own copy, and an answer is
      identical to an unmemoized computation.
    </p>
    <p>
      <strong>Memory.</strong> The entries, the kanji references and the
      share-image fonts are imported as usual, but a production build does not
      compile them into the server's code, which would keep their source text in
      memory for the life of the process. <code>scripts/lib/data-files.ts</code>
      writes them as files in the server's own output directory, read once when
      first needed. That directory is never served, so an upcoming word is no
      easier to reach. Node also holds on to freed memory by default: with
      little memory, start it with
      <code>--max-semi-space-size=2 --optimize-for-size</code>, which costs some
      speed on an uncached page.
    </p>
    <p>
      The background music in <code>/audio</code> is kept by the browser for
      {{ AUDIO_CACHE_DAYS }} days. It is not marked <code>immutable</code>: the
      track file names are not hashed, so a track replaced under the same name
      would otherwise never be fetched again.
    </p>

    <h2>Conventions</h2>
    <ul>
      <li>
        <strong>No service layer.</strong> The server holds no state of its own
        beyond the day memos and the response cache in the Caching section. Your
        reviews aside, it calls nothing outside the process: the daily words are
        in-repo data, so handlers read them through <code>shared/</code>.
      </li>
      <li>
        <strong>Configuration</strong> is optional environment variables, listed
        in <NuxtLink to="/docs/development#environment">Development</NuxtLink>.
        The site URL is read from <code>runtimeConfig.public</code> by
        <code>siteOrigin()</code> in <code>server/utils/site-url.ts</code>. The
        data scripts run under plain <code>node</code> and need no credentials.
      </li>
      <li><strong>Types</strong> live in <code>types/index.ts</code>.</li>
      <li>
        <strong>State</strong> is local (<code>ref</code>,
        <code>computed</code>); there is no global store. Only
        <template v-for="(key, i) in storageKeys" :key="key"
          >{{ i ? ", " : "" }}<code>{{ key }}</code></template
        >
        ever sit in a reader's <code>localStorage</code>.
      </li>
      <li>
        <strong>One implementation.</strong> Before writing a second copy of a
        handler, composable, page shell or script step, use or extend the helper
        that already does it. API answers have <code>ok</code>,
        <code>notFound</code>, <code>badRequest</code> and
        <code>parseQuery</code> (<code>server/utils/</code>), and fetching has
        <code>useApiData</code>. A page's header, backdrop and footer are
        <code>AppShell</code>, and the data scripts share
        <code>scripts/lib/</code>. A number or name the rules turn on goes in
        the <code>shared/</code> module that owns it (see below).
        <code>test/server/single-source.test.ts</code> fails when one of those
        facts is typed again elsewhere, and
        <code>test/server/copied-code.test.ts</code> when a block of code is
        written twice.
      </li>
      <li><strong>Package manager</strong> is <code>pnpm</code> only.</li>
    </ul>

    <h2 id="single-sources">Single sources of truth</h2>
    <p>
      A fact is written once, in code, and everything else reads it. Prose that
      explains something stays hand-written, once per audience, and points here
      instead of restating the fact. A number, a version, a count, a size or a
      list of names in prose is a fact, so it is generated, not typed (the
      <NuxtLink to="/docs/development#docs">Development</NuxtLink> chapter says
      how). The rule (often called DRY) applies in these places:
    </p>
    <ul>
      <li>
        <strong>Code.</strong> One implementation per job, and a constant the
        rules turn on lives in the <code>shared/</code> module that owns it (see
        <em>One implementation</em> above).
      </li>
      <li>
        <strong>Data.</strong> Entries in <code>data/words/</code> and
        <code>data/reference/</code> are generated, never edited by hand. A
        wrong value is fixed in its source or in the parser, then regenerated
        (<NuxtLink to="/docs/authoring">Adding and fixing words</NuxtLink>), and
        a test fails when a committed entry differs from what the generator
        derives (<NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink>).
      </li>
      <li>
        <strong>Citations.</strong> A page that shows data from a source also
        shows that source's credit line, read from
        <code>shared/sources.ts</code>, never retyped: the kanji page and the
        kana guide credit KanjiVG, the word page credits Tatoeba and Wiktionary.
        A snapshot's <code>meta</code> names the exact release, size and
        checksum it was read from, and a test fails if the two drift. When a
        source is added or a page starts using one, the credit goes on that page
        in the same change.
      </li>
      <li>
        <strong>Facts the pages state</strong> are read from code or data, as
        the table below shows; the rule for the docs is in
        <NuxtLink to="/docs/development#docs">Development</NuxtLink>.
      </li>
    </ul>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Fact</th>
            <th>Written once in</th>
            <th>Read by</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in sources" :key="row.fact">
            <td>{{ row.fact }}</td>
            <td>
              <code>{{ row.file }}</code>
            </td>
            <td><RichText :text="row.readers" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      To add a data source, add it to <code>shared/sources.ts</code>; it then
      appears in Data integrity and the README. The footer names only the two
      sources whose licence calls for a visible credit, so add a line there by
      hand if a new one needs it. To add an endpoint, add the handler under
      <code>server/api/</code> (or <code>server/routes/</code>), its path in
      <code>shared/routes.ts</code> and an entry in
      <code>shared/endpoints.ts</code>; a test fails until both exist. How the
      docs are kept in step is in
      <NuxtLink to="/docs/development#docs">Development</NuxtLink>.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import DocDiagram from "../../components/DocDiagram.vue";
import CatalogueRange from "../../components/CatalogueRange.vue";
import RichText from "../../components/RichText.vue";
import type { DiagramSpec } from "../../utils/diagram";
import pkg from "~~/package.json";
import { AUDIO_CACHE_DAYS, PAST_DAY_CACHE_DAYS } from "~~/shared/endpoints";
import {
  KEYED_MEMO_MAX_KEYS,
  RESPONSE_CACHE_MAX_BYTES,
  OG_IMAGE_CACHE_MAX_ENTRIES,
  RESPONSE_CACHE_MAX_ENTRIES,
  RESPONSE_CACHE_MIN_COMPRESS_BYTES,
} from "~~/shared/limits";
import {
  ENTRIES_DIR,
  SERVER_ONLY_MODULES,
  SERVER_ONLY_TEXT,
} from "~~/shared/server-only";
import { stackOf } from "~~/shared/stack";
import { STORAGE_KEYS } from "~~/shared/storage-keys";

const stack = stackOf(pkg);

const storageKeys = Object.values(STORAGE_KEYS);

/** Whether a row of the module table is one `app/` may not import. */
const serverOnly = (file: string): boolean =>
  (SERVER_ONLY_MODULES as readonly string[]).includes(
    file.replace(/\.ts$/, ""),
  );

const system: Required<DiagramSpec> = {
  nodes: [
    { id: "reader", label: "Reader", col: 0, row: 1, kind: "actor" },
    { id: "pages", label: "Pages", sub: "app/ (Nuxt, SSR)", col: 1, row: 1 },
    { id: "api", label: "API", sub: "server/ (Nitro)", col: 2, row: 1 },
    {
      id: "shared",
      label: "Modules",
      sub: "shared/words, parts…",
      col: 3,
      row: 1,
    },
    {
      id: "words",
      label: "Entries",
      sub: "data/words/*.json",
      col: 3,
      row: 2.4,
      kind: "store",
    },
  ],
  edges: [
    { from: "reader", to: "pages", label: "HTML" },
    { from: "pages", to: "api", label: "$fetch\nin-process" },
    { from: "api", to: "shared" },
    { from: "shared", to: "words", label: "open days only" },
    {
      from: "pages",
      to: "shared",
      kind: "never",
      out: "t",
      into: "t",
      label: "never imports",
    },
  ],
  groups: [{ label: "Server only", ids: ["api", "shared", "words"] }],
};

const sharedModules = [
  {
    file: "words.ts",
    role: "The catalogue (`WORD_ENTRIES`), JST date logic (`todayJst`…), the open-word gate (`openWords`), `entryForDate`, `payloadFor`.",
  },
  {
    file: "stored-words.ts",
    role: "How an entry is stored in `data/words/` and read back. Storing leaves out an example's `ja` where its furigana spells it, and its `form` where it is the entry's term (`storedExample`). Each part-of-speech tag is written as its JMdict code (`storedPos`). Loading puts all three back (`restoredEntry` and `restoredMonth`), given the code table from `data/reference/pos.json`. Data-free, so the generator, the loader and the tests share it.",
  },
  {
    file: "day-memo.ts",
    role: "`memoByDay`: a one-slot memo, keyed by the Japan date, for the answers that depend only on the day. `memoByDayAndKey`: the same per key (an entry, a kanji or a part), capped and cleared each day (see Caching).",
  },
  {
    file: "parts.ts",
    role: "`partsIndex(today)` and `partDetail(text, today)`: the morpheme index, derived from the entries' `morphemes`.",
  },
  {
    file: "kanji.ts",
    role: "`kanjiIndex(today)` and `kanjiDetail(char, today)`: KANJIDIC2's record of each kanji an open word is written with (`data/reference/kanji.json`) and the open words that use it. They add its KanjiVG strokes where the counts agree (`data/reference/strokes.json`) and the shapes KRADFILE lists it as containing (`data/reference/components.json`).",
  },
  {
    file: "explore.ts",
    role: "`exploreWords(filters, today, limit?, offset?)`: search and filters (several choices, any or all) with facet counts, sorted by `sort` before listing the `limit` matches after the first `offset`.",
  },
  {
    file: "related.ts",
    role: "`relatedWords(entry, today)`: the open words most like one entry. `referencesFor(entry, today)`: where the words JMdict points its sense at stand among the open words.",
  },
  {
    file: "patterns.ts",
    role: "`patternsFor(today)`: counts across the open words, including rendaku.",
  },
  {
    file: "sitemap.ts",
    role: "`sitemapXml()` and `robotsTxt()`: only open days, the newest of them, and a robots.txt that turns bulk scrapers away, AI and SEO crawlers alike.",
  },
  {
    file: "charm.ts",
    role: "`CHARM_CORD`, `CHARM_SILK` and `CHARM_GOLD`: the cord's outline and the charm's two fixed colours, for `CharmCord` and the share image. Data-free.",
  },
  {
    file: "og-card.ts",
    role: "`ogCard(entry, glyphs)`: the share image of one word as a tree satori draws: a charm in its day's season, with the credit of its sources under it. Takes the entry as an argument, so it is data-free.",
  },
  {
    file: "catalogue.ts",
    role: "The written range and count, computed from entry dates. Data-free.",
  },
  {
    file: "explore-query.ts",
    role: "Reads and writes the Explore filters as a URL query (comma-joined lists). Data-free.",
  },
  {
    file: "word-labels.ts",
    role: "`WORD_STRATA`, `STRATUM_KEYS`, `WORD_PROCESSES`, `POS_GROUPS` and `FREQUENCY_GROUPS` labels and definitions, `posGroupsOf()`, `frequencyOf()`, `isHedged()` and `HEDGED`, what a hedge is called. Data-free.",
  },
  {
    file: "meanings.ts",
    role: "`servedVocab()`: the corrections and enrichments applied to a word-list entry (with the row overrides in `scripts/lib/word-list.mjs`).",
  },
  {
    file: "seasons.ts",
    role: "The seasonal presets: `SEASONS`, `SEASON_IDS`, `DEFAULT_SEASON`, `seasonForDate()`.",
  },
  { file: "sources.ts", role: "Data sources, licences and credit lines." },
  {
    file: "host.ts",
    role: "`onServerlessHost()`: whether a CDN fronts short-lived instances, read by the build and the response cache.",
  },
  {
    file: "review.ts",
    role: "Spaced repetition: the answers, when each brings a card back, and how many new cards join a day.",
  },
  {
    file: "streak.ts",
    role: "Your streak, points, ranks and stamps, worked out from the saved answers.",
  },
  {
    file: "routes.ts",
    role: "`ROUTES` and `API_PREFIX`: every path the server answers, for the composables, the rate limiter, the cache rule and `robots.txt`.",
  },
  {
    file: "endpoints.ts",
    role: "What each route returns, the rate limit and the CDN cache rules.",
  },
  { file: "docs.ts", role: "The chapters of this book." },
  {
    file: "error-copy.ts",
    role: "The words of the error pages: the 404 page and `error.vue` read them.",
  },
  {
    file: "nav.ts",
    role: "`NAV_SECTIONS` (the header's links, their summaries and icons) and `SITE_MAP_SECTIONS` (the front page's map and the sitemap's paths).",
  },
  {
    file: "server-only.ts",
    role: "The import rule: `SERVER_ONLY_MODULES`, the modules `app/` may not import because they read every entry. A test derives the list from the imports and fails when it is wrong.",
  },
  {
    file: "japanese.ts",
    role: "What counts as a kanji (`KANJI_CHARS`, `kanjiIn()`, `hasKanji()`) and `katakanaToHiragana()`, for the kanji records, the search and the data scripts.",
  },
  {
    file: "search-text.ts",
    role: "`foldForSearch()`, `searchFor()` and `soundOf()`: how a typed query is read (lower-case hiragana, plus the kana a romaji query reads as, matched by sound). Explore's search and the kanji and parts filters share it. Data-free.",
  },
  {
    file: "jlpt.ts",
    role: "`JLPT_LEVELS`, `JLPT_RANGE` and the names of the level snapshots (`referenceFile()`).",
  },
  {
    file: "stack.ts",
    role: "`stackOf()`: the Node range and framework versions, read from `package.json`.",
  },
  {
    file: "count.ts",
    role: "`countWord()` and `andList()`: a count (“four”) and a list of names as prose says them, so a chapter can say how many, and which, without typing them. `wordNoun()` gives the noun after a count (“word” or “words”).",
  },
  {
    file: "wording.ts",
    role: "How the text is written: `SENTENCE_WORDS`, `PLAIN_WORDS` and `HARD_TERMS`, which the wording check applies.",
  },
  {
    file: "audio.ts",
    role: "The music's loudness and crossfade (`BGM_LOUDNESS_LUFS`, `BGM_CROSSFADE_MS`) and how the scene follows it (`BGM_LEVEL_PROPERTY`, `BGM_LEVEL_HZ`).",
  },
  {
    file: "limits.ts",
    role: "The numbers the rules turn on. For words and pages: `MAX_PART_LENGTH`, `MAX_QUERY_LENGTH`, the Explore page size and maximum, the related-words limit, weight and minimum score, `MAX_EXAMPLES`, `STROKE_SQUARE`, and the Patterns combination sizes and example limit. For the server: the response cache's bounds and the share-image render budget (`OG_RENDERS_PER_MINUTE`).",
  },
  {
    file: "jst.ts",
    role: "The date in Japan: `JST_OFFSET_MS`, `DAY_MS`, `toJst()`, and `isValidIsoDate()`.",
  },
  {
    file: "favicons.ts",
    role: "The favicon swap for the colour mode, written once as source: the boot script defines it and `useAppStart` calls it on a toggle.",
  },
  {
    file: "storage-keys.ts",
    role: "`STORAGE_KEYS`, the only keys in a reader's `localStorage`.",
  },
];

const sources = [
  {
    fact: "Data sources, licences, credit lines, the revision permalink",
    file: "shared/sources.ts",
    readers: "The footer, each entry's citation, Data integrity, the README",
  },
  {
    fact: "Where a stroke order or an accent comes from: the release or commit, its size and checksum",
    file: "`scripts/build-strokes-reference.mjs`, `scripts/build-pitch-reference.mjs`",
    readers:
      "The snapshots' `meta` (the kana snapshot reuses the kanji one), the tests that hold each snapshot to its source",
  },
  {
    fact: "The name of a pitch pattern and how a reading is drawn with its accent",
    file: "app/utils/pitch.ts",
    readers:
      "The word page, the front page, the kana guide, Explore's filters and the pitch builder",
  },
  {
    fact: "The attributes and the level property that tell the scene the music is playing and how loud",
    file: "shared/audio.ts",
    readers:
      "`useBgm`, the stylesheet (a test keeps the two in step) and Seasons",
  },
  {
    fact: "HTTP routes: the paths",
    file: "shared/routes.ts",
    readers:
      "The composables, the rate limiter, the cache rule, `robots.txt`, the share-image link and `shared/endpoints.ts`",
  },
  {
    fact: "HTTP routes: what each returns",
    file: "shared/endpoints.ts",
    readers: "The API chapter",
  },
  {
    fact: "Word range and count",
    file: "data/words/",
    readers:
      "`GET /api/catalogue` (from `shared/catalogue.ts`), which every chapter that quotes the range reads",
  },
  {
    fact: "Season palettes, months, motifs",
    file: "shared/seasons.ts",
    readers: "The CSS (a test keeps it in step), Seasons, Colour and shape",
  },
  {
    fact: "The date in Japan: the offset and the length of a day",
    file: "shared/jst.ts",
    readers:
      "`todayJst()`, `seasonForDate()`, the cache lifetime in `server/utils/day-cache.ts`",
  },
  {
    fact: "The rate limit and the CDN cache rules",
    file: "shared/endpoints.ts",
    readers:
      "The rate limiter, `nuxt.config.ts`, the share-image route, the API and Architecture chapters",
  },
  {
    fact: "The numbers the rules turn on (related words, examples, part length)",
    file: "shared/limits.ts",
    readers:
      "The code that applies them, the tests and the Daily words chapter",
  },
  {
    fact: "How an entry is stored in `data/words/`, and read back with each example's `ja`",
    file: "shared/stored-words.ts",
    readers:
      "The generator (`scripts/lib/word-entry.mjs`), `shared/words.ts`, the content tests",
  },
  {
    fact: "The `localStorage` keys",
    file: "shared/storage-keys.ts",
    readers:
      "The buttons and composables that write them, the inline script in `nuxt.config.ts`, the docs",
  },
  {
    fact: "The Node range and the framework versions",
    file: "package.json (read through `shared/stack.ts`)",
    readers: "The Architecture and Development chapters, the README",
  },
  {
    fact: "The music's loudness and crossfade",
    file: "shared/audio.ts",
    readers:
      "The player, the Seasons chapter, the test that measures the tracks",
  },
  {
    fact: "The app's sections, their summaries and icons",
    file: "shared/nav.ts",
    readers:
      "`AppHeader` (desktop links, phone menu, active section), the front page's site map and the sitemap",
  },
  {
    fact: "The JLPT levels",
    file: "shared/jlpt.ts",
    readers:
      "The Explore filters, the data scripts, every chapter that names the range",
  },
  {
    fact: "Chapters, titles, summaries, order",
    file: "shared/docs.ts",
    readers:
      "The contents, each chapter's heading and SEO, the home page, the sitemap",
  },
];
</script>

<style scoped>
/* Wide enough for the longest file name, so none breaks at its hyphen. */
.module-col {
  width: 11rem;
}
</style>
