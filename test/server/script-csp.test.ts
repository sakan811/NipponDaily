import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  inlineScriptSources,
  scriptPolicyMeta,
} from "../../server/utils/script-csp";

const hash = (s: string) =>
  `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

describe("inline script policy", () => {
  const html = [
    `<script type="importmap">{"imports":{}}</script>`,
    `<script type="text/javascript">boot()</script>`,
    `<script>window.__NUXT__={}</script>`,
    `<script type="module" src="/_nuxt/a.js" crossorigin></script>`,
    `<script type="application/json" id="d">[1]</script>`,
    `<script>spaced()</script >`,
    `<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>`,
  ].join("");

  it("hashes each inline script that runs, once, and nothing else", () => {
    expect(inlineScriptSources(html + html)).toEqual([
      hash(`{"imports":{}}`),
      hash("boot()"),
      hash("window.__NUXT__={}"),
      hash("spaced()"),
    ]);
  });

  it("builds a meta policy that allows the origin and those hashes only", () => {
    const meta = scriptPolicyMeta(html);
    expect(meta).toContain("script-src 'self' ");
    expect(meta).toContain(hash("boot()"));
    expect(meta).not.toContain("unsafe");
  });
});
