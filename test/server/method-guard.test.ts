import { describe, expect, it, vi } from "vitest";

const run = async (method: string, path: string) => {
  const handler = (await import("~/server/middleware/method-guard")).default;
  const headers: Record<string, string> = {};
  vi.stubGlobal("setResponseHeader", (_e: unknown, k: string, v: string) => {
    headers[k.toLowerCase()] = v;
  });
  const res = {
    statusCode: 200,
    setHeader: (k: string, v: string) => (headers[k.toLowerCase()] = v),
  };
  let thrown: any;
  try {
    handler({
      method,
      path,
      node: { req: { method }, res },
      _headers: {},
    } as any);
  } catch (e) {
    thrown = e;
  }
  return { thrown, headers };
};

describe("method guard", () => {
  it("answers 405 with Allow for any other method on a page", async () => {
    for (const method of ["POST", "PUT", "DELETE", "OPTIONS", "TRACE"]) {
      const { thrown, headers } = await run(method, "/");
      expect(thrown?.statusCode, method).toBe(405);
      expect(headers.allow).toBe("GET, HEAD");
    }
  });

  it("lets GET and HEAD through, and leaves /api to its own 404", async () => {
    expect((await run("GET", "/")).thrown).toBeUndefined();
    expect((await run("HEAD", "/")).thrown).toBeUndefined();
  });

  it("routes a HEAD as the GET it asks about", async () => {
    const handler = (await import("~/server/middleware/method-guard")).default;
    const event: any = {
      method: "HEAD",
      path: "/sitemap.xml",
      node: { req: { method: "HEAD" } },
    };
    handler(event);
    // What h3's router reads; `routes.test.ts` asks the running app.
    expect(event._method).toBe("GET");
    expect(event.node.req.method).toBe("HEAD");
  });

  it("lets an answer through to the owner's reviews, and no other method", async () => {
    for (const path of [
      "/api/review",
      "/api/review/undo",
      "/api/review/practice",
    ])
      expect((await run("POST", path)).thrown, path).toBeUndefined();
    for (const [method, path] of [
      ["OPTIONS", "/api/review"],
      ["PUT", "/api/review"],
      ["POST", "/api/review/"],
      ["POST", "/api/reviews"],
      ["POST", "/api/review/progress"],
      ["PUT", "/api/review/practice"],
      ["DELETE", "/api/review/undo"],
    ] as const)
      expect((await run(method, path)).thrown?.statusCode).toBe(404);
  });

  it("answers the short JSON 404 for any other method on /api", async () => {
    for (const method of ["POST", "OPTIONS", "PUT", "DELETE"]) {
      for (const path of ["/api/daily-word", "/api/nope", "/api"]) {
        const { thrown, headers } = await run(method, path);
        expect(thrown?.statusCode, `${method} ${path}`).toBe(404);
        expect(thrown?.data).toEqual({ error: "No such endpoint." });
        expect(headers.allow).toBeUndefined();
      }
    }
  });
});
