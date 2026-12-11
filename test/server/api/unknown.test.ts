import { describe, it, expect } from "vitest";

describe("any other /api path", () => {
  it("answers the short JSON 404 the endpoints use", async () => {
    const handler = (await import("~/server/api/[...path]")).default;
    let thrown: any;
    try {
      handler({ path: "/api/nope?x=1" } as any);
    } catch (e) {
      thrown = e;
    }
    expect(thrown.statusCode).toBe(404);
    expect(thrown.data.error).not.toContain("/api/nope");
    expect(thrown.data.error).not.toContain("x=1");
  });
});
