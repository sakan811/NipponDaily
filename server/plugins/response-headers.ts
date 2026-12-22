import { isHttps, securityHeadersFor } from "../utils/security-headers";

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
  nitroApp.hooks.hook("beforeResponse", (event) => {
    const { req, res } = event.node;
    const https = isHttps(
      Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted),
      req.headers["x-forwarded-proto"],
    );
    for (const [name, value] of Object.entries(
      securityHeadersFor({ path: event.path ?? req.url ?? "", https }),
    ))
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
