import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { useRoute } from "#app";
import ReviewPage from "~/app/pages/review.vue";
import { REVIEW_KEY_REFUSED } from "~~/shared/error-copy";

const word = (n: number) => ({
  date: `2010-01-0${n}`,
  term: `語${n}`,
  kana: `ご${n}`,
  meaning: `word ${n}`,
  level: "N5",
});

/** What the API answers, and every answer posted to it. */
let payload: Record<string, unknown>;
let posted: { id: string; date: string; grade: string }[];
let onPost: () => void;
const mounted: { unmount: () => void }[] = [];

const open = async (query: Record<string, string> = {}) => {
  const route = reactive({ path: "/review", query });
  vi.mocked(useRoute).mockReturnValue(route as any);
  const wrapper = mount(ReviewPage, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);
  const press = async (id: string) => {
    await find(id).trigger("click");
    await flushPromises();
  };
  return { wrapper, find, press, route };
};

describe("Review page (/review)", () => {
  beforeEach(() => {
    payload = { due: [word(1)], fresh: [word(2)], dueCount: 1 };
    posted = [];
    onPost = () => {};
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockImplementation(async (_: string, opts: any) => {
      if (opts?.method !== "POST") return { data: payload };
      posted.push(opts.body);
      onPost();
      return {
        data: { date: opts.body.date, again: opts.body.grade === "again" },
      };
    });
  });
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

  it("offers the answers only once the card is turned", async () => {
    const { find, press } = await open();
    expect(find("learn-prompt").text()).toBe("語1");
    expect(find("review-good").exists()).toBe(false);
    await press("learn-reveal");
    expect(find("learn-kana").text()).toBe("ご1");
    expect(find("review-good").exists()).toBe(true);
    expect(find("learn-shuffle").exists()).toBe(false);
  });

  it("saves each answer, moves on face down, and ends", async () => {
    const { find, press } = await open();
    await press("learn-reveal");
    await press("review-good");
    expect(posted[0]).toMatchObject({ date: "2010-01-01", grade: "good" });
    expect(find("learn-prompt").text()).toBe("語2");
    expect(find("learn-answer").exists()).toBe(false);
    expect(document.activeElement).toBe(find("learn-reveal").element);
    await press("learn-reveal");
    await press("review-easy");
    expect(find("review-done").text()).toContain("all for today");
    expect(document.activeElement).toBe(find("review-done").element);
  });

  it("asks a forgotten word again at the end, face down even when alone", async () => {
    payload = { due: [word(1)], fresh: [], dueCount: 1 };
    const { find, press } = await open();
    await press("learn-reveal");
    await press("review-again");
    expect(find("learn-prompt").text()).toBe("語1");
    expect(find("learn-answer").exists()).toBe(false);
    await press("learn-reveal");
    await press("review-good");
    expect(posted[0]!.id).not.toBe(posted[1]!.id);
  });

  it("keeps the card when an answer is not saved, and retries it under the same id", async () => {
    onPost = () => {
      if (posted.length === 1)
        throw Object.assign(new Error(), { statusCode: 502 });
    };
    const { find, press } = await open();
    await press("learn-reveal");
    await press("review-good");
    expect(find("review-not-saved").exists()).toBe(true);
    expect(find("learn-prompt").text()).toBe("語1");
    await press("review-good");
    expect(find("learn-prompt").text()).toBe("語2");
    expect(posted[1]!.id).toBe(posted[0]!.id);
  });

  it("answers a turned card by its number key", async () => {
    await open();
    const key = async (k: string) => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
      await flushPromises();
    };
    await key("3");
    expect(posted).toEqual([]);
    (document.querySelector('[data-testid="learn-reveal"]') as any).click();
    await flushPromises();
    await key("3");
    expect(posted[0]!.grade).toBe("good");
  });

  it("asks for the level in the address, and again when it changes", async () => {
    const { route } = await open({ level: "N4" });
    const levels = () =>
      (global as any).$fetch.mock.calls.map((c: any) => c[1].query?.level);
    expect(levels()).toEqual(["N4"]);
    route.query = { level: "nope" };
    await flushPromises();
    expect(levels()).toEqual(["N4", undefined]);
  });

  it("says when the next word is due, and offers the rest of a long day", async () => {
    payload = { due: [], fresh: [], dueCount: 0, nextInDays: 1 };
    const quiet = await open();
    expect(quiet.find("review-done").text()).toContain("due tomorrow");
    payload = { due: [], fresh: [], dueCount: 5 };
    const busy = await open();
    expect(busy.find("review-more").exists()).toBe(true);
  });

  it("tells a stranger it is private, and the owner how to come back", async () => {
    const failing = (error: object) =>
      (global as any).$fetch.mockRejectedValue(
        Object.assign(new Error(), error),
      );
    failing({ statusCode: 403 });
    expect((await open()).find("review-trouble").text()).toContain("private");
    failing({});
    expect((await open()).find("review-trouble").text()).toContain("sign in");
    failing({ statusCode: 502 });
    const failed = (await open()).find("review-trouble").text();
    expect(failed).toContain("paused");
    failing({
      statusCode: 502,
      data: { data: { reason: REVIEW_KEY_REFUSED } },
    });
    const refused = (await open()).find("review-trouble").text();
    expect(refused).toContain("secret key");
    expect(refused).not.toContain("paused");
  });
});
