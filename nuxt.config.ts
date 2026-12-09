import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { dataFiles } from "./scripts/lib/data-files";
import { pastDayRoutes } from "./scripts/lib/past-day-routes";
import {
  AUDIO_CACHE_CONTROL,
  PUBLIC_FILE_CACHE_CONTROL,
} from "./shared/endpoints";
import { seasonBootScript } from "./shared/seasons";
import { STORAGE_KEYS } from "./shared/storage-keys";

// The site's faces, served from the app itself; no request goes to a third
// party. Outfit comes from @fontsource (two Latin slices a weight). The two
// Japanese faces are our own subsets, cut to the characters the app can show
// and split into chunks (scripts/build-web-fonts.mjs, `pnpm
// assets:web-fonts`), because @fontsource's slices for them are some 480 rules
// the browser must parse before it paints. Weights match what the markup uses.
const FONT_CSS = [
  ...[400, 500, 600, 700].map((w) => `@fontsource/outfit/${w}.css`),
  "~/assets/css/web-fonts.css",
];

// Every browser that runs the app reads woff2, so the woff fallback each
// @fontsource rule lists is dropped before Vite copies it into the build.
const woff2Only = {
  name: "fontsource-woff2-only",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (!/@fontsource\/[^?]+\.css(\?|$)/.test(id)) return;
    return code.replace(/,\s*url\([^)]*\.woff\)\s*format\(["']woff["']\)/g, "");
  },
};

// satori (the share images) shapes text with harfbuzzjs, which reads its
// hb.wasm from beside its own script by a computed path that the file tracer
// cannot see, so the deployed server would lack it. Resolve it through satori
// (pnpm nests it) and ask Nitro to ship it.
const HARFBUZZ_WASM = createRequire(
  createRequire(import.meta.url).resolve("satori"),
).resolve("harfbuzzjs/hb.wasm");

// A past day's word cannot change, so the build writes its page once as a
// static file and the host serves it without running the app (a crawler that
// walks the archive then costs no compute). Rendering them all takes a few
// minutes, so only a production deploy does it: Vercel sets VERCEL, and
// PRERENDER_PAST_DAYS=1 asks for it elsewhere (a self-hosted build).
const PRERENDER_PAST_DAYS =
  process.env.PRERENDER_PAST_DAYS === "1" ||
  (Boolean(process.env.VERCEL) && process.env.PRERENDER_PAST_DAYS !== "0");

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2026-01-14",
  devtools: { enabled: true },
  css: [...FONT_CSS, "~/assets/css/tailwind.css"],
  modules: ["@nuxt/test-utils/module", "@nuxt/eslint", "@nuxt/hints"],
  app: {
    head: {
      htmlAttrs: { lang: "en" },
      meta: [
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
      ],
      // Every page sets its own title (usePageSeo); this wraps it.
      titleTemplate: "%s · NipponDaily",
      script: [
        {
          innerHTML: `(function() {
            ${seasonBootScript(STORAGE_KEYS.seasonChoice)}
            try {
              const theme = localStorage.getItem(${JSON.stringify(STORAGE_KEYS.colorTheme)});
              const isDark = theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
              const folder = isDark ? 'dark' : 'light';
              if (isDark) {
                document.documentElement.classList.add('dark');
              } else {
                document.documentElement.classList.remove('dark');
              }
              const updateLinkPaths = function() {
                const links = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]');
                for (let i = 0; i < links.length; i++) {
                  const link = links[i];
                  const currentHref = link.getAttribute('href');
                  if (currentHref) {
                    if (currentHref.indexOf('/favicon-light.ico') === 0 || currentHref.indexOf('/favicon-dark.ico') === 0) {
                      link.setAttribute('href', isDark ? '/favicon-dark.ico' : '/favicon-light.ico');
                    } else if (currentHref.indexOf('/light/') === 0) {
                      link.setAttribute('href', currentHref.replace('/light/', '/' + folder + '/'));
                    } else if (currentHref.indexOf('/dark/') === 0) {
                      link.setAttribute('href', currentHref.replace('/dark/', '/' + folder + '/'));
                    }
                  }
                }
              };
              updateLinkPaths();
              document.addEventListener('DOMContentLoaded', updateLinkPaths);
            } catch (_) {}
          })()`,
          type: "text/javascript",
        },
      ],
      link: [
        {
          rel: "icon",
          type: "image/x-icon",
          href: "/favicon-light.ico",
        },
        {
          rel: "icon",
          type: "image/png",
          sizes: "32x32",
          href: "/light/favicon-32x32.png",
        },
        {
          rel: "icon",
          type: "image/png",
          sizes: "16x16",
          href: "/light/favicon-16x16.png",
        },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/light/apple-touch-icon.png",
        },
        {
          rel: "manifest",
          href: "/light/site.webmanifest",
        },
      ],
    },
  },
  // Mapping the server ran the build out of memory at the default heap size;
  // nothing reads the maps.
  sourcemap: { server: false },
  nitro: {
    sourceMap: false,
    // Every static file is written next to a .br and a .gz copy at build time
    // and the server hands out the one the reader accepts, so nothing is
    // compressed while a request waits.
    compressPublicAssets: { gzip: true, brotli: true },
    // The entries and fonts are files the server reads, not code it keeps in
    // memory (scripts/lib/data-files.ts).
    rollupConfig: {
      plugins: [dataFiles(fileURLToPath(new URL(".", import.meta.url)))],
    },
    externals: { traceInclude: [HARFBUZZ_WASM] },
    prerender: {
      // The archive's links are not followed: the list below is the whole set.
      crawlLinks: false,
      failOnError: true,
      routes: PRERENDER_PAST_DAYS
        ? pastDayRoutes(fileURLToPath(new URL("./data/words", import.meta.url)))
        : [],
    },
  },
  routeRules: {
    // The daily game and the lesson/vocabulary pages were replaced by the
    // word of the day. Temporary (not 301) redirects, so old bookmarks and
    // links land on the front page without a browser caching the move forever.
    // The calendar was removed; Explore is where the rest of the words are.
    // The old lessons lived under /learn/<lesson>; /learn itself is now the
    // flashcards page, so only the paths below it are sent there (`/learn/**`
    // would match /learn too and send the page away).
    "/words": { redirect: { to: "/explore", statusCode: 302 } },
    "/game": { redirect: { to: "/", statusCode: 302 } },
    "/learn/*/**": { redirect: { to: "/learn", statusCode: 302 } },
    "/vocab/**": { redirect: { to: "/", statusCode: 302 } },
    // The background music: a browser keeps a track for a week. Not immutable,
    // since the file names are not hashed.
    // The icons and manifests in public/ are not hashed either: a day, after
    // which the browser revalidates with the file's ETag.
    "/light/**": { headers: { "cache-control": PUBLIC_FILE_CACHE_CONTROL } },
    "/dark/**": { headers: { "cache-control": PUBLIC_FILE_CACHE_CONTROL } },
    ...Object.fromEntries(
      ["/favicon.ico", "/favicon-light.ico", "/favicon-dark.ico"].map(
        (path) => [
          path,
          { headers: { "cache-control": PUBLIC_FILE_CACHE_CONTROL } },
        ],
      ),
    ),
    "/apple-touch-icon.png": {
      headers: { "cache-control": PUBLIC_FILE_CACHE_CONTROL },
    },
    "/audio/**": { headers: { "cache-control": AUDIO_CACHE_CONTROL } },
  },
  runtimeConfig: {
    // Server only. Set NUXT_TRUST_CF_CONNECTING_IP=true when the server is
    // reachable through Cloudflare alone: the rate limiter then counts by
    // CF-Connecting-IP.
    trustCfConnectingIp: false,
    public: {
      // The site's canonical origin, for absolute canonical/Open Graph URLs and
      // the sitemap. Optional: without it the origin of the request is used.
      // Overridable at runtime with NUXT_PUBLIC_SITE_URL.
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL ?? "",
    },
  },
  vite: {
    plugins: [woff2Only, tailwindcss()],
  },
  hints: {
    features: {
      lazyLoad: false,
    },
  },
});
