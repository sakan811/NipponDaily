<template>
  <DocsBook slug="api">
    <template #lede>
      A successful JSON answer is <code>{ success, data, timestamp }</code>, and
      an error <code>{ error, statusCode, statusMessage, message, data }</code>.
      Handlers live in <code>server/api/</code> and <code>server/routes/</code>,
      and this table is the list in <code>shared/endpoints.ts</code>.
    </template>

    <h2>Endpoints</h2>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th class="endpoint-col">Endpoint</th>
            <th>Returns</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="endpoint in API_ENDPOINTS"
            :key="`${endpoint.method} ${endpoint.path}`"
          >
            <td>
              <code>{{ endpoint.method }} {{ endpoint.path }}</code
              ><template v-if="endpoint.query"
                ><br /><code
                  ><template
                    v-for="(part, i) in endpoint.query.split(/(?=&)/)"
                    :key="i"
                    ><wbr v-if="i" /><JaText :text="part" /></template></code
              ></template>
            </td>
            <td><RichText :text="endpoint.returns" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      A successful answer, the owner's reviews aside, is cached until midnight
      in Japan, or longer for a day that has passed (<NuxtLink
        to="/docs/architecture#caching"
        >Caching</NuxtLink
      >, which also covers the in-process copy and its headers). A day's words
      are served only once it is open (<NuxtLink to="/docs/words"
        >Daily words</NuxtLink
      >); what each failure looks like on a page is in
      <NuxtLink to="/docs/error-states">Error and fallback states</NuxtLink>. A
      path under <code>/api</code> that is not in this list, including
      <code>/api</code> itself, answers a <code>404</code> in the error shape,
      never the HTML page.
    </p>

    <h2 id="rate-limit">Rate limit</h2>
    <p>
      An address that asks an <code>/api/</code> endpoint, the share image or a
      page with a query it reads (a search, a set) more than
      {{ RATE_LIMIT.limit }} times in {{ RATE_LIMIT.windowMs / 1000 }} seconds
      gets a <code>429</code> with <code>Retry-After</code>. The count is kept
      in memory, never stored, so each server instance counts alone; an address
      is dropped at the first sweep after its window ends (a sweep runs inside a
      request), and at most {{ RATE_LIMIT.maxKeys }} addresses are held (the
      oldest go first).
    </p>
    <p>
      The share image has a budget of its own: an image not already in memory is
      drawn only {{ OG_RENDERS_PER_MINUTE }} times a minute per server instance,
      and beyond that the route answers <code>429</code> with
      <code>Retry-After</code>. A user agent listed in
      <code>SCRAPER_AGENTS</code> gets a <code>403</code> on every path but
      <code>/robots.txt</code>, and a page asked with an unread query parameter
      or a trailing slash gets a <code>301</code> to the clean address. The
      reasons are in
      <NuxtLink to="/docs/architecture#crawlers"
        >Crawlers and the free tier</NuxtLink
      >.
    </p>
    <p>
      The address is the one that opened the connection, and an IPv6 address
      counts by its first half (its /64 prefix), since one client holds the
      whole range. Only when the peer is on this host or network (a proxy) is
      <code>X-Forwarded-For</code> read, from the right, taking the first public
      address; entries further left are the client's and ignored.
      <code>CF-Connecting-IP</code> is ignored unless
      <code>NUXT_TRUST_CF_CONNECTING_IP</code> is set (see
      <NuxtLink to="/docs/development#environment">Development</NuxtLink>).
    </p>

    <h2>Example</h2>
    <p><code>GET /api/daily-word?date=2013-05-04</code>, abridged</p>
    <pre
      class="charm charm--tile charm--scroll"
    ><code><JaText :text="example" /></code></pre>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import RichText from "../../components/RichText.vue";
import { API_ENDPOINTS, RATE_LIMIT } from "~~/shared/endpoints";
import { OG_RENDERS_PER_MINUTE } from "~~/shared/limits";

const example = `{
  "success": true,
  "data": {
    "entry": {
      "date": "2013-05-04",
      "term": "サンキュー",
      "kana": "サンキュー",
      "meaning": "thank you",
      "level": "N1",
      "pos": ["interjection (kandoushi)"],
      "priority": ["gai1"],
      "register": ["colloquial"],
      "pitch": [1],
      "stratum": "gairaigo",
      "processes": ["borrowing"],
      "headline": "サンキュー is borrowed from English thank you.",
      "morphemes": [
        { "text": "サンキュー", "reading": "サンキュー", "meaning": "English thank you" }
      ],
      "sources": [{ "quote": "Borrowed from English thank you." }],
      "wiktionaryDump": "2026-09-02"
    }
  },
  "timestamp": "2026-10-07T00:00:00.000Z"
}`;
</script>

<style scoped>
/* A long query string breaks at its `&`s, so the column can stay a share of the
   table instead of the width of the longest URL. */
.endpoint-col {
  width: 40%;
}
</style>
