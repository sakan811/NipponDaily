import { describe, it, expect, vi } from "vitest";
import { nextTick, reactive, ref } from "vue";
import * as app from "#app";
import { useIndexFilter } from "~/app/composables/useIndexFilter";

describe("useIndexFilter follows the address", () => {
  it("clears the box when ?q= leaves the address (a link to the bare index)", async () => {
    const route = reactive<{ query: Record<string, string | undefined> }>({
      query: { q: "海" },
    });
    vi.mocked(app.useRoute).mockReturnValue(route as never);
    const { query } = useIndexFilter(ref(["海", "日"]), (i, s) =>
      i.includes(s.text),
    );
    expect(query.value).toBe("海");
    route.query = {};
    await nextTick();
    expect(query.value).toBe("");
  });

  it("takes a new ?q= from the address", async () => {
    const route = reactive<{ query: Record<string, string | undefined> }>({
      query: {},
    });
    vi.mocked(app.useRoute).mockReturnValue(route as never);
    const { query } = useIndexFilter(ref(["海"]), () => true);
    route.query = { q: "日" };
    await nextTick();
    expect(query.value).toBe("日");
  });
});
