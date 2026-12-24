import { requestHeadersFor } from "../utils/security-headers";

/**
 * Headers for every response, whatever route or file made it, including
 * errors, the in-process response cache's hits and the build's files: the
 * security headers, no `x-powered-by`, and no long public `cache-control` on
 * an error, except the day-cached `404` of a page, which the day-cache plugin
 * marks with `CDN-Cache-Control` so a CDN keeps it. `nuxt.config.ts` gives `/audio`, `/light`
 * and `/dark` a long one before the file is looked up, so a missing file
 * would otherwise be kept by a proxy for as long as a real one.
 */
export default defineNitroPlugin((nitroApp) => {
  // A redirect ends the response before `beforeResponse` is called.
  nitroApp.hooks.hook("request", (event) => {
    setResponseHeaders(event, requestHeadersFor(event));
  });
  nitroApp.hooks.hook("beforeResponse", (event) => {
    const { res } = event.node;
    for (const [name, value] of Object.entries(requestHeadersFor(event)))
      res.setHeader(name, value);
    res.removeHeader("x-powered-by");
    const status = res.statusCode;
    if (
      (status < 200 || status >= 400) &&
      !(status === 404 && res.getHeader("cdn-cache-control")) &&
      /public/i.test(String(res.getHeader("cache-control") ?? ""))
    )
      res.setHeader("cache-control", "no-store");
  });
});
