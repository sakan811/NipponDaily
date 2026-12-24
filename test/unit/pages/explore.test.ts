import { formatCount } from "~~/shared/count";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { useRoute, useRouter } from "#app";
import ExplorePage from "~/app/pages/explore.vue";
import { exploreWords } from "~~/shared/explore";
import { EXPLORE_SORT_IDS, WORD_STRATA } from "~~/shared/word-labels";
import { filtersFromQuery } from "~~/shared/explore-query";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { WORD_ENTRIES } from "~~/shared/words";
import { learnPath } from "~/app/utils/seo";
import { takeExplorePath } from "~/app/composables/useExplore";

const TODAY = "2012-10-09";

// Compile-time macro and auto-import of the app (Nuxt adds them; plain Vite
// does not). The guard is kept so a test can leave the page.
vi.stubGlobal("definePageMeta", vi.fn());
const onLeave = vi.fn();
vi.stubGlobal("onBeforeRouteLeave", onLeave);

const respond = (data: unknown) => ({
  success: true,
  data,
  timestamp: "2012-10-09T00:00:00Z",
});

/** Answers each request the way the API would, from the real entries. */
const serve = () =>
  (global as any).$fetch.mockImplementation(
    async (_url: string, opts?: { query?: Record<string, string> }) =>
      respond(
        exploreWords(
          filtersFromQuery(opts?.query ?? {}),
          TODAY,
          Number(opts?.query?.limit ?? EXPLORE_PAGE_SIZE),
        ),
      ),
  );

describe("Explore Page (/explore)", () => {
  const replace = vi.fn();

  beforeEach(() => {
    (global as any).$fetch.mockReset();
    replace.mockReset();
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: {},
      params: {},
    } as any);
    vi.mocked(useRouter).mockReturnValue({ push: vi.fn(), replace } as any);
    serve();
  });
  afterEach(() => vi.useRealTimers());

  it("lists the newest open words with a count of all, each linking to its entry", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const total = exploreWords({}, TODAY).total;
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(total)} words`,
    );
    expect(wrapper.findAll('[data-testid="explore-word"]')).toHaveLength(
      EXPLORE_PAGE_SIZE,
    );
    const first = wrapper.find('[data-testid="explore-word"]');
    expect(first.attributes("href")).toBe("/words/2012-10-09");
  });

  it("says so when the address names a filter value that does not exist", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N9", sort: "zzz", q: "water" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();
    const note = wrapper.find('[data-testid="explore-ignored"]').text();
    expect(note).toContain("level=N9");
    expect(note).toContain("sort=zzz");
    expect(note).not.toContain("q=");

    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N5" },
      params: {},
    } as any);
    const clean = mount(ExplorePage);
    await flushPromises();
    expect(clean.find('[data-testid="explore-ignored"]').exists()).toBe(false);
  });

  it("offers places to start, applies one on click, and hides them once a filter is active", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const starts = wrapper.findAll('[data-testid="explore-start"]');
    expect(starts.length).toBeGreaterThan(0);

    await starts[0]!.trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { level: "N5" } });
    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { level: "N5" },
    });
    expect(wrapper.find('[data-testid="explore-start"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="explore-starts"]').exists()).toBe(false);
  });

  it("asks for another page on Show more, and starts again when a filter changes", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-more"]').trigger("click");
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { limit: String(EXPLORE_PAGE_SIZE * 2) },
    });
    expect(wrapper.findAll('[data-testid="explore-word"]')).toHaveLength(
      EXPLORE_PAGE_SIZE * 2,
    );

    await wrapper
      .findAll('[data-testid="facet-level"] button')[0]!
      .trigger("click");
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { level: "N5" },
    });
  });

  it("never asks for more than MAX_EXPLORE_LIMIT, and drops Show more there", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    for (let i = 0; i < 20; i++) {
      const more = wrapper.find('[data-testid="explore-more"]');
      if (!more.exists()) break;
      await more.trigger("click");
      await flushPromises();
    }

    for (const [, opts] of (global as any).$fetch.mock.calls) {
      expect(Number(opts?.query?.limit ?? 0)).toBeLessThanOrEqual(
        MAX_EXPLORE_LIMIT,
      );
    }
    expect(wrapper.find('[data-testid="explore-more"]').exists()).toBe(false);
  });

  it("moves focus to the shown count when Show more leaves the page", async () => {
    window.history.replaceState(null, "");
    const wrapper = mount(ExplorePage, { attachTo: document.body });
    await flushPromises();
    for (let i = 0; i < 20; i++) {
      const more = wrapper.find('[data-testid="explore-more"]');
      if (!more.exists()) break;
      (more.element as HTMLElement).focus();
      await more.trigger("click");
      await flushPromises();
    }
    expect(wrapper.find('[data-testid="explore-more"]').exists()).toBe(false);
    expect(document.activeElement).toBe(
      wrapper.find('[data-testid="explore-shown"]').element,
    );
    wrapper.unmount();
  });

  it("hides Show more when every match is listed", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { part: "日" },
      params: {},
    } as any);
    const few = exploreWords({ part: "日" }, TODAY).count;
    expect(few).toBeLessThanOrEqual(EXPLORE_PAGE_SIZE);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('[data-testid="explore-more"]').exists()).toBe(false);
  });

  it("starts from the filters in the URL and ignores values the API would refuse", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N5", stratum: "bogus", process: "compound" },
      params: {},
    } as any);
    mount(ExplorePage);
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenCalledWith("/api/explore", {
      query: { level: "N5", process: "compound" },
    });
  });

  it("narrows by a chip, keeps the filter in the URL, and toggles it off again", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const chip = () =>
      wrapper.findAll('[data-testid="facet-level"] button')[0]!;
    await chip().trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { level: "N5" } });
    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { level: "N5" },
    });
    expect(chip().attributes("aria-pressed")).toBe("true");
    const n5 = exploreWords({ level: ["N5"] }, TODAY).count;
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(n5)} words of`,
    );

    await chip().trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({ query: {} });
  });

  it("lets several options be picked in one group and joins them in the URL", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const level = (i: number) =>
      wrapper.findAll('[data-testid="facet-level"] button')[i]!;
    await level(0).trigger("click");
    await flushPromises();
    await level(1).trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { level: "N5,N4" } });
    expect(level(0).attributes("aria-pressed")).toBe("true");
    expect(level(1).attributes("aria-pressed")).toBe("true");
    const both = exploreWords({ level: ["N5", "N4"] }, TODAY).count;
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(both)} words of`,
    );

    await level(0).trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({ query: { level: "N4" } });
  });

  it("switches several processes from any to all and keeps it in the URL", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { process: "compound,rendaku" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const any = exploreWords({ process: ["compound", "rendaku"] }, TODAY);
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(any.count)} words of`,
    );

    await wrapper.find('[data-testid="match-all"]').trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({
      query: { process: "compound,rendaku", match: "all" },
    });
    const all = exploreWords(
      { process: ["compound", "rendaku"], match: "all" },
      TODAY,
    );
    expect(all.count).toBeLessThan(any.count);
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(all.count)} words of`,
    );
    expect(
      wrapper.find('[data-testid="match-all"]').attributes("aria-pressed"),
    ).toBe("true");

    await wrapper.find('[data-testid="match-any"]').trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({
      query: { process: "compound,rendaku" },
    });
  });

  it("offers a part-of-speech group and the layer-not-stated option", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const button = (facet: string, label: string) =>
      wrapper
        .findAll(`[data-testid="${facet}"] button`)
        .find((b) => b.text().includes(label))!;

    await button("facet-stratum", "Not stated").trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({
      query: { stratum: "unstated" },
    });

    await button("facet-pos", "Noun").trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({
      query: { stratum: "unstated", pos: "noun" },
    });
    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { stratum: "unstated", pos: "noun" },
    });
  });

  it("offers the accent patterns, with no accent shown as an option", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const chips = wrapper.findAll('[data-testid="facet-pitch"] button');
    expect(chips.map((b) => b.text().replace(/\s*\d+\s*words$/, ""))).toEqual([
      "flat (heiban)",
      "head-high (atamadaka)",
      "middle-high (nakadaka)",
      "tail-high (odaka)",
      "No accent shown",
    ]);
    await chips.find((b) => b.text().includes("tail-high"))!.trigger("click");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({ query: { pitch: "odaka" } });
    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { pitch: "odaka" },
    });
  });

  it("searches after the reader stops typing", async () => {
    vi.useFakeTimers();
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-search"]').setValue("らじお");
    expect(replace).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { q: "らじお" } });
  });

  it("clears every filter", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N5", q: "water" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-clear"]').trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: {} });
    expect(
      (
        wrapper.find('[data-testid="explore-search"]')
          .element as HTMLInputElement
      ).value,
    ).toBe("");
  });

  it("shows a part filter and lets it be removed", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { part: "日" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('[data-testid="explore-clear-part"]').text()).toContain(
      "Taken apart into 日",
    );
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(exploreWords({ part: "日" }, TODAY).count)} words of`,
    );
    await wrapper.find('[data-testid="explore-clear-part"]').trigger("click");
    expect(replace).toHaveBeenLastCalledWith({ query: {} });
  });

  it("links the matching words to flashcards with the active filters, and hides the link with no words", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N5", process: "compound" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(
      wrapper.find('[data-testid="explore-learn"]').attributes("href"),
    ).toBe(learnPath({ level: ["N5"], process: ["compound"] }));

    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { q: "zzzzzz-no-such-word" },
      params: {},
    } as any);
    const none = mount(ExplorePage);
    await flushPromises();
    expect(none.find('[data-testid="explore-learn"]').exists()).toBe(false);
  });

  it("says so when nothing matches", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { q: "zzzzzz-no-such-word" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('[data-testid="explore-empty"]').exists()).toBe(true);
  });

  it("offers Clear filters in the empty state, which resets the search", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { q: "zzzzzz-no-such-word" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('[data-testid="explore-empty"]').exists()).toBe(true);
    await wrapper.find('[data-testid="explore-empty-clear"]').trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: {} });
    expect(
      (
        wrapper.find('[data-testid="explore-search"]')
          .element as HTMLInputElement
      ).value,
    ).toBe("");
  });

  it("offers no Clear filters in the empty state when no filter is set", async () => {
    (global as any).$fetch.mockResolvedValue(
      respond(exploreWords({ q: "zzzzzz-no-such-word" }, TODAY)),
    );
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('[data-testid="explore-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="explore-empty-clear"]').exists()).toBe(
      false,
    );
  });

  it("shows the fallback when the fetch fails", async () => {
    (global as any).$fetch.mockRejectedValue({ statusCode: 500 });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.text()).toContain("Unable to Load the Words");
    consoleError.mockRestore();
  });

  it("shows a skeleton while loading", () => {
    (global as any).$fetch.mockReturnValue(new Promise(() => {}));
    const wrapper = mount(ExplorePage);

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);
  });

  it("announces only the result count as a live region, not the whole list", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const live = wrapper.findAll('[aria-live="polite"]');
    expect(live).toHaveLength(1);
    expect(live[0]!.attributes("data-testid")).toBe("explore-count");
    expect(
      wrapper.find('[data-testid="explore-results"]').attributes("aria-live"),
    ).toBeUndefined();
  });

  it("marks each result's word and reading as Japanese text only", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const first = wrapper.find('[data-testid="explore-word"]');
    const ja = first.findAll('[lang="ja"]');
    expect(ja).toHaveLength(2);
    for (const el of ja) {
      expect(el.text()).toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
    }
    expect(first.find('[lang="ja"]').text()).not.toMatch(/[a-z]/i);
  });

  it("shows each layer's label beside its dot, not only in a tooltip", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    const dotted = wrapper
      .findAll('[data-testid="explore-word"]')
      .find((el) => el.find('span[class*="rounded-full"]').exists());
    expect(dotted).toBeDefined();
    expect(
      dotted!.find('span[class*="rounded-full"]').attributes("title"),
    ).toBeUndefined();
    const labels = Object.values(WORD_STRATA).map((s) => s.label);
    expect(dotted!.text()).toMatch(new RegExp(labels.join("|")));
  });

  it("offers a labelled Sort by control, newest first by default", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(wrapper.find('label[for="explore-sort"]').text()).toBe("Sort by");
    const select = wrapper.find('[data-testid="explore-sort"]')
      .element as HTMLSelectElement;
    expect(select.value).toBe("newest");
    // "Best match" needs text to match, so it is not offered without any.
    expect([...select.options].map((o) => o.value)).toEqual(
      EXPLORE_SORT_IDS.filter((id) => id !== "relevance"),
    );
  });

  it("lists the chosen order, keeps it in the URL, and newest is left out", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-sort"]').setValue("oldest");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({ query: { sort: "oldest" } });
    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { sort: "oldest" },
    });
    const oldest = exploreWords({ sort: "oldest" }, TODAY).words[0]!.date;
    expect(
      wrapper.find('[data-testid="explore-word"]').attributes("href"),
    ).toBe(`/words/${oldest}`);

    await wrapper.find('[data-testid="explore-sort"]').setValue("newest");
    await flushPromises();
    expect(replace).toHaveBeenLastCalledWith({ query: {} });
  });

  it("Show more pages through the chosen order, not the newest", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-sort"]').setValue("oldest");
    await flushPromises();
    await wrapper.find('[data-testid="explore-more"]').trigger("click");
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenLastCalledWith("/api/explore", {
      query: { sort: "oldest", limit: String(EXPLORE_PAGE_SIZE * 2) },
    });
    // Oldest first, read from the entries without the search helper.
    const oldest = WORD_ENTRIES.filter((e) => e.date <= TODAY)
      .map((e) => e.date)
      .sort()
      .slice(0, EXPLORE_PAGE_SIZE * 2);
    expect(
      wrapper
        .findAll('[data-testid="explore-word"]')
        .map((el) => el.attributes("href")),
    ).toEqual(oldest.map((date) => `/words/${date}`));
  });

  it("starts from a sort in the URL, which is not counted as a filter", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { sort: "easiest" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    expect(
      (
        wrapper.find('[data-testid="explore-sort"]')
          .element as HTMLSelectElement
      ).value,
    ).toBe("easiest");
    expect(wrapper.find('[data-testid="filter-count"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="explore-clear"]').exists()).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });

  it("Clear filters resets the filters and keeps the order", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { level: "N5", sort: "reading" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper.find('[data-testid="explore-clear"]').trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({ query: { sort: "reading" } });
    expect(
      (
        wrapper.find('[data-testid="explore-sort"]')
          .element as HTMLSelectElement
      ).value,
    ).toBe("reading");
  });

  it("keeps the order when a filter changes", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/explore",
      query: { sort: "oldest" },
      params: {},
    } as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();

    await wrapper
      .findAll('[data-testid="facet-level"] button')[0]!
      .trigger("click");
    await flushPromises();

    expect(replace).toHaveBeenLastCalledWith({
      query: { level: expect.any(String), sort: "oldest" },
    });
  });
  it("marks the old list as stale while a new filter loads, but not while Show more does", async () => {
    const wrapper = mount(ExplorePage);
    await flushPromises();
    const answer = () => wrapper.find('[data-testid="explore-answer"]');
    expect(answer().attributes("aria-busy")).toBeUndefined();

    // Show more: the same filters, a longer list. The list stays as it is.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    (global as any).$fetch.mockImplementation(
      async (_url: string, opts?: { query?: Record<string, string> }) => {
        await gate;
        return respond(
          exploreWords(
            filtersFromQuery(opts?.query ?? {}),
            TODAY,
            Number(opts?.query?.limit ?? EXPLORE_PAGE_SIZE),
          ),
        );
      },
    );
    await wrapper.find('[data-testid="explore-more"]').trigger("click");
    await flushPromises();
    expect(answer().attributes("aria-busy")).toBeUndefined();
    expect(
      wrapper.find('[data-testid="explore-more"]').attributes("disabled"),
    ).toBeDefined();
    release();
    await flushPromises();

    // A new filter: the old list stays, dimmed and busy, and says so.
    let releaseFilter!: () => void;
    const filterGate = new Promise<void>((r) => (releaseFilter = r));
    (global as any).$fetch.mockImplementation(
      async (_url: string, opts?: { query?: Record<string, string> }) => {
        await filterGate;
        return respond(
          exploreWords(filtersFromQuery(opts?.query ?? {}), TODAY),
        );
      },
    );
    await wrapper.findAll('[data-testid="explore-start"]')[0]!.trigger("click");
    await flushPromises();
    expect(answer().attributes("aria-busy")).toBe("true");
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      "Finding the words",
    );

    releaseFilter();
    await flushPromises();
    expect(answer().attributes("aria-busy")).toBeUndefined();
    const n5 = exploreWords({ level: ["N5"] }, TODAY);
    expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
      `${formatCount(n5.count)} words of ${formatCount(n5.total)}`,
    );
  });

  it("follows the address when a link to another search reuses the page", async () => {
    const route = reactive({
      path: "/explore",
      query: { level: "N5" } as Record<string, string>,
      params: {},
    });
    vi.mocked(useRoute).mockReturnValue(route as any);
    const wrapper = mount(ExplorePage);
    await flushPromises();
    const count = () => wrapper.find('[data-testid="explore-count"]').text();
    const n5 = exploreWords({ level: ["N5"] }, TODAY);
    expect(count()).toContain(
      `${formatCount(n5.count)} words of ${formatCount(n5.total)}`,
    );

    route.query = {};
    await flushPromises();
    expect(count()).toBe(`${formatCount(n5.total)} words`);
  });

  describe("compact search tool", () => {
    const at = (query: Record<string, string>) =>
      vi.mocked(useRoute).mockReturnValue({
        path: "/explore",
        query,
        params: {},
      } as any);

    it("draws the introduction only while nothing is searched or picked", async () => {
      const plain = mount(ExplorePage);
      await flushPromises();
      expect(
        plain.find('[data-testid="explore-intro"] p:nth-of-type(2)').exists(),
      ).toBe(true);
      expect(plain.find('[data-testid="explore-starts"]').exists()).toBe(true);

      at({ q: "water" });
      const active = mount(ExplorePage);
      await flushPromises();
      expect(
        active.find('[data-testid="explore-intro"] p:nth-of-type(2)').exists(),
      ).toBe(false);
      expect(active.find('[data-testid="explore-starts"]').exists()).toBe(
        false,
      );
      // The page keeps its one heading either way.
      expect(active.find("h1").exists()).toBe(true);
    });

    it("says what is narrowing the list, as chips that each remove themselves", async () => {
      at({ q: "water", level: "N5", process: "compound" });
      const wrapper = mount(ExplorePage);
      await flushPromises();

      const chips = wrapper.find('[data-testid="active-filters"]');
      expect(chips.text()).toContain("“water”");
      expect(chips.text()).toContain("N5");
      expect(chips.text()).toContain("Compound");
      await chips.find('[data-testid="explore-clear-text"]').trigger("click");
      await flushPromises();
      expect(replace).toHaveBeenLastCalledWith({
        query: { level: "N5", process: "compound" },
      });
      expect(
        (
          wrapper.find('[data-testid="explore-search"]')
            .element as HTMLInputElement
        ).value,
      ).toBe("");
    });

    it("counts the matches, with the total in a quieter form only when filtered", async () => {
      at({ level: "N5" });
      const wrapper = mount(ExplorePage);
      await flushPromises();
      const n5 = exploreWords({ level: ["N5"] }, TODAY);
      expect(wrapper.find('[data-testid="explore-count"] strong').text()).toBe(
        `${formatCount(n5.count)} words`,
      );
      expect(wrapper.find('[data-testid="explore-count"]').text()).toContain(
        `of ${formatCount(n5.total)} open`,
      );
    });

    it("offers best match once there is text, defaults to it, and keeps another order in the URL", async () => {
      at({ q: "水" });
      const wrapper = mount(ExplorePage);
      await flushPromises();
      const select = wrapper.find('[data-testid="explore-sort"]')
        .element as HTMLSelectElement;
      expect(select.value).toBe("relevance");
      expect([...select.options].map((o) => o.value)).toEqual(EXPLORE_SORT_IDS);
      expect(
        wrapper.findAll('[data-testid="explore-word"]')[0]!.text(),
      ).toContain("水");

      await wrapper.find('[data-testid="explore-sort"]').setValue("newest");
      expect(replace).toHaveBeenLastCalledWith({
        query: { q: "水", sort: "newest" },
      });
    });

    it("tells a text-only miss from a filter miss", async () => {
      at({ q: "umbrela" });
      const text = mount(ExplorePage);
      await flushPromises();
      expect(text.find('[data-testid="explore-empty"]').text()).toContain(
        "No open word matches “umbrela”",
      );
      expect(text.find('[data-testid="explore-empty"]').text()).toMatch(
        /reading.*kana.*English/,
      );

      at({ q: "umbrela", level: "N5" });
      const both = mount(ExplorePage);
      await flushPromises();
      expect(both.find('[data-testid="explore-empty"]').text()).toContain(
        "Remove a filter",
      );
    });

    it("finds words by a text of several words split at a full-width space", async () => {
      at({ q: "水　面" });
      const wrapper = mount(ExplorePage);
      await flushPromises();
      expect(wrapper.find('[data-testid="explore-empty"]').exists()).toBe(
        false,
      );
      expect(wrapper.text()).toContain("水面");
    });

    it("keeps the list's length and scroll in the history entry, and puts them back", async () => {
      at({ level: "N5" });
      const key = JSON.stringify([["level", "N5"]]);
      window.history.replaceState(
        { explore: { key, limit: EXPLORE_PAGE_SIZE * 2, y: 1234 } },
        "",
      );
      const scrollTo = vi
        .spyOn(window, "scrollTo")
        .mockImplementation(() => {});
      const wrapper = mount(ExplorePage);
      await flushPromises();
      await new Promise((r) => setTimeout(r, 60));

      const asked = (global as any).$fetch.mock.calls.map(
        ([, o]: [string, { query: Record<string, string> }]) => o.query.limit,
      );
      expect(asked).toContain(String(EXPLORE_PAGE_SIZE * 2));
      expect(scrollTo).toHaveBeenCalledWith({
        left: 0,
        top: 1234,
        behavior: "instant",
      });

      // Another search's saved place is not restored.
      scrollTo.mockClear();
      window.history.replaceState(
        { explore: { key: "[]", limit: EXPLORE_PAGE_SIZE * 2, y: 99 } },
        "",
      );
      mount(ExplorePage);
      await flushPromises();
      await new Promise((r) => setTimeout(r, 60));
      expect(scrollTo).not.toHaveBeenCalled();
      wrapper.unmount();
      window.history.replaceState(null, "");
      scrollTo.mockRestore();
    });

    it("records where it was left, and remembers its address for a word opened from it", async () => {
      at({ level: "N5" });
      mount(ExplorePage);
      await flushPromises();
      const leave = onLeave.mock.calls.at(-1)![0] as (to: {
        path: string;
      }) => void;

      leave({ path: "/words/2010-10-21" });
      expect(
        (window.history.state as { explore: { y: number } }).explore,
      ).toMatchObject({ key: JSON.stringify([["level", "N5"]]) });
      expect(takeExplorePath()).toBe("/explore?level=N5");
      // Taken once: a later visit that did not come from Explore finds none.
      expect(takeExplorePath()).toBeNull();

      leave({ path: "/learn" });
      expect(takeExplorePath()).toBeNull();
      window.history.replaceState(null, "");
    });
  });
});
