import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { reactive } from "vue";
import { useRequestEvent, useRoute } from "#app";
import ProgressPage from "~/app/pages/progress.vue";
import { addDays } from "~~/shared/jst";
import {
  DAILY_GOAL,
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_RECENT_DAYS,
} from "~~/shared/limits";
import {
  KANJI_CARDS_PATH,
  LEARN_BROWSE_PATH,
  LEARN_TODAY_PATH,
  PROGRESS_VIEWS,
  REVIEW_PATH,
} from "~~/shared/nav";
import { streakOf } from "~~/shared/streak";

const TODAY = "2012-10-09";
const payload = (over = {}) => ({
  words: { begun: 4, learning: 2, growing: 1, known: 1 },
  levels: [{ level: "N5", begun: 4, known: 1, open: 80 }],
  kanji: {
    begun: 6,
    known: 2,
    open: 50,
    grades: [
      { group: 1, begun: 5, known: 2, open: 30 },
      { group: 99, begun: 1, known: 0, open: 20 },
    ],
  },
  kana: {
    hiragana: { begun: 15, known: 5, open: 46, unseen: ["ぬ", "へ"] },
    katakana: { begun: 4, known: 1, open: 30, unseen: [] },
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
  newLeft: 0,
  recall: null as unknown,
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
      days: 30,
    },
  ],
  practice: {
    word: {
      cards: 3,
      knewLast: 2,
      answers: 8,
      knew: 6,
      missed: [{ text: "水", date: "2010-01-02" }],
    },
    kanji: {
      cards: 2,
      knewLast: 1,
      answers: 2,
      knew: 1,
      missed: [{ text: "火" }],
    },
    kana: { cards: 0, knewLast: 0, answers: 0, knew: 0, missed: [] },
    days: Array.from({ length: PROGRESS_DAYS }, (_, i) => ({
      date: addDays(TODAY, i - PROGRESS_DAYS + 1),
      answers: i === PROGRESS_DAYS - 1 ? 10 : 0,
      knew: i === PROGRESS_DAYS - 1 ? 7 : 0,
    })),
  },
  decks: null as unknown,
  streak: streakOf(
    [[{ date: addDays(TODAY, -1), answers: 6, knew: 5 }]],
    TODAY,
  ),
  ...over,
});

/** The kanji's or the kana's own reviews. */
const deckProgress = (over = {}) => ({
  begun: 0,
  known: 0,
  open: 50,
  answers: 0,
  days: payload().days.map((d) => ({ ...d, answers: 0, knew: 0 })),
  due: payload().due.map((d) => ({ ...d, count: 0 })),
  newLeft: 0,
  hard: [],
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

describe("Your progress (/progress)", () => {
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
    expect(find("progress-today").text().replace(/\s+/g, " ")).toBe(
      "So far today: 6 answers, 5 remembered. Flashcard practice: 10 answers, 7 remembered.",
    );
    expect(find("progress-due").text()).toContain("Tomorrow");
    expect(wrapper.text()).toContain(
      `Reviews in the next ${PROGRESS_AHEAD_DAYS} days`,
    );
    expect(find("progress-hard").find("a").attributes("href")).toBe(
      "/words/2010-01-01",
    );
    expect(find("progress-hard").text()).toContain("3 times · well known");
    expect(find("progress-overview-words").text()).toContain("4 of 80 started");
    expect(find("progress-overview-words").text()).toContain("5% started");
    expect(find("progress-overview-kanji").text()).toContain("6 of 50 seen");
    expect(find("progress-overview-kana").text()).toContain("19 of 76 seen");
  });

  it("shows each free deck's answers in the view of what it teaches", async () => {
    answer(() => ({ data: payload() }));
    const all = await open();
    expect(all.find("progress-overview-words").text()).toContain(
      "3 practised as flashcards",
    );
    expect(all.find("progress-overview-kana").text()).not.toContain(
      "practised",
    );
    expect(all.find("progress-recent").text()).toContain("Practice answers");

    const words = await open({ view: "words" });
    expect(words.find("progress-practice").text()).toContain("67%");
    expect(
      words.find("progress-practice-missed").find("a").attributes("href"),
    ).toBe("/words/2010-01-02");
    const kanji = await open({ view: "kanji" });
    expect(
      kanji.find("progress-practice-missed").find("a").attributes("href"),
    ).toBe(`/kanji/${encodeURIComponent("火")}`);
    const kana = await open({ view: "kana" });
    expect(kana.find("progress-practice").exists()).toBe(false);
    expect(kana.wrapper.text()).toContain("No answers yet.");
  });

  it("shows practice alone, before any review", async () => {
    answer(() => ({ data: payload({ answers: 0 }) }));
    const { find } = await open();
    expect(find("progress-empty").exists()).toBe(false);
    expect(find("progress-next").exists()).toBe(true);
  });

  it("counts the kanji's and the kana's own reviews with the words'", async () => {
    const days = payload().days.map((d, i) => ({
      ...d,
      answers: i === PROGRESS_DAYS - 1 ? 4 : 0,
      knew: i === PROGRESS_DAYS - 1 ? 2 : 0,
    }));
    const due = payload().due.map((d, i) => ({ ...d, count: i ? 0 : 2 }));
    const kanji = deckProgress({
      begun: 7,
      known: 1,
      answers: 4,
      days,
      due,
      newLeft: 5,
      hard: [{ text: "水", times: 2, days: 0 }],
    });
    answer(() => ({
      data: payload({ decks: { kanji, kana: deckProgress({ newLeft: 1 }) } }),
    }));
    const all = await open();
    // Nothing is left of the words, so the button opens the kanji.
    expect(all.find("progress-next").find("p").text()).toBe(
      "2 kanji are due today, and 5 new kanji and 1 new kana are ready.",
    );
    expect(all.find("progress-next").find(".u-button").attributes("to")).toBe(
      `${LEARN_TODAY_PATH}&deck=kanji`,
    );
    expect(all.find("progress-today").text()).toContain(
      "10 answers, 7 remembered",
    );
    expect(all.find("progress-due").find("li").text()).toContain("2");
    expect(all.find("progress-overview-kanji").text()).toContain(
      "7 started in kanji reviews",
    );

    const own = await open({ view: "kanji" });
    expect(own.find("progress-deck").text()).toContain("7 of 50 started");
    expect(own.find("progress-deck-hard").find("a").attributes("href")).toBe(
      `/kanji/${encodeURIComponent("水")}`,
    );
    expect(own.find("progress-deck-hard").text()).toContain(
      "2 times · learning",
    );
    // Not begun: what is waiting, and no empty chart.
    const kana = await open({ view: "kana" });
    expect(kana.find("progress-deck-next").text()).toContain("1 new kana");
    expect(kana.find("progress-deck").exists()).toBe(false);
  });

  it("says how the days away fit the memory, once there is enough to say", async () => {
    const recall = { answers: 60, knew: 48 };
    answer(() => ({
      data: payload({
        recall,
        decks: {
          kanji: deckProgress({
            answers: 5,
            recall: { answers: 60, knew: 60 },
          }),
          kana: deckProgress({ answers: 5, recall: { answers: 3, knew: 3 } }),
        },
      }),
    }));
    const words = (await open({ view: "words" })).find("progress-recall");
    expect(words.text()).toMatch(/80%.*sooner/);
    const kanji = (await open({ view: "kanji" })).find("progress-recall");
    expect(kanji.text()).toMatch(/100%.*later/);
    const kana = await open({ view: "kana" });
    expect(kana.find("progress-recall").exists()).toBe(false);
  });

  it("says when the database has no place for the kanji's reviews yet", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open({ view: "kanji" });
    expect(find("progress-deck-off").text()).toContain("supabase/migrations/");
  });

  it("says when the database has no place for practice yet", async () => {
    answer(() => ({ data: payload({ practice: null }) }));
    const { find } = await open({ view: "kana" });
    expect(find("progress-practice-off").text()).toContain(
      "supabase/migrations/",
    );
    expect((await open()).find("progress-recent").text()).not.toContain(
      "Practice answers",
    );
  });

  it("explains the two-tone bars on every view that draws them", async () => {
    answer(() => ({ data: payload() }));
    for (const { id } of PROGRESS_VIEWS) {
      const { wrapper } = await open(id === "all" ? {} : { view: id });
      expect(wrapper.findAll('[data-testid="progress-key"]'), id).toHaveLength(
        1,
      );
      expect(wrapper.find('[data-testid="progress-key"]').text()).toContain(
        "Not seen yet",
      );
    }
  });

  it("says a small share is under 1%, not none", async () => {
    answer(() => ({
      data: payload({ kanji: { begun: 1, known: 0, open: 900, grades: [] } }),
    }));
    const { find } = await open();
    expect(find("progress-overview-kanji").text()).toContain("under 1% seen");
    // Its bar shows a sliver of seen, and nothing well known.
    const tones = find("progress-overview-kanji").findAll(".charm-bar > span");
    expect(tones.map((t) => t.attributes("style"))).toEqual([
      expect.stringContaining("min-width: 0.75rem"),
      expect.stringMatching(/^width: 0%; min-width: 0(?:px)?;$/),
    ]);
  });

  it("shows on each view only what is its own", async () => {
    const parts = [
      "next",
      "streak",
      "path",
      "stamps",
      "recent",
      "totals",
      "overview",
      "stages",
      "levels",
      "chart",
      "due",
      "hard",
      "kanji",
      "grades",
      "kana",
    ];
    const shown = {
      all: [
        "next",
        "streak",
        "path",
        "stamps",
        "recent",
        "overview",
        "due",
        "hard",
      ],
      words: ["totals", "stages", "levels", "chart"],
      kanji: ["kanji", "grades"],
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

  it("shows the streak, the path through the levels and the stamps", async () => {
    answer(() => ({
      data: payload({
        levels: [
          { level: "N5", begun: 80, known: 1, open: 80 },
          { level: "N4", begun: 4, known: 0, open: 70 },
          { level: "N3", begun: 0, known: 0, open: 0 },
        ],
        words: { begun: 84, learning: 2, growing: 71, known: 11 },
      }),
    }));
    const { find, wrapper } = await open();
    expect(find("progress-streak").text()).toContain("1-day streak");
    expect(find("progress-goal").text()).toContain(`0 of ${DAILY_GOAL} today`);
    expect(find("progress-week").text()).toContain("Oct 8: studied");
    const steps = find("progress-path").findAll("a");
    expect(steps.map((a) => a.attributes("aria-current"))).toEqual([
      undefined,
      "step",
    ]);
    expect(steps[1]!.attributes("href")).toBe("/learn?view=today&level=N4");
    expect(find("progress-stamps").text()).toContain("11 words well known");
    expect(
      wrapper.find('[data-testid="progress-revise"]').attributes("to"),
    ).toBe("/learn?view=today&revise=1");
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
    const grades = find("progress-grades").findAll("tbody a");
    expect(grades.map((a) => a.text())).toEqual(["Grade 1", "Ungraded"]);
    expect(grades[0]!.attributes("href")).toBe(`${KANJI_CARDS_PATH}&grade=1`);

    route.query = { view: "kana" };
    await flushPromises();
    expect(find("progress-kana-hiragana").text()).toContain("15 / 46");
    expect(find("progress-kana-katakana").text()).toContain("4 / 30");
    expect(find("progress-unseen-hiragana").text()).toContain("ぬ へ");
    expect(find("progress-unseen-katakana").exists()).toBe(false);
    expect((global as any).$fetch).toHaveBeenCalledTimes(1);
  });

  it("leads with what is left today, as it stands", async () => {
    const said = async (due: number[], newLeft = 0, nextDue?: string) => {
      answer(() => ({
        data: payload({
          due: due.map((count, i) => ({ date: addDays(TODAY, i), count })),
          newLeft,
          nextDue,
        }),
      }));
      const { find, wrapper } = await open();
      const next = find("progress-next");
      // Nothing left leads to the free cards, not to reviews that are not there.
      expect(next.find(".u-button").attributes("to")).toBe(
        due[0] || newLeft ? LEARN_TODAY_PATH : LEARN_BROWSE_PATH,
      );
      // The introduction's link to the same place gives way to it.
      expect(wrapper.text()).not.toContain("Go to today's reviews");
      return next.find("p").text();
    };
    expect(await said([12, 3])).toBe("12 words are due today.");
    expect(await said([1, 3], 10)).toBe(
      "1 word is due today, and 10 new words are ready.",
    );
    expect(await said([0, 3], 1)).toBe(
      "Nothing is due today. 1 new word is ready.",
    );
    expect(await said([0, 1])).toBe(
      "Nothing is left for today. 1 word is due tomorrow.",
    );
    expect(await said([0, 0, 4])).toBe(
      "Nothing is left for today. 4 words are due on Oct 11.",
    );
    expect(await said([0, 0], 0, "2012-11-03")).toBe(
      "Nothing is left for today. The next word is due on Nov 3.",
    );
    expect(await said([0, 0])).toBe("Nothing is left for today.");
    const { wrapper } = await open({ view: "kanji" });
    expect(wrapper.text()).toContain("Go to today's reviews");
  });

  it("sets the last days beside as many before them", async () => {
    const at = (i: number, answers: number, knew: number) => ({
      date: addDays(TODAY, i - PROGRESS_DAYS + 1),
      answers,
      knew,
    });
    const recent = async (counts: Record<number, [number, number]>) => {
      answer(() => ({
        data: payload({
          days: Array.from({ length: PROGRESS_DAYS }, (_, i) =>
            at(i, ...(counts[PROGRESS_DAYS - 1 - i] ?? ([0, 0] as const))),
          ),
          practice: null,
        }),
      }));
      const { find } = await open();
      return find("progress-recent")
        .findAll("dd")
        .map((d) => d.text());
    };
    const n = PROGRESS_RECENT_DAYS;
    // The keys are days ago: the edges of both spans, and the day past them.
    expect(
      await recent({
        0: [6, 5],
        [n - 1]: [4, 4],
        [n]: [2, 1],
        [2 * n]: [9, 9],
      }),
    ).toEqual([
      "10",
      `Previous ${n} days: 2`,
      "90%",
      `Previous ${n} days: 50%`,
      `2 of ${n}`,
      `Previous ${n} days: 1`,
    ]);
    expect((await recent({}))[2]).toBe("–");
  });

  it("counts again when the reader comes back, and says when that failed", async () => {
    answer(() => ({ data: payload() }));
    const { find } = await open();
    const comeBack = async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
    };
    answer(() => ({ data: payload({ newLeft: 4 }) }));
    await comeBack();
    expect(find("progress-next").text()).toContain("4 new words");

    answer(() => {
      throw { statusCode: 502 };
    });
    await comeBack();
    expect(find("progress-next").text()).toContain("4 new words");
    expect(find("progress-stale").text()).toContain("Counted at");
    answer(() => ({ data: payload({ newLeft: 2 }) }));
    await find("progress-stale").find("button").trigger("click");
    await flushPromises();
    expect(find("progress-stale").exists()).toBe(false);
    expect(find("progress-next").text()).toContain("2 new words");

    // Turned away, it no longer shows the numbers it had.
    answer(() => {
      throw { statusCode: 403 };
    });
    await comeBack();
    expect(find("progress").exists()).toBe(false);
    expect(find("progress-closed").exists()).toBe(true);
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
            days: 0,
          },
        ],
      }),
    }));
    const { wrapper } = await open({ view: "words" });
    expect(wrapper.text()).toContain("1 answer · 100% remembered");
    const { find } = await open();
    expect(find("progress-hard").text()).toContain("1 time · learning");
  });

  it("asks for nothing where no reviews are set up", async () => {
    setUp(false);
    const { find, wrapper } = await open();
    expect(find("progress-closed").exists()).toBe(true);
    // No link to reviews that are not there.
    expect(wrapper.text()).not.toContain("Go to today's reviews");
    expect((global as any).$fetch).not.toHaveBeenCalled();
  });

  it("says so before the first answer", async () => {
    answer(() => ({ data: payload({ answers: 0, practice: null }) }));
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
    expect(failed.find("review-trouble").text()).toContain(
      "could not be loaded",
    );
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
      [payload({ answers: 0, practice: null }), "progress-empty"],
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
