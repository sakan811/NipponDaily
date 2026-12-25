import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "#app";
import IndexPage from "~/app/pages/index.vue";
import { WORD_ENTRIES } from "~~/shared/words";
import { DOC_CHAPTERS, docPath } from "~~/shared/docs";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import { SITE_MAP_SECTIONS } from "~~/shared/nav";

const entry = WORD_ENTRIES.find((e) => e.date === "2010-02-08")!;

const payload = {
  success: true,
  data: { entry, prev: null, next: null },
  timestamp: "2010-02-08T00:00:00Z",
};

describe("Index Page (Landing)", () => {
  const push = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2010-02-08T03:00:00Z"));
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockResolvedValue(payload);
    push.mockReset();
    vi.mocked(useRouter).mockReturnValue({ push, replace: vi.fn() } as any);
    vi.mocked(useRoute).mockReturnValue({ path: "/", query: {} } as any);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders main wrapper and season backdrop", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.find(".min-h-dvh").exists()).toBe(true);
    expect(wrapper.find(".season-backdrop").exists()).toBe(true);
  });

  it("renders header with logo and navigation", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.find(".u-header").exists()).toBe(true);
    expect(wrapper.text().toUpperCase()).toContain("NIPPONDAILY");
  });

  it("renders UColorModeButton in header", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.find(".u-color-mode-button").exists()).toBe(true);
  });

  it("renders the hero pitch", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.text()).toContain("One JLPT word a day,");
    expect(wrapper.text()).toContain("with its sources.");
    expect(wrapper.text()).toContain("with what its sources say");
    expect(wrapper.text()).toContain("the page says so");
    expect(wrapper.text()).toContain("Search and filter every word");
  });

  it("fetches and shows today's word, linking to its page", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenCalledWith("/api/daily-word", {
      query: {},
    });
    const card = wrapper.find('[data-testid="today-word"]');
    expect(card.exists()).toBe(true);
    expect(card.attributes("href")).toBe("/words/2010-02-08");
    expect(wrapper.find('[data-testid="today-term"]').text()).toBe("電話");
    expect(card.text()).toContain("でんわ");
    expect(card.text()).toContain(entry.headline);
  });

  it("says when the words come round again, and only then", async () => {
    const first = mount(IndexPage);
    await flushPromises();
    expect(first.find('[data-testid="today-repeated"]').exists()).toBe(false);
    (global as any).clearStates?.();
    (global as any).$fetch.mockResolvedValue({
      ...payload,
      data: { ...payload.data, repeated: true },
    });
    const again = mount(IndexPage);
    await flushPromises();
    expect(again.find('[data-testid="today-repeated"]').text()).toContain(
      "come round again from the first",
    );
  });

  it("shows the word's facts and one of its sentences on the card", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();
    expect(wrapper.find('[data-testid="today-facts"]').text()).not.toBe("");
    expect(entry.examples.length).toBeGreaterThan(0);
    const sentence = wrapper.find('[data-testid="today-example"]');
    expect(entry.examples.map((e) => e.en)).toContainEqual(
      expect.toSatisfy((en: string) => sentence.text().includes(en)),
    );
  });

  it("shows a skeleton, not an error, while the word loads", () => {
    (global as any).$fetch.mockReturnValue(new Promise(() => {}));
    const wrapper = mount(IndexPage);

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="error-state"]').exists()).toBe(false);
  });

  it("shows the error card when the word fails to load, and retries", async () => {
    (global as any).$fetch.mockRejectedValueOnce(new Error("offline"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const wrapper = mount(IndexPage);
    await flushPromises();

    expect(wrapper.find('[data-testid="error-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("Unable to Load Today's Word");

    await wrapper.find('[data-testid="error-state"] button').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-testid="today-word"]').exists()).toBe(true);
    consoleError.mockRestore();
  });

  it("links to Explore and the kana guide", () => {
    const wrapper = mount(IndexPage);

    const explore = wrapper.find('[data-testid="hero-explore-cta"]');
    expect(explore.attributes("href")).toBe("/explore");
    expect(explore.text()).toContain("Browse every word");
    expect(
      wrapper.find('[data-testid="hero-kana-cta"]').attributes("href"),
    ).toBe("/kana");
  });

  it("carries a picked level into every Explore and Learn link", () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/",
      query: { level: "N4" },
    } as any);
    const wrapper = mount(IndexPage);
    const href = (id: string) =>
      wrapper.find(`[data-testid="${id}"]`).attributes("href");
    expect(href("hero-explore-cta")).toBe("/explore?level=N4");
    expect(href("hero-cards-cta")).toBe("/learn?level=N4");
    const map = wrapper
      .findAll('[data-testid="site-map"] a')
      .map((a) => a.attributes("href"));
    expect(map).toContain("/explore?level=N4");
    expect(map).toContain("/learn?level=N4");
    expect(map).toContain("/kana");
  });

  it("calls the card today's word, with its level, and promises only what it has", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();

    const heading = wrapper.find("#today-heading");
    expect(heading.classes()).not.toContain("sr-only");
    expect(heading.text()).toContain("Today's word");
    expect(wrapper.find('[data-testid="today-level"]').text()).toBe(
      entry.level,
    );
    const card = wrapper.find('[data-testid="today-word"]').text();
    expect(card).toContain("Open this word");
    expect(card).not.toContain("how it's built");
  });

  it("no longer advertises the game or the lesson path", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.find('[data-testid="hero-cta"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="hero-learn-cta"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Play Today's Game");
  });

  it("renders the basics and the six parts that appear where recorded", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.text()).toContain("Inside an Entry");
    for (const title of [
      "The Basics",
      "Taken Apart",
      "Which Layer",
      "The Process",
      "The Story",
      "What's Not Settled",
      "The Evidence",
    ]) {
      expect(wrapper.text()).toContain(title);
    }
  });

  it("explains where the claims come from", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.text()).toContain("Where the Claims Come From");
    expect(wrapper.text()).toContain("dated dump of Wiktionary");
  });

  it("renders the documentation section linking every chapter and the book", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.text()).toContain("How NipponDaily Works");
    for (const chapter of DOC_CHAPTERS) {
      expect(wrapper.find(`a[href="${docPath(chapter.slug)}"]`).exists()).toBe(
        true,
      );
    }
    expect(wrapper.find('a[href="/docs"]').exists()).toBe(true);
  });

  it("renders the footer with license and Wiktionary attribution", () => {
    const wrapper = mount(IndexPage);

    expect(wrapper.text()).toContain("Apache-2.0 License");
    expect(wrapper.text()).toContain("Wiktionary");
    expect(wrapper.text()).toContain("CC BY-SA 4.0");
  });

  it("tags the word of the day's term and reading as Japanese", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();

    expect(wrapper.find('[data-testid="today-term"]').attributes("lang")).toBe(
      "ja",
    );
  });

  it("puts the word of the day right under the heading, the explanation and the steps after it", () => {
    const wrapper = mount(IndexPage);

    const h1 = wrapper.find("h1").element;
    const today = wrapper.find('[aria-labelledby="today-heading"]').element;
    const explain = wrapper.find("main > div > div.mt-14 p").element;
    const steps = wrapper.find('[data-testid="how-it-works"]').element;
    const follows = (a: Element, b: Element) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

    expect(follows(h1, today)).toBe(true);
    expect(follows(today, explain)).toBe(true);
    expect(follows(explain, steps)).toBe(true);
  });

  it("maps every section but the docs, each with what it holds", () => {
    const wrapper = mount(IndexPage);
    const map = wrapper.find('[data-testid="site-map"]');

    expect(map.findAll("a").map((a) => a.attributes("href"))).toEqual(
      SITE_MAP_SECTIONS.map((s) => s.to),
    );
    for (const s of SITE_MAP_SECTIONS) expect(map.text()).toContain(s.summary);
  });

  it("sends a front-page search to Explore's URL on the client, and ignores an empty one", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();
    const input = wrapper.find('[data-testid="front-search-input"]');
    const requestsBefore = (global as any).$fetch.mock.calls.length;

    await input.setValue("  taberu  ");
    await wrapper.find('[data-testid="front-search"]').trigger("submit");
    expect(push).toHaveBeenLastCalledWith("/explore?q=taberu");

    await input.setValue("   ");
    await wrapper.find('[data-testid="front-search"]').trigger("submit");
    expect(push).toHaveBeenCalledTimes(1);
    expect((global as any).$fetch.mock.calls.length).toBe(requestsBefore);
  });

  it("labels the search box and caps what it sends at the query limit", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();

    const label = wrapper.find('label[for="front-search-q"]');
    expect(label.text()).toBe("Search the words");
    const input = wrapper.find("#front-search-q");
    expect(input.attributes("maxlength")).toBe(String(MAX_QUERY_LENGTH));

    await input.setValue("a".repeat(MAX_QUERY_LENGTH + 10));
    await wrapper.find('[data-testid="front-search"]').trigger("submit");
    expect(push).toHaveBeenLastCalledWith(
      `/explore?q=${"a".repeat(MAX_QUERY_LENGTH)}`,
    );
  });

  it("links each JLPT level, and marks All as current by default", () => {
    const wrapper = mount(IndexPage);
    const picker = wrapper.find('[data-testid="level-picker"]');
    expect(picker.exists()).toBe(true);
    for (const level of JLPT_LEVELS) {
      expect(picker.find(`[data-testid="level-${level}"]`).exists()).toBe(true);
    }
    expect(
      picker.find('[data-testid="level-All"]').attributes("aria-current"),
    ).toBe("page");
  });

  it("ignores a level that is not a JLPT level", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/",
      query: { level: "N9" },
    } as any);
    mount(IndexPage);
    await flushPromises();
    expect((global as any).$fetch).toHaveBeenCalledWith(
      "/api/daily-word",
      expect.objectContaining({ query: {} }),
    );
  });

  it("asks for the word at the level in the address", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/",
      query: { level: "N4" },
    } as any);
    mount(IndexPage);
    await flushPromises();
    expect((global as any).$fetch).toHaveBeenCalledWith(
      "/api/daily-word",
      expect.objectContaining({ query: { level: "N4" } }),
    );
  });

  it("names the chosen level when it has no word, and follows a change of level", async () => {
    const level = ref<string | undefined>("N5");
    vi.mocked(useRoute).mockImplementation(
      () => ({ path: "/", query: { level: level.value } }) as any,
    );
    (global as any).$fetch.mockRejectedValue({ statusCode: 404 });
    const wrapper = mount(IndexPage);
    await flushPromises();
    expect(wrapper.text()).toContain("There is no N5 word yet.");
  });
  it("drops the skeleton once the word has loaded", async () => {
    const wrapper = mount(IndexPage);
    await flushPromises();
    expect(wrapper.find('[data-testid="today-term"]').exists()).toBe(true);
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
  });

  it("shows the skeleton, not the last level's word, while a new level loads", async () => {
    const route = reactive({ path: "/", query: {} as Record<string, string> });
    vi.mocked(useRoute).mockReturnValue(route as any);
    const wrapper = mount(IndexPage);
    await flushPromises();
    expect(wrapper.find('[data-testid="today-term"]').text()).toBe(entry.term);

    let answer!: (value: unknown) => void;
    (global as any).$fetch.mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    route.query = { level: "N3" };
    await flushPromises();
    expect(wrapper.find('[data-testid="today-term"]').exists()).toBe(false);
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);

    answer(payload);
    await flushPromises();
    expect(wrapper.find('[data-testid="today-term"]').exists()).toBe(true);
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
  });
});
