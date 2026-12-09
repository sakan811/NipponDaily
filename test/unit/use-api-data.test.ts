import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPage } from "~/app/composables/useApiData";

type App = Parameters<typeof fetchPage>[0];

const failWith = (statusCode: number) =>
  fetchPage(
    {} as App,
    () => Promise.reject(Object.assign(new Error("no"), { statusCode })),
    "part",
  );

describe("fetchPage", () => {
  const log = vi.spyOn(console, "error");
  beforeEach(() => void log.mockReset().mockImplementation(() => {}));
  afterEach(() => void log.mockReset());

  it.each([400, 404])("rethrows a %i without logging it", async (status) => {
    await expect(failWith(status)).rejects.toMatchObject({
      statusCode: status,
    });
    expect(log).not.toHaveBeenCalled();
  });

  it("logs a real failure", async () => {
    await expect(failWith(500)).rejects.toMatchObject({ statusCode: 500 });
    expect(log).toHaveBeenCalledWith("Error fetching part:", "no");
  });
});
