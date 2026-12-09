import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { useRoute } from "#app";
import LearnPage from "~/app/pages/learn.vue";
import { exploreWords } from "~~/shared/explore";
import { filtersFromQuery } from "~~/shared/explore-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";

const TODAY = "2012-10-09";

/** Answers each request the way the API would, from the real entries. */
const serve = () =>
  (global as any).$fetch.mockImplementation(
    async (_url: string, opts?: { query?: Record<string, string> }) => ({
      success: true,
      data: exploreWords(
        filtersFromQuery(opts?.query ?? {}),
        TODAY,
        Number(opts?.query?.limit ?? EXPLORE_PAGE_SIZE),
      ),
      timestamp: "2012-10-09T00:00:00Z",
    }),
  );

const at = (query: Record<string, string> = {}) =>
  vi.mocked(useRoute).mockReturnValue({
    path: "/learn",
    query,
    params: {},
  } as any);

const open = async (query: Record<string, string> = {}) => {
  at(query);
  const wrapper = mount(LearnPage);
  await flushPromises();
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);
  return { wrapper, find };
};

describe("Learn Page (/learn)", () => {
  beforeEach(() => {
    (global as any).$fetch.mockReset();
    serve();
  });
  afterEach(() => vi.useRealTimers());

  it("draws the deck from the open words, as many as the API allows", async () => {
    const { find } = await open();
    const { words } = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT);

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { limit: String(MAX_EXPLORE_LIMIT) },
    });
    expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
    expect(find("learn-prompt").text()).toBe(words[0]!.term);
    expect(find("learn-answer").exists()).toBe(false);
  });

  it("takes the level from the address, and links every level there", async () => {
    const level = JLPT_LEVELS[0];
    const { find } = await open({ level });

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { level, limit: String(MAX_EXPLORE_LIMIT) },
    });
    expect(find(`learn-level-${level}`).attributes("aria-current")).toBe(
      "page",
    );
    expect(find("learn-level-All").attributes("href")).toBe("/learn");
    expect(find(`learn-level-${JLPT_LEVELS[1]}`).attributes("href")).toBe(
      `/learn?level=${JLPT_LEVELS[1]}`,
    );
  });

  it("turns a card over with one button that stays put, and shows what the API gave", async () => {
    const { find } = await open();
    const word = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT).words[0]!;

    const reveal = find("learn-reveal");
    expect(reveal.text()).toBe("Show the answer");
    await reveal.trigger("click");

    expect(find("learn-reveal").text()).toBe("Hide the answer");
    // The side face up is not repeated on the back.
    expect(find("learn-term").exists()).toBe(false);
    expect(find("learn-kana").text()).toBe(word.kana);
    expect(find("learn-meaning").text()).toBe(word.meaning);
    expect(find("learn-word-level").text()).toBe(`JLPT ${word.level}`);
    expect(find("learn-word-link").attributes("href")).toBe(
      `/words/${word.date}`,
    );
  });

  it("steps through the deck face down, wrapping round at either end", async () => {
    const { find } = await open();
    const { words } = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT);

    await find("learn-reveal").trigger("click");
    await find("learn-next").trigger("click");
    expect(find("learn-position").text()).toBe(`Card 2 of ${words.length}`);
    expect(find("learn-prompt").text()).toBe(words[1]!.term);
    expect(find("learn-answer").exists()).toBe(false);

    await find("learn-prev").trigger("click");
    await find("learn-prev").trigger("click");
    expect(find("learn-position").text()).toBe(
      `Card ${words.length} of ${words.length}`,
    );

    await find("learn-deck").trigger("keydown", { key: "ArrowRight" });
    expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
  });

  it("puts the meaning or the reading face up when asked", async () => {
    const { find } = await open();
    const word = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT).words[0]!;

    await find("learn-mode-meaning").trigger("click");
    expect(find("learn-mode-meaning").attributes("aria-pressed")).toBe("true");
    expect(find("learn-prompt").text()).toBe(word.meaning);

    await find("learn-mode-reading").trigger("click");
    expect(find("learn-prompt").text()).toBe(word.kana);
    await find("learn-reveal").trigger("click");
    expect(find("learn-kana").exists()).toBe(false);
    expect(find("learn-term").text()).toBe(word.term);
  });

  it("keeps the place when the deck does not change, and goes back in order", async () => {
    const { find } = await open();
    await find("learn-next").trigger("click");
    await find("learn-mode-meaning").trigger("click");
    expect(find("learn-position").text()).toContain("Card 2 of");

    await find("learn-shuffle").trigger("click");
    expect(find("learn-shuffled").exists()).toBe(true);
    await find("learn-in-order").trigger("click");
    expect(find("learn-shuffled").exists()).toBe(false);
    expect(find("learn-position").text()).toContain("Card 1 of");
  });

  it("leaves the arrow keys alone while a modifier is held", async () => {
    const { find } = await open();
    const { words } = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT);
    for (const mod of ["altKey", "ctrlKey", "metaKey"]) {
      const event = new KeyboardEvent("keydown", {
        key: "ArrowRight",
        [mod]: true,
        bubbles: true,
        cancelable: true,
      });
      find("learn-deck").element.dispatchEvent(event);
      await flushPromises();
      expect(event.defaultPrevented).toBe(false);
      expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
    }
  });

  it("leaves kana-only words out of Reading → word", async () => {
    const { find } = await open();
    const all = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT).words;
    const kept = all.filter((w) => w.term !== w.kana);
    expect(kept.length).toBeLessThan(all.length);

    await find("learn-mode-reading").trigger("click");
    expect(find("learn-position").text()).toBe(`Card 1 of ${kept.length}`);
    for (let i = 0; i < kept.length; i++) {
      expect(find("learn-prompt").text()).toBe(kept[i]!.kana);
      expect(find("learn-prompt").text()).not.toBe(kept[i]!.term);
      await find("learn-next").trigger("click");
    }
  });

  it("shuffles the same cards and starts again from the first", async () => {
    const { find, wrapper } = await open();
    const terms = exploreWords({}, TODAY, MAX_EXPLORE_LIMIT).words.map(
      (w) => w.term,
    );
    let n = 0;
    vi.spyOn(Math, "random").mockImplementation(() => (n++ % 7) / 7);

    await find("learn-next").trigger("click");
    await find("learn-shuffle").trigger("click");
    expect(find("learn-position").text()).toBe(`Card 1 of ${terms.length}`);

    const seen: string[] = [];
    for (let i = 0; i < terms.length; i++) {
      seen.push(find("learn-prompt").text());
      await find("learn-next").trigger("click");
    }
    expect(seen.sort()).toEqual([...terms].sort());
    expect(seen).not.toEqual(terms);
    vi.mocked(Math.random).mockRestore();
    wrapper.unmount();
  });

  it("stores nothing about the reader", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { find } = await open();
    await find("learn-reveal").trigger("click");
    await find("learn-next").trigger("click");
    await find("learn-shuffle").trigger("click");

    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
    expect(find("learn-help").text()).toContain("Nothing is saved");
    setItem.mockRestore();
  });

  it("says so when the deck is empty, and offers every word", async () => {
    const { find } = await open({ q: "no-such-word-anywhere" });

    expect(find("learn-empty").exists()).toBe(true);
    expect(find("learn-empty-all").attributes("href")).toBe("/learn");
    expect(find("learn-filters").exists()).toBe(true);
  });

  it("shows the error card with a retry when the words cannot load", async () => {
    (global as any).$fetch.mockRejectedValue(new Error("down"));
    const { find } = await open();

    expect(find("error-state").exists()).toBe(true);
    expect(find("learn-deck").exists()).toBe(false);
  });
});
