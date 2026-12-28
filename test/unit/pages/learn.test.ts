import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { navigateTo, useRoute } from "#app";
import LearnPage from "~/app/pages/learn.vue";
import { formatCount } from "~~/shared/count";
import { exploreWords } from "~~/shared/explore";
import { filtersFromQuery } from "~~/shared/explore-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { EXPLORE_PAGE_SIZE, LEARN_SET_SIZE } from "~~/shared/limits";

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
        Number(opts?.query?.offset ?? 0),
      ),
      timestamp: "2012-10-09T00:00:00Z",
    }),
  );

/** The route is reactive, so a test can move to another address the way a
 *  link would. */
let route = reactive({ path: "/learn", query: {} as Record<string, string> });
const at = (query: Record<string, string> = {}) => {
  route = reactive({ path: "/learn", query });
  vi.mocked(useRoute).mockReturnValue(route as any);
};
const go = async (query: Record<string, string>) => {
  route.query = query;
  await flushPromises();
};

const mounted: { unmount: () => void }[] = [];
const open = async (query: Record<string, string> = {}) => {
  at(query);
  // Attached, so focus can be read.
  const wrapper = mount(LearnPage, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);
  return { wrapper, find };
};

/** The first set of the whole deck, as the page deals it. */
const firstSet = () => exploreWords({}, TODAY, LEARN_SET_SIZE).words;

describe("Learn Page (/learn)", () => {
  beforeEach(() => {
    (global as any).$fetch.mockReset();
    // A fresh load: nothing is remembered from an earlier test.
    (global as any).clearStates();
    serve();
  });
  afterEach(() => {
    vi.useRealTimers();
    mounted.splice(0).forEach((w) => w.unmount());
  });

  it("draws the deck from the open words, one set at a time", async () => {
    const { find } = await open();
    const { words } = exploreWords({}, TODAY, LEARN_SET_SIZE);

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { limit: String(LEARN_SET_SIZE) },
    });
    expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
    expect(find("learn-prompt").text()).toBe(words[0]!.term);
    expect(find("learn-answer").exists()).toBe(false);
  });

  it("takes the level from the address, and links every level there", async () => {
    const level = JLPT_LEVELS[0];
    const { find } = await open({ level });

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { level, limit: String(LEARN_SET_SIZE) },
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
    const word = exploreWords({}, TODAY, LEARN_SET_SIZE).words[0]!;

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
    const { words } = exploreWords({}, TODAY, LEARN_SET_SIZE);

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
    const word = exploreWords({}, TODAY, LEARN_SET_SIZE).words[0]!;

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
    const { words } = exploreWords({}, TODAY, LEARN_SET_SIZE);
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

  it("answers the same keys while nothing on the page has focus", async () => {
    const { find } = await open();
    (document.activeElement as HTMLElement | null)?.blur();
    const press = async (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      (document.activeElement ?? document.body).dispatchEvent(event);
      await flushPromises();
      return event;
    };

    expect((await press(" ")).defaultPrevented).toBe(true);
    expect(find("learn-answer").exists()).toBe(true);
    expect(document.activeElement).toBe(find("learn-reveal").element);

    (document.activeElement as HTMLElement).blur();
    await press("ArrowRight");
    expect(find("learn-position").text()).toContain("Card 2 of");
    (document.activeElement as HTMLElement).blur();
    await press("ArrowRight", { metaKey: true });
    expect(find("learn-position").text()).toContain("Card 2 of");
  });

  it("goes to the next card on Enter or Space once a question is answered", async () => {
    const { find } = await open({ level: "N5" });
    const press = async (key: string) => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
      await flushPromises();
    };
    const right = find("quiz-right").element as HTMLElement;
    right.focus();
    // Before the answer the key is the choice's own.
    await press("Enter");
    expect(find("learn-position").text()).toMatch(/^Card 1 /);
    right.click();
    await flushPromises();
    await press("Enter");
    expect(find("learn-position").text()).toMatch(/^Card 2 /);
    expect(find("learn-answer").exists()).toBe(false);
  });

  it("keeps the keys after a click on the page, which focuses its content", async () => {
    const { find } = await open();
    const main = document.createElement("main");
    main.id = "main";
    main.tabIndex = -1;
    document.body.append(main);
    main.focus();
    expect(document.activeElement).toBe(main);
    main.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    await flushPromises();
    main.remove();
    expect(find("learn-position").text()).toContain("Card 2 of");
  });

  it("leaves the keys to a control that has focus", async () => {
    const { find } = await open();
    const link = find("learn-level-N5").element as HTMLElement;
    link.focus();
    for (const key of ["ArrowRight", "Enter", " "]) {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      });
      link.dispatchEvent(event);
      await flushPromises();
      expect(event.defaultPrevented, key).toBe(false);
    }
    expect(find("learn-position").text()).toContain("Card 1 of");
    expect(find("learn-answer").exists()).toBe(false);
  });

  it("asks how a word is read, by choices too", async () => {
    const { find } = await open();
    const [first] = exploreWords({}, TODAY, LEARN_SET_SIZE).words.filter(
      (w) => w.term !== w.kana,
    );
    await find("learn-mode-kana").trigger("click");
    expect(find("learn-prompt").text()).toBe(first!.term);
    expect(find("quiz-right").text()).toBe(first!.kana);
    await find("quiz-right").trigger("click");
    expect(find("learn-kana").text()).toBe(first!.kana);
    expect(find("learn-term").exists()).toBe(false);
  });

  it("leaves kana-only words out of Reading → word", async () => {
    const { find } = await open();
    const all = exploreWords({}, TODAY, LEARN_SET_SIZE).words;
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
    const terms = exploreWords({}, TODAY, LEARN_SET_SIZE).words.map(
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

  it("names the number keys only while the cards offer choices", async () => {
    const { find } = await open();
    expect(find("learn-help").text()).toContain("Number keys: pick a choice.");
    await find("learn-style-flip").trigger("click");
    expect(find("learn-help").text()).not.toContain("Number keys");
  });

  it("ends the introduction without a stray full stop where there is no progress to see", async () => {
    const { wrapper } = await open();
    const intro = wrapper.find("h1").element.parentElement!.textContent!;
    expect(intro).toContain("Say the answer, then check.");
    expect(intro).not.toMatch(/\.\s*\.\s*$/);
    expect(intro).not.toContain("See your progress");
  });

  it("says so when the deck is empty, and offers every word", async () => {
    const { find } = await open({ q: "no-such-word-anywhere" });

    expect(find("learn-empty").exists()).toBe(true);
    expect(find("learn-empty-all").attributes("href")).toBe("/learn");
    expect(find("learn-filters").exists()).toBe(true);
  });

  it("deals a long deck in sets, asking the API for each set's words", async () => {
    const { find } = await open({ set: "2" });
    const { count, words } = exploreWords(
      {},
      TODAY,
      LEARN_SET_SIZE,
      LEARN_SET_SIZE,
    );
    const sets = Math.ceil(count / LEARN_SET_SIZE);

    expect(
      vi.mocked((global as any).$fetch).mock.lastCall![1].query.offset,
    ).toBe(String(LEARN_SET_SIZE));
    expect(find("learn-prompt").text()).toBe(words[0]!.term);
    expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
    expect(find("learn-set").text()).toBe(
      `Set 2 of ${sets}, words ${LEARN_SET_SIZE + 1} to ${
        LEARN_SET_SIZE + words.length
      } of ${formatCount(count)}`,
    );
    // Set 1 is the plain address; the others keep the filters.
    expect(find("learn-set-prev").attributes("href")).toBe("/learn");
    expect(find("learn-set-next").attributes("href")).toBe("/learn?set=3");
    // The old caption that said the deck was cut short is gone.
    expect(find("learn-first").exists()).toBe(false);
  });

  it("asks for a card's sentence only when the reader presses the button", async () => {
    const { find } = await open({ level: "N5" });
    const word = exploreWords({ level: ["N5"] }, TODAY, 1).words[0]!;
    const fetchMock = (global as any).$fetch;
    const asked = () =>
      fetchMock.mock.calls.filter(
        ([url]: [string]) => url === "/api/daily-word",
      );
    const explore = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url: string, opts: any) =>
      url === "/api/daily-word"
        ? {
            success: true,
            data: {
              entry: {
                date: word.date,
                examples: [
                  {
                    id: 1,
                    ja: "水を飲む。",
                    en: "I drink water.",
                    enId: 2,
                    form: "水",
                  },
                ],
              },
            },
            timestamp: "2012-10-09T00:00:00Z",
          }
        : explore(url, opts),
    );

    await find("learn-reveal").trigger("click");
    expect(asked()).toHaveLength(0);
    await find("learn-sentence-show").trigger("click");
    await flushPromises();

    expect(asked()).toHaveLength(1);
    expect(asked()[0][1].query.date).toBe(word.date);
    expect(find("learn-sentence").text()).toContain("I drink water.");
    expect(find("learn-sentence").text()).toContain("Tatoeba");
  });

  it("forgets the request for a sentence when the answer is hidden", async () => {
    const { find } = await open({ level: "N5" });
    const fetchMock = (global as any).$fetch;
    const explore = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url: string, opts: any) =>
      url === "/api/daily-word"
        ? {
            success: true,
            data: { entry: {} },
            timestamp: "2012-10-09T00:00:00Z",
          }
        : explore(url, opts),
    );
    await find("learn-reveal").trigger("click");
    await find("learn-sentence-show").trigger("click");
    await flushPromises();
    expect(find("learn-sentence").exists()).toBe(true);

    await find("learn-reveal").trigger("click");
    await find("learn-reveal").trigger("click");
    await flushPromises();

    expect(find("learn-sentence").exists()).toBe(false);
    expect(find("learn-sentence-show").exists()).toBe(true);
  });

  it("offers another try when a card's sentence fails to load", async () => {
    const { find } = await open({ level: "N5" });
    const fetchMock = (global as any).$fetch;
    const explore = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url: string, opts: any) => {
      if (url === "/api/daily-word") throw { statusCode: 500 };
      return explore(url, opts);
    });
    await find("learn-reveal").trigger("click");
    await find("learn-sentence-show").trigger("click");
    await flushPromises();

    expect(find("learn-sentence").text()).toContain("could not be loaded");
    expect(find("learn-sentence-retry").exists()).toBe(true);

    // The button leaves the page, so focus goes where the sentence will be.
    (find("learn-sentence-retry").element as HTMLElement).focus();
    await find("learn-sentence-retry").trigger("click");
    await flushPromises();
    expect(document.activeElement).not.toBe(document.body);
  });

  it("opens a set by its number, the last when the number is past it", async () => {
    const { find } = await open();
    const { count } = exploreWords({}, TODAY, 1);
    const last = Math.ceil(count / LEARN_SET_SIZE);

    await find("learn-set-jump").setValue("3");
    await find("learn-set-jump")
      .element.closest("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(navigateTo).toHaveBeenLastCalledWith("/learn?set=3");

    await find("learn-set-jump").setValue(String(last + 50));
    await find("learn-set-jump")
      .element.closest("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(navigateTo).toHaveBeenLastCalledWith(`/learn?set=${last}`);
  });

  it("says so when the set number is not a whole number from 1, and leaves the arrows to the box", async () => {
    const { find } = await open();
    const submit = async () => {
      find("learn-set-jump")
        .element.closest("form")!
        .dispatchEvent(new Event("submit", { cancelable: true }));
      await flushPromises();
    };
    vi.mocked(navigateTo).mockClear();
    for (const bad of ["", "0", "-1", "1.5"]) {
      await find("learn-set-jump").setValue(bad);
      await submit();
      expect(find("learn-set-note").text()).toContain("whole number from 1 to");
      expect(find("learn-set-jump").attributes("aria-invalid")).toBe("true");
    }
    expect(navigateTo).not.toHaveBeenCalled();

    const before = find("learn-position").text();
    (find("learn-set-jump").element as HTMLElement).focus();
    await find("learn-set-jump").trigger("keydown", { key: "ArrowLeft" });
    expect(find("learn-position").text()).toBe(before);
  });

  it("has no previous link on the first set and no next link on the last", async () => {
    const first = await open();
    expect(first.find("learn-set").text()).toContain("Set 1 of");
    expect(first.find("learn-set-prev").exists()).toBe(false);
    expect(first.find("learn-set-next").attributes("href")).toBe(
      "/learn?set=2",
    );

    const { count } = exploreWords({}, TODAY, 1);
    const last = Math.ceil(count / LEARN_SET_SIZE);
    await go({ set: String(last) });
    expect(first.find("learn-set-next").exists()).toBe(false);
    expect(first.find("learn-set-prev").exists()).toBe(true);
  });

  it("keeps the other filters in the set links, and drops the set when the level changes", async () => {
    const level = JLPT_LEVELS[0];
    const { find } = await open({ level, set: "2" });
    const n = exploreWords({ level: [level!] }, TODAY, 1).count;
    expect(n).toBeGreaterThan(LEARN_SET_SIZE * 2);

    expect(find("learn-set-next").attributes("href")).toBe(
      `/learn?level=${level}&set=3`,
    );
    expect(find("learn-set-prev").attributes("href")).toBe(
      `/learn?level=${level}`,
    );
    expect(find(`learn-level-${JLPT_LEVELS[1]}`).attributes("href")).toBe(
      `/learn?level=${JLPT_LEVELS[1]}`,
    );
    expect(find("learn-level-All").attributes("href")).toBe("/learn");
  });

  it("says how to go on at the end of a set", async () => {
    const { find } = await open();
    expect(find("learn-set-end").exists()).toBe(false);

    await find("learn-prev").trigger("click");
    expect(find("learn-set-end").text()).toContain("last card of this set");
    expect(find("learn-set-end").find("a").attributes("href")).toBe(
      "/learn?set=2",
    );
  });

  it("shows no set line when the deck fits in one set", async () => {
    const { find } = await open({ q: "no-such-word-anywhere" });
    expect(find("learn-sets").exists()).toBe(false);

    const word = firstSet()[0]!;
    await go({ q: word.term });
    const { count } = exploreWords({ q: word.term }, TODAY, 1);
    expect(count).toBeLessThanOrEqual(LEARN_SET_SIZE);
    expect(find("learn-sets").exists()).toBe(false);
  });

  it("leads back to the first set from a set past the last", async () => {
    const { find } = await open({ set: "9999" });

    expect(find("learn-deck").exists()).toBe(false);
    expect(find("learn-beyond").text()).toContain("There is no set 9999");
    expect(find("learn-empty-first").attributes("href")).toBe("/learn");
  });

  it("reads an odd set in the address as the first", async () => {
    for (const set of ["0", "-2", "abc", "1.5"]) {
      const { find, wrapper } = await open({ set });
      expect(find("learn-position").text()).toContain("Card 1 of");
      expect(find("learn-prompt").text()).toBe(firstSet()[0]!.term);
      wrapper.unmount();
    }
  });

  it("marks every level in the address as current, and a chip still picks one", async () => {
    const [a, b, c] = JLPT_LEVELS;
    const { find } = await open({ level: `${a},${b}` });

    expect(find(`learn-level-${a}`).attributes("aria-current")).toBe("page");
    expect(find(`learn-level-${b}`).attributes("aria-current")).toBe("page");
    expect(find(`learn-level-${c}`).attributes("aria-current")).toBeUndefined();
    expect(find("learn-level-All").attributes("aria-current")).toBeUndefined();
    expect(find(`learn-level-${b}`).attributes("href")).toBe(
      `/learn?level=${b}`,
    );
  });

  it("starts over at the first card, face down, when the level or the set changes", async () => {
    const { find } = await open();
    await find("learn-next").trigger("click");
    await find("learn-next").trigger("click");
    await find("learn-reveal").trigger("click");
    expect(find("learn-position").text()).toContain("Card 3 of");
    expect(find("learn-answer").exists()).toBe(true);

    await go({ level: JLPT_LEVELS[0]! });
    expect(find("learn-position").text()).toContain("Card 1 of");
    expect(find("learn-answer").exists()).toBe(false);

    await find("learn-next").trigger("click");
    await find("learn-reveal").trigger("click");
    await go({ level: JLPT_LEVELS[0]!, set: "2" });
    expect(find("learn-position").text()).toContain("Card 1 of");
    expect(find("learn-answer").exists()).toBe(false);
  });

  it("keeps its place when a word's page is opened and Back is pressed", async () => {
    const first = await open();
    await first.find("learn-mode-meaning").trigger("click");
    await first.find("learn-next").trigger("click");
    await first.find("learn-next").trigger("click");
    await first.find("learn-reveal").trigger("click");
    first.wrapper.unmount();

    // Back: the page is mounted again, in the same tab.
    const back = await open();
    expect(back.find("learn-position").text()).toContain("Card 3 of");
    expect(back.find("learn-mode-meaning").attributes("aria-pressed")).toBe(
      "true",
    );
    expect(back.find("learn-prompt").text()).toBe(firstSet()[2]!.meaning);
    // Face down on return.
    expect(back.find("learn-answer").exists()).toBe(false);
  });

  it("keeps a shuffled order and each deck's place apart when Back is pressed", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    const first = await open();
    await first.find("learn-shuffle").trigger("click");
    const order = first.find("learn-prompt").text();
    await first.find("learn-next").trigger("click");
    const second = first.find("learn-prompt").text();
    first.wrapper.unmount();

    const back = await open();
    expect(back.find("learn-shuffled").exists()).toBe(true);
    expect(back.find("learn-prompt").text()).toBe(second);
    await back.find("learn-prev").trigger("click");
    expect(back.find("learn-prompt").text()).toBe(order);

    // Another set of the deck has its own place.
    await go({ set: "2" });
    expect(back.find("learn-shuffled").exists()).toBe(false);
    expect(back.find("learn-position").text()).toContain("Card 1 of");
    vi.mocked(Math.random).mockRestore();
  });

  it("starts at the first card, face down, on a fresh load", async () => {
    const first = await open();
    await first.find("learn-next").trigger("click");
    first.wrapper.unmount();

    (global as any).clearStates();
    const fresh = await open();
    expect(fresh.find("learn-position").text()).toContain("Card 1 of");
    expect(fresh.find("learn-mode-term").attributes("aria-pressed")).toBe(
      "true",
    );
  });

  it("keeps Reading → word's kana-only handling within each set", async () => {
    const { find } = await open({ set: "2" });
    const set = exploreWords({}, TODAY, LEARN_SET_SIZE, LEARN_SET_SIZE).words;
    const kept = set.filter((w) => w.term !== w.kana);
    expect(kept.length).toBeLessThan(set.length);

    await find("learn-mode-reading").trigger("click");
    expect(find("learn-position").text()).toBe(`Card 1 of ${kept.length}`);
    expect(find("learn-prompt").text()).toBe(kept[0]!.kana);
    // The set line still counts the words of the set, not the cards.
    expect(find("learn-set").text()).toContain(
      `words ${LEARN_SET_SIZE + 1} to ${LEARN_SET_SIZE + set.length}`,
    );
  });

  it("opens a deck from Explore's filters, as the practice link there sends it", async () => {
    const filters = { level: ["N5" as const], process: ["compound" as const] };
    const { find } = await open({ level: "N5", process: "compound" });
    const { words } = exploreWords(filters, TODAY, LEARN_SET_SIZE);

    // The level has its own chip, so only the rest is named.
    expect(find("learn-filters").text()).toContain(
      "Only words matching: Compound.",
    );
    expect(find("learn-prompt").text()).toBe(words[0]!.term);
    expect(find("learn-position").text()).toBe(`Card 1 of ${words.length}`);
    expect(find("learn-level-N5").attributes("aria-current")).toBe("page");
  });

  it("stays on a one-card deck, with the answer hidden, when Next is pressed", async () => {
    const all = firstSet();
    const word = all.find(
      (w) => exploreWords({ q: w.term }, TODAY, 2).count === 1,
    )!;
    const { find } = await open({ q: word.term });

    expect(find("learn-position").text()).toBe("Card 1 of 1");
    await find("learn-reveal").trigger("click");
    expect(find("learn-answer").exists()).toBe(true);
    await find("learn-next").trigger("click");
    expect(find("learn-position").text()).toBe("Card 1 of 1");
    expect(find("learn-answer").exists()).toBe(false);

    await find("learn-prev").trigger("click");
    expect(find("learn-position").text()).toBe("Card 1 of 1");
  });

  it("shows a skeleton while the cards load, not the old deck", async () => {
    (global as any).$fetch.mockReturnValue(new Promise(() => {}));
    const { wrapper, find } = await open();

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);
    expect(find("learn-deck").exists()).toBe(false);
  });

  it("asks again when Try Again is pressed", async () => {
    (global as any).$fetch.mockRejectedValueOnce(new Error("down"));
    const { wrapper, find } = await open();
    expect(find("error-state").exists()).toBe(true);
    const calls = (global as any).$fetch.mock.calls.length;

    const retry = wrapper
      .findAll("button")
      .find((b) => b.text() === "Try Again")!;
    await retry.trigger("click");
    await flushPromises();

    expect((global as any).$fetch.mock.calls.length).toBe(calls + 1);
    expect(find("error-state").exists()).toBe(false);
    expect(find("learn-deck").exists()).toBe(true);
  });

  it("moves focus to the turn button after Next, Previous, Shuffle and In order", async () => {
    const { find } = await open();
    const reveal = () => find("learn-reveal").element;
    const from = async (control: string, then?: () => Promise<void>) => {
      (find("learn-mode-term").element as HTMLElement).focus();
      expect(document.activeElement).not.toBe(reveal());
      await find(control).trigger("click");
      await flushPromises();
      expect(document.activeElement, control).toBe(reveal());
      await then?.();
    };

    await from("learn-next");
    await from("learn-prev");
    await from("learn-shuffle");
    await from("learn-in-order");
  });

  it("leaves focus on the side buttons when the side facing up changes", async () => {
    const { find } = await open();
    const button = find("learn-mode-meaning").element as HTMLElement;
    button.focus();
    await find("learn-mode-meaning").trigger("click");
    await flushPromises();

    expect(document.activeElement).toBe(button);
  });

  it("shows the error card with a retry when the words cannot load", async () => {
    (global as any).$fetch.mockRejectedValue(new Error("down"));
    const { find } = await open();

    expect(find("error-state").exists()).toBe(true);
    expect(find("learn-deck").exists()).toBe(false);
  });
});
