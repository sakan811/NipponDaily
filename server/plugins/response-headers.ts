import { SECURITY_HEADERS } from "~~/shared/endpoints";

/**
 * Headers for every response, whatever route or file made it, including
 * errors, the in-process response cache's hits and the build's files: the
 * security headers, no `x-powered-by`, and no long public `cache-control` on
 * anything that is not a success. `nuxt.config.ts` gives `/audio`, `/light`
 * and `/dark` a long one before the file is looked up, so a missing file
 * would otherwise be kept by a proxy for as long as a real one.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("beforeResponse", (event) => {
    const { res } = event.node;
    for (const [name, value] of Object.entries(SECURITY_HEADERS))
      res.setHeader(name, value);
    res.removeHeader("x-powered-by");
    const status = res.statusCode;
    if (
      (status < 200 || status >= 400) &&
      /public/i.test(String(res.getHeader("cache-control") ?? ""))
    )
      res.setHeader("cache-control", "no-store");
  });
});
