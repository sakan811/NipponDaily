import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { useRequestEvent } from "#app";
import ProgressPage from "~/app/pages/progress.vue";
import { addDays } from "~~/shared/jst";
import { PROGRESS_AHEAD_DAYS, PROGRESS_DAYS } from "~~/shared/limits";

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
const open = async () => {
  const wrapper = mount(ProgressPage);
  mounted.push(wrapper);
  await flushPromises();
  return {
    wrapper,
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
    expect(find("progress-levels").text()).toContain("80");
    expect(find("progress-day").text()).toBe("Today: 6 answers, 5 remembered");
    expect(find("progress-days").findAll("tbody tr")).toHaveLength(2);
    expect(find("progress-due").text()).toContain("Tomorrow");
    expect(find("progress-hard").find("a").attributes("href")).toBe(
      "/words/2010-01-01",
    );
    expect(find("progress-overview").exists()).toBe(true);
    expect(find("progress-overview-words").text()).toContain("4 of 80 seen");
    expect(find("progress-overview-kanji").text()).toContain("6 of 50 seen");
    expect(find("progress-overview-kana").text()).toContain("19 of 76 seen");
    expect(find("progress-kanji").text()).toContain("6 of 50 kanji seen");
    expect(find("progress-kana-hiragana").text()).toContain("15 / 46");
    expect(find("progress-kana-katakana").text()).toContain("4 / 30");
  });

  it("filters between All, Words, Kanji, and Kana tabs", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open();
    await find("progress-tab-kanji").trigger("click");
    expect(find("progress-kanji").exists()).toBe(true);
    expect(find("progress-kana").exists()).toBe(false);
    expect(find("progress-levels").exists()).toBe(false);

    await find("progress-tab-kana").trigger("click");
    expect(find("progress-kana").exists()).toBe(true);
    expect(find("progress-kanji").exists()).toBe(false);

    await find("progress-tab-words").trigger("click");
    expect(find("progress-levels").exists()).toBe(true);
    expect(find("progress-kanji").exists()).toBe(false);
    expect(find("progress-kana").exists()).toBe(false);
  });

  it("names the day pointed at", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open();
    const bars = find("progress-chart").findAll(":scope > button");
    await bars[3]!.trigger("click");
    expect(find("progress-day").text()).toBe("Sep 13: 3 answers, 1 remembered");
    await bars[4]!.trigger("focus");
    expect(find("progress-day").text()).toBe("Sep 14: no answers");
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
    const { find, wrapper } = await open();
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
    const { find } = await open();
    expect(find("progress-chart").exists()).toBe(false);
    expect(find("progress-day").text()).toBe("No answers in this window");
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
    await failed.find("review-retry").trigger("click");
    await flushPromises();
    expect(failed.find("progress").exists()).toBe(true);
  });
});
