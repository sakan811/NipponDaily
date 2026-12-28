import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { useRoute } from "#app";
import LearnPage from "~/app/pages/learn.vue";
import { kanjiPath } from "~/app/utils/seo";
import { CARD_READINGS, REVIEW_KANJI_WORDS } from "~~/shared/limits";
import { KANJI_PRIMARY_GRADES } from "~~/shared/word-labels";

const detail = (char: string, meaning: string) => ({
  char,
  meanings: [meaning],
  on: [],
  kun: [],
  strokeCount: 4,
  count: 1,
  words: [],
});
const DETAILS: Record<string, ReturnType<typeof detail>> = {
  日: detail("日", "sun"),
  月: detail("月", "moon"),
};

const mounted: { unmount: () => void }[] = [];
const open = async (query: Record<string, string> = {}) => {
  vi.mocked(useRoute).mockReturnValue({
    path: "/learn",
    query: { view: "kanji", ...query },
  } as any);
  const wrapper = mount(LearnPage);
  mounted.push(wrapper);
  await flushPromises();
  return {
    wrapper,
    find: (id: string) => wrapper.find(`[data-testid="${id}"]`),
  };
};

describe("Kanji cards (/learn?view=kanji)", () => {
  /** What asking for a kanji's detail does; a test may hold or fail it. */
  let onDetail: (char: string) => Promise<unknown>;
  beforeEach(() => {
    (global as any).clearStates();
    onDetail = async (char) => ({ data: DETAILS[char] });
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockImplementation(async (url: string, opts: any) =>
      url === "/api/kanji"
        ? {
            data: {
              kanji: Object.keys(DETAILS).map((char, i) => ({
                char,
                count: 1,
                grade: i + 1,
              })),
            },
          }
        : onDetail(opts.query.char),
    );
  });
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

  it("never announces the last kanji's meaning while the next one loads", async () => {
    const { find } = await open();
    await find("learn-mode-meaning").trigger("click");
    expect(find("learn-status").text()).toContain("sun");

    let arrive!: () => void;
    onDetail = (char) =>
      new Promise((resolve) => {
        arrive = () => resolve({ data: DETAILS[char] });
      });
    await find("learn-next").trigger("click");
    expect(find("learn-position").text()).toBe("Card 2 of 2");
    expect(find("learn-status").text()).not.toContain("sun");
    arrive();
    await flushPromises();
    expect(find("learn-status").text()).toContain("moon");
  });

  it("keeps the answer a list of named groups while it loads or fails", async () => {
    const groups = (dl: ReturnType<Awaited<ReturnType<typeof open>>["find"]>) =>
      [...dl.element.children].map((c) => c.tagName);
    onDetail = () => new Promise(() => {});
    const waiting = await open();
    await waiting.find("learn-reveal").trigger("click");
    expect(groups(waiting.find("learn-answer"))).toEqual(["DIV"]);
    expect(waiting.find("learn-answer").text()).toContain("Loading…");

    onDetail = async () => {
      throw { statusCode: 500 };
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = await open();
    await failed.find("learn-reveal").trigger("click");
    const answer = failed.find("learn-answer");
    expect(groups(answer)).toEqual(["DIV"]);
    expect(answer.find("dt").text()).toBe("Details");
    expect(answer.find("button").classes()).toContain("tap-row");
    vi.mocked(console.error).mockRestore();
  });

  it("answers with a few readings and words, and a link to the rest", async () => {
    const kun = Array.from({ length: CARD_READINGS + 3 }, (_, i) => `よみ${i}`);
    const words = Array.from({ length: REVIEW_KANJI_WORDS + 2 }, (_, i) => ({
      date: `2009-10-0${i + 1}`,
      term: "日",
      kana: "ひ",
      meaning: "day",
    }));
    onDetail = async (char) => ({
      data: { ...DETAILS[char], kun, words, grade: 1 },
    });
    const { wrapper, find } = await open();
    await find("learn-reveal").trigger("click");
    const answer = find("learn-answer");
    expect(answer.text()).toContain(kun.slice(0, CARD_READINGS).join("・"));
    expect(answer.text()).not.toContain(kun[CARD_READINGS]);
    expect(answer.text()).toContain("4 strokes · Grade 1");
    expect(find("kanji-answer-more").text()).toBe("+3 more");
    expect(wrapper.findAll('[data-testid="kanji-answer-word"]')).toHaveLength(
      REVIEW_KANJI_WORDS,
    );
    expect(find("kanji-open-page").attributes("href")).toBe(kanjiPath("日"));
  });

  it("deals each primary grade as its own deck, named in full", async () => {
    const { wrapper, find } = await open({ grade: "2" });
    expect(find("learn-prompt").text()).toBe("月");
    expect(find("learn-position").text()).toBe("Card 1 of 1");
    const grades = wrapper.findAll('[data-testid="kanji-grades"] a');
    expect(grades.map((g) => g.text())).toEqual([
      "All",
      ...KANJI_PRIMARY_GRADES.map((g) => `Grade ${g}`),
      "Secondary",
      "Names",
      "Ungraded",
    ]);
    expect(
      grades.find((g) => g.attributes("aria-current") === "page")!.text(),
    ).toBe("Grade 2");
  });

  it("asks for a kanji among those that look like it, by meaning", async () => {
    onDetail = async (char) => ({
      data: {
        ...DETAILS[char],
        lookAlikes: [{ char: "白", meanings: ["white"] }],
      },
    });
    const { find } = await open();
    await find("learn-mode-alike").trigger("click");
    expect(find("learn-prompt").text()).toBe("sun");
    expect(find("learn-help").text()).toContain("pick a choice");
    await find("quiz-wrong").trigger("click");
    expect(find("quiz-picked").text()).toContain("“白” is white.");
    expect(find("kanji-answer-char").text()).toBe("日");
  });

  it("asks which kanji contains a shape, only of those that have one", async () => {
    (global as any).$fetch.mockImplementation(async (url: string) =>
      url === "/api/kanji"
        ? {
            data: {
              kanji: [
                { char: "日", count: 2, grade: 1 },
                { char: "語", count: 1, grade: 2, shape: "言" },
              ],
            },
          }
        : {
            data: {
              ...detail("語", "word"),
              shape: {
                text: "言",
                without: [{ char: "悟", meanings: ["enlightenment"] }],
              },
            },
          },
    );
    const { find } = await open();
    await find("learn-mode-shape").trigger("click");
    await flushPromises();
    expect(find("learn-position").text()).toBe("Card 1 of 1");
    expect(find("learn-prompt").text()).toBe("言");
    await find("quiz-right").trigger("click");
    expect(find("quiz-verdict").text()).toBe("Right.");
    expect(find("learn-answer").text()).toContain("語");
    expect(find("learn-answer").text()).toContain("word");

    const none = await open({ grade: "1" });
    await none.find("learn-mode-shape").trigger("click");
    expect(none.find("kanji-empty").text()).toContain("a shape to ask for");
  });

  it("says so when the choices cannot be loaded, and asks again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const index = [{ char: "語", count: 1, grade: 2, shape: "言" }];
    (global as any).$fetch.mockImplementation(async (url: string) => {
      if (url === "/api/kanji") return { data: { kanji: index } };
      throw { statusCode: 500 };
    });
    const { find } = await open();
    await find("learn-mode-shape").trigger("click");
    await flushPromises();
    const asked = (global as any).$fetch.mock.calls.length;
    await find("kanji-choices-error").find("button").trigger("click");
    expect((global as any).$fetch.mock.calls.length).toBe(asked + 1);
    vi.mocked(console.error).mockRestore();
  });

  it("does not name number keys, as it offers no choices", async () => {
    const { find } = await open();
    expect(find("learn-help").text()).not.toContain("Number keys");
  });
});
