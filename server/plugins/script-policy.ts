import { scriptPolicyMeta } from "../utils/script-csp";

/**
 * Closes `script-src` on every page the renderer makes: only files from this
 * origin and the page's own inline scripts (hashed from the HTML itself, see
 * `server/utils/script-csp.ts`) may run. Skipped in dev, where the dev server
 * and devtools inject scripts of their own.
 */
export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev) return;
  nitroApp.hooks.hook("render:html", (html) => {
    const meta = scriptPolicyMeta(
      [
        ...html.head,
        ...html.bodyPrepend,
        ...html.body,
        ...html.bodyAppend,
      ].join(""),
    );
    html.head.unshift(meta);
  });
});
