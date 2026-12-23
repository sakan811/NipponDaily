import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { reactive } from "vue";
import { useRequestEvent, useRoute } from "#app";
import ProgressPage from "~/app/pages/progress.vue";
import { addDays } from "~~/shared/jst";
import { PROGRESS_AHEAD_DAYS, PROGRESS_DAYS } from "~~/shared/limits";
import { LEARN_TODAY_PATH, PROGRESS_VIEWS, REVIEW_PATH } from "~~/shared/nav";

const TODAY = "2012-10-09";
const payload = (over = {}) => ({
  words: { begun: 4, learning: 2, growing: 1, known: 1 },
  levels: [{ level: "N5", begun: 4, known: 1, open: 80 }],
  kanji: { begun: 6, known: 2, open: 50 },
  kana: {
    hiragana: { begun: 15, known: 5, open: 46 },
    katakana: { begun: 4, known: 1, open: 30 },
  },
  answers: 9,
  studiedDays: 2,
  days: Array.from({ length: PROGRESS_DAYS }, (_, i) => ({
    date: addDays(TODAY, i - PROGRESS_DAYS + 1),
    answers: i === PROGRESS_DAYS - 1 ? 6 : i === 3 ? 3 : 0,
    knew: i === PROGRESS_DAYS - 1 ? 5 : i === 3 ? 1 : 0,
  })),
  due: Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => ({
    date: addDays(TODAY, i),
    count: i,
  })),
  hard: [
    {
      word: {
        date: "2010-01-01",
        term: "語",
        kana: "ご",
        meaning: "word",
        level: "N5",
      },
      times: 3,
    },
  ],
  ...over,
});

const mounted: { unmount: () => void }[] = [];
const open = async (query: Record<string, unknown> = {}) => {
  const route = reactive({ path: "/progress", query });
  vi.mocked(useRoute).mockReturnValue(route as any);
  const wrapper = mount(ProgressPage, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  return {
    wrapper,
    route,
    find: (id: string) => wrapper.find(`[data-testid="${id}"]`),
  };
};
/** Whether the server says the reviews are set up. */
const setUp = (on: boolean) =>
  vi
    .mocked(useRequestEvent)
    .mockReturnValue({ context: { reviewsOn: on } } as any);
const answer = (act: () => unknown) =>
  (global as any).$fetch.mockImplementation(async () => act());

describe("The owner's progress (/progress)", () => {
  beforeEach(() => {
    (global as any).clearStates();
    (global as any).$fetch.mockReset();
    setUp(true);
  });
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

  it("shows what the answers add up to", async () => {
    answer(() => ({ data: payload() }));
    const { find, wrapper } = await open();
    expect((global as any).$fetch).toHaveBeenCalledWith(
      "/api/review/progress",
      { redirect: "error" },
    );
    const totals = wrapper.findAll("dd").map((d) => d.text());
    expect(totals).toEqual(["4", "1", "9", "2"]);
    expect(find("progress-totals").text()).toContain("Words well known");
    expect(find("progress-due").text()).toContain("Tomorrow");
    expect(wrapper.text()).toContain(
      `Due in the next ${PROGRESS_AHEAD_DAYS} days`,
    );
    expect(find("progress-hard").find("a").attributes("href")).toBe(
      "/words/2010-01-01",
    );
    expect(find("progress-overview-words").text()).toContain("4 of 80 seen");
    expect(find("progress-overview-words").text()).toContain("5% seen");
    expect(find("progress-overview-kanji").text()).toContain("6 of 50 seen");
    expect(find("progress-overview-kana").text()).toContain("19 of 76 seen");
  });

  it("explains the two-tone bars on every view that draws them", async () => {
    answer(() => ({ data: payload() }));
    for (const { id } of PROGRESS_VIEWS) {
      const { wrapper } = await open(id === "all" ? {} : { view: id });
      expect(wrapper.findAll('[data-testid="progress-key"]'), id).toHaveLength(
        1,
      );
      expect(wrapper.text()).toContain("Pale: seen. Solid: well known.");
    }
  });

  it("says a small share is under 1%, not none", async () => {
    answer(() => ({
      data: payload({ kanji: { begun: 1, known: 0, open: 900 } }),
    }));
    const { find } = await open();
    expect(find("progress-overview-kanji").text()).toContain("under 1% seen");
  });

  it("shows on each view only what is its own", async () => {
    const parts = [
      "next",
      "totals",
      "overview",
      "stages",
      "levels",
      "chart",
      "due",
      "hard",
      "kanji",
      "kana",
    ];
    const shown = {
      all: ["next", "totals", "overview", "due", "hard"],
      words: ["totals", "stages", "levels", "chart", "due", "hard"],
      kanji: ["kanji"],
      kana: ["kana"],
    };
    answer(() => ({ data: payload() }));
    for (const { id } of PROGRESS_VIEWS) {
      const { find } = await open(id === "all" ? {} : { view: id });
      expect(
        parts.filter((part) => find(`progress-${part}`).exists()),
        id,
      ).toEqual(shown[id]);
    }
  });

  it("keeps the view in the address, and asks for nothing again on a change", async () => {
    answer(() => ({ data: payload() }));
    const { find, route } = await open({ view: "nope" });
    expect(find("progress-tab-all").attributes("aria-current")).toBe("page");
    for (const { id, to } of PROGRESS_VIEWS)
      expect(find(`progress-tab-${id}`).attributes("href")).toBe(to);

    route.query = { view: "kanji" };
    await flushPromises();
    expect(find("progress-tab-kanji").attributes("aria-current")).toBe("page");
    expect(find("progress-tab-all").attributes("aria-current")).toBeUndefined();
    expect(find("progress-kanji").text()).toContain("6 of 50 kanji seen");

    route.query = { view: "kana" };
    await flushPromises();
    expect(find("progress-kana-hiragana").text()).toContain("15 / 46");
    expect(find("progress-kana-katakana").text()).toContain("4 / 30");
    expect((global as any).$fetch).toHaveBeenCalledTimes(1);
  });

  it("leads with the next step, and never says there is nothing to do", async () => {
    const counts = (...due: number[]) => ({
      data: payload({
        due: due.map((count, i) => ({ date: addDays(TODAY, i), count })),
      }),
    });
    const said = async (...due: number[]) => {
      answer(() => counts(...due));
      const { find, wrapper } = await open();
      const next = find("progress-next");
      expect(next.find(".u-button").attributes("to")).toBe(LEARN_TODAY_PATH);
      // The introduction's link to the same place gives way to it.
      expect(wrapper.text()).not.toContain("Go to today's reviews");
      return next.find("p").text();
    };
    expect(await said(12, 3)).toBe("12 words are due today.");
    expect(await said(1, 3)).toBe("1 word is due today.");
    expect(await said(0, 1)).toBe(
      "Nothing is due today; 1 word is due tomorrow. New words are not in this count.",
    );
    expect(await said(0, 0, 4)).toBe(
      "Nothing is due today; 4 words are due on Oct 11. New words are not in this count.",
    );
    expect(await said(0, 0)).toBe(
      "Nothing is due today. New words are not in this count.",
    );
    const { wrapper } = await open({ view: "kanji" });
    expect(wrapper.text()).toContain("Go to today's reviews");
  });

  it("reads the daily chart as one control, by key and by pointer", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open({ view: "words" });
    const chart = find("progress-chart");
    const day = () => find("progress-day").text();
    expect(find("progress-days").findAll("tbody tr")).toHaveLength(2);
    expect(day()).toBe("Today: 6 answers, 5 remembered");
    // One tab stop, and the day is told once: by the control's own value.
    expect(chart.attributes("tabindex")).toBe("0");
    expect(chart.findAll("button, [tabindex]")).toHaveLength(0);
    expect(find("progress-day").attributes("aria-live")).toBeUndefined();

    await chart.trigger("keydown", { key: "ArrowRight" });
    expect(day()).toContain("Today");
    await chart.trigger("keydown", { key: "ArrowLeft" });
    expect(day()).toBe("Oct 8: no answers");
    expect(chart.attributes("aria-valuetext")).toBe(day());
    await chart.trigger("keydown", { key: "Home" });
    expect(day()).toBe("Sep 10: no answers");
    expect(chart.attributes("aria-valuenow")).toBe("1");
    await chart.trigger("keydown", { key: "End" });
    expect(day()).toContain("Today");

    const width = PROGRESS_DAYS * 10;
    chart.element.getBoundingClientRect = () => ({ left: 0, width }) as DOMRect;
    await chart.trigger("pointerdown", { clientX: 35 });
    expect(day()).toBe("Sep 13: 3 answers, 1 remembered");
    await chart.trigger("pointerleave", { pointerType: "touch" });
    expect(day()).toContain("Sep 13");
    await chart.trigger("pointerleave", { pointerType: "mouse" });
    expect(day()).toContain("Today");
  });

  it("picks a day by a tap or a sideways slide, not by a finger that scrolls", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open({ view: "words" });
    const chart = find("progress-chart");
    const day = () => find("progress-day").text();
    const width = PROGRESS_DAYS * 10;
    chart.element.getBoundingClientRect = () => ({ left: 0, width }) as DOMRect;
    const touch = (type: string, clientX: number, clientY: number) =>
      chart.trigger(type, { pointerType: "touch", clientX, clientY });

    await touch("pointerdown", 35, 50);
    await touch("pointermove", 38, 20);
    await touch("pointermove", 45, 5);
    await touch("pointercancel", 45, 5);
    expect(day()).toContain("Today");

    await chart.trigger("click", { clientX: 35, detail: 1 });
    expect(day()).toContain("Sep 13");
    // A press with no place of its own (a screen reader's) keeps the day.
    await chart.trigger("click", { clientX: 0, detail: 0 });
    expect(day()).toContain("Sep 13");

    await touch("pointerdown", 35, 50);
    await touch("pointermove", 65, 52);
    expect(day()).toContain("Sep 16");
    // Once it slides, it may drift up or down.
    await touch("pointermove", 75, 110);
    expect(day()).toContain("Sep 17");
  });

  it("pluralizes singular answer and forgotten counts", async () => {
    answer(() => ({
      data: payload({
        days: Array.from({ length: PROGRESS_DAYS }, (_, i) => ({
          date: addDays(TODAY, i - PROGRESS_DAYS + 1),
          answers: i === PROGRESS_DAYS - 1 ? 1 : 0,
          knew: i === PROGRESS_DAYS - 1 ? 1 : 0,
        })),
        hard: [
          {
            word: {
              date: "2010-01-01",
              term: "語",
              kana: "ご",
              meaning: "word",
              level: "N5",
            },
            times: 1,
          },
        ],
      }),
    }));
    const { find, wrapper } = await open({ view: "words" });
    expect(wrapper.text()).toContain("1 answer · 100% remembered");
    expect(find("progress-hard").text()).toContain("1 time");
    expect(find("progress-hard").text()).not.toContain("1 times");
  });

  it("asks for nothing where no reviews are set up", async () => {
    setUp(false);
    expect((await open()).find("progress-closed").exists()).toBe(true);
    expect((global as any).$fetch).not.toHaveBeenCalled();
  });

  it("says so before the first answer", async () => {
    answer(() => ({ data: payload({ answers: 0 }) }));
    expect((await open()).find("progress-empty").exists()).toBe(true);
  });

  it("handles an empty days array without throwing", async () => {
    answer(() => ({ data: payload({ days: [] }) }));
    const { find } = await open({ view: "words" });
    expect(find("progress-chart").exists()).toBe(false);
    expect(find("progress-day").text()).toBe(
      `No answers in these ${PROGRESS_DAYS} days`,
    );
    // No table of numbers without a number to show.
    expect(find("progress-days").exists()).toBe(false);
  });

  it("ignores a late failed response after a newer retry succeeds", async () => {
    let rejectFirst!: (err: unknown) => void;
    let resolveSecond!: (value: unknown) => void;
    (global as any).$fetch
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );
    const wrapper = mount(ProgressPage);
    mounted.push(wrapper);
    // Start a second load via retry/composable or directly on setup vm.
    const { load } = (wrapper.vm as any).$.setupState;
    const second = load();
    resolveSecond({ data: payload() });
    await second;
    rejectFirst({ statusCode: 502 });
    await flushPromises();
    expect(wrapper.find('[data-testid="review-trouble"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="progress"]').exists()).toBe(true);
  });

  it("shows a stranger no numbers, and tells the owner what went wrong", async () => {
    answer(() => {
      throw { statusCode: 403 };
    });
    const { find } = await open();
    expect(find("progress-closed").exists()).toBe(true);
    expect(find("progress").exists()).toBe(false);

    answer(() => {
      throw { statusCode: 502 };
    });
    const failed = await open();
    expect(failed.find("review-trouble").text()).toContain("did not answer");
    answer(() => ({ data: payload() }));
    expect(failed.find("review-sign-in").exists()).toBe(false);
    await failed.find("review-retry").trigger("click");
    await flushPromises();
    expect(failed.find("progress").exists()).toBe(true);
  });

  it("tries again in place when unreachable, and offers the sign-in beside it", async () => {
    answer(() => {
      throw new Error("offline");
    });
    const { find } = await open();
    expect(find("review-sign-in").attributes("href")).toBe(REVIEW_PATH);
    answer(() => ({ data: payload() }));
    await find("review-retry").trigger("click");
    await flushPromises();
    expect(find("progress").exists()).toBe(true);
  });

  it("moves focus to what a retry brought, and never on a first load", async () => {
    for (const [data, id] of [
      [payload(), "progress"],
      [payload({ answers: 0 }), "progress-empty"],
    ] as const) {
      answer(() => ({ data }));
      await open();
      expect(document.activeElement).toBe(document.body);

      answer(() => {
        throw { statusCode: 502 };
      });
      const { find } = await open();
      (find("review-retry").element as HTMLElement).focus();
      answer(() => ({ data }));
      await find("review-retry").trigger("click");
      await flushPromises();
      expect(document.activeElement).toBe(find(id).element);
      mounted.splice(0).forEach((w) => w.unmount());
    }
  });
  it("keeps focus on the button when a retry fails again", async () => {
    answer(() => {
      throw { statusCode: 502 };
    });
    const { find } = await open();
    (find("review-retry").element as HTMLElement).focus();
    await find("review-retry").trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(find("review-retry").element);
  });
});
