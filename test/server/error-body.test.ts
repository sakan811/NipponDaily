import { describe, expect, it } from "vitest";

describe("error bodies", () => {
  it("never echo the request path or a raw query value", async () => {
    const { errorBody } = await import("~/server/utils/api-response");
    const body = errorBody({
      statusCode: 404,
      statusMessage: "Not Found",
      message: "No such endpoint",
      data: { error: "No such endpoint" },
    } as any);
    expect(body).not.toHaveProperty("url");
    expect(body).toMatchObject({ error: true, statusCode: 404 });
  });

  it("hides the message of an unhandled error", async () => {
    const { errorBody } = await import("~/server/utils/api-response");
    const body = errorBody({
      statusCode: 500,
      message: "secret path /srv/x",
      unhandled: true,
    } as any);
    expect(body.message).toBe("Server Error");
    expect(body.data).toBeUndefined();
  });

  it("the endpoints' messages repeat no request value", async () => {
    const { walk, read } = await import("../helpers/repo");
    const bad = walk("server", [".ts"]).filter((f) =>
      /(notFound|badRequest)\(\s*`[^`]*\$\{/.test(read(f)),
    );
    expect(bad).toEqual([]);
  });
});
