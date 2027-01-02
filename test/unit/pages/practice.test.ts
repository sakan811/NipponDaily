import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { reactive } from "vue";
import { useRequestEvent, useRoute } from "#app";
import { jstDate } from "~~/shared/jst";
import LearnPage from "~/app/pages/learn.vue";
import { useCardStyle } from "~/app/composables/useCardStyle";
import { kanaCards } from "~/app/data/kana-guide";

const [first, second] = kanaCards();
/** What the server answers the owner's question and each saved answer with. */
let onAsk: () => unknown;
let onPost: () => unknown;
let posted: { id: string; deck: string; card: string; knew: boolean }[];
let asked: number;
const mounted: { unmount: () => void }[] = [];

const open = async (query: Record<string, string> = { view: "kana" }) => {
  vi.mocked(useRoute).mockReturnValue(
    reactive({ path: "/learn", query }) as any,
  );
  const wrapper = mount(LearnPage, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);
  const press = async (id: string) => {
    await find(id).trigger("click");
    await flushPromises();
  };
  return { find, press };
};
const setUp = (on: boolean) =>
  vi
    .mocked(useRequestEvent)
    .mockReturnValue({ context: { reviewsOn: on } } as any);

describe("Answers on the free cards", () => {
  beforeEach(() => {
    (global as any).clearStates();
    setUp(true);
    posted = [];
    asked = 0;
    onAsk = () => ({ data: { date: jstDate(), answers: 4 } });
    onPost = () => ({ data: { saved: true, date: jstDate() } });
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockImplementation(
      async (url: string, opts: any) => {
        if (url === "/api/kanji")
          return { data: { kanji: [{ char: "水", count: 3, grade: 1 }] } };
        if (url === "/api/kanji-detail")
          return {
            data: {
              char: "水",
              count: 3,
              strokeCount: 4,
              meanings: ["water"],
              on: [],
              kun: [],
              words: [],
            },
          };
        if (url !== "/api/review/practice")
          return {
            data: {
              count: 1,
              words: [
                {
                  date: "2010-01-01",
                  term: "語",
                  kana: "ご",
                  meaning: "word",
                  level: "N5",
                },
              ],
            },
          };
        if (opts?.method !== "POST") {
          asked++;
          return onAsk();
        }
        posted.push(opts.body);
        return onPost();
      },
    );
  });
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

  it("saves a chosen answer for the owner, once", async () => {
    const { find, press } = await open();
    expect(find("practice-saving").text()).toContain("4 so far today");
    await press("quiz-right");
    expect(posted).toEqual([
      {
        id: expect.any(String),
        deck: "kana",
        card: first!.kana,
        knew: true,
        waited: expect.any(Number),
      },
    ]);
    expect(find("practice-saving").text()).toContain("5 so far today");
    expect(find("practice-grade").exists()).toBe(false);
    // Turned back and answered again, it is still the same question.
    await press("learn-reveal");
    await press("quiz-wrong");
    expect(posted).toHaveLength(1);

    await press("learn-next");
    await press("quiz-wrong");
    expect(posted[1]).toMatchObject({ card: second!.kana, knew: false });
  });

  it("drops an answer the server refuses for good, and saves the next", async () => {
    onPost = () => {
      if (posted.length === 1)
        throw Object.assign(new Error(), { statusCode: 400 });
      return { data: { saved: true, date: jstDate() } };
    };
    const { find, press } = await open();
    await press("quiz-right");
    expect(find("practice-not-saved").exists()).toBe(false);
    expect(find("practice-saving").text()).toContain("4 so far today");
    await press("learn-next");
    await press("quiz-right");
    expect(posted.map((p) => p.card)).toEqual([first!.kana, second!.kana]);
    expect(find("practice-saving").text()).toContain("5 so far today");
  });

  it("counts from nothing again once the day in Japan has turned", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-24T14:00:00Z"));
    try {
      const { find } = await open();
      expect(find("practice-saving").text()).toContain("4 so far today");
      vi.setSystemTime(new Date("2026-12-24T15:00:05Z"));
      onAsk = () => ({ data: { date: jstDate(), answers: 0 } });
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
      expect(find("practice-saving").text()).toContain("0 so far today");
      expect(asked).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("says how long an answer waited, and counts it for its own day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-24T14:59:00Z"));
    try {
      onPost = () => {
        throw {};
      };
      const { find, press } = await open();
      await press("quiz-right");
      vi.setSystemTime(new Date("2026-12-24T15:01:00Z"));
      onAsk = () => ({ data: { date: jstDate(), answers: 0 } });
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
      onPost = () => ({ data: { saved: true, date: "2026-12-24" } });
      await press("practice-retry");
      expect(posted[1]).toMatchObject({ id: posted[0]!.id, waited: 120_000 });
      expect(posted[1]).not.toHaveProperty("at");
      expect(find("practice-saving").text()).toContain("0 so far today");
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts a question whose answer was shown as missed, once", async () => {
    const { find, press } = await open();
    await press("learn-reveal");
    expect(find("quiz-verdict").text()).toBe("Not this time.");
    expect(find("practice-grade").exists()).toBe(false);
    await press("learn-reveal");
    await press("quiz-right");
    expect(posted).toMatchObject([{ card: first!.kana, knew: false }]);
  });

  it("asks whether a card only turned was known, saves it and moves on", async () => {
    useCardStyle().value = "flip";
    const { find, press } = await open();
    expect(find("practice-grade").exists()).toBe(false);
    await press("learn-reveal");
    await press("practice-again");
    expect(posted).toMatchObject([{ card: first!.kana, knew: false }]);
    expect(find("learn-prompt").text()).toBe(second!.kana);

    await press("learn-reveal");
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "2", bubbles: true }),
    );
    await flushPromises();
    expect(posted[1]).toMatchObject({ card: second!.kana, knew: true });
  });

  it("saves the words and the kanji too, each by its deck", async () => {
    const words = await open({ view: "browse" });
    await words.press("learn-reveal");
    await words.press("practice-good");
    const kanji = await open({ view: "kanji" });
    await kanji.press("learn-reveal");
    await kanji.press("practice-again");
    expect(posted).toMatchObject([
      { deck: "word", card: "2010-01-01", knew: true },
      { deck: "kanji", card: "水", knew: false },
    ]);
  });

  it("never sends a stranger's answer, and says nothing is saved", async () => {
    onAsk = () => {
      throw { statusCode: 403 };
    };
    const { find, press } = await open();
    await press("quiz-right");
    await press("learn-next");
    await press("learn-reveal");
    expect(find("practice-grade").exists()).toBe(false);
    expect(find("learn-help").text()).toContain("Nothing is saved");
    expect(posted).toEqual([]);
  });

  it("does not even ask where no reviews are set up", async () => {
    setUp(false);
    const { find } = await open();
    expect(asked).toBe(0);
    expect(find("learn-help").text()).toContain("Nothing is saved");
  });

  it("keeps an answer that was not saved, and sends it again under its id", async () => {
    onPost = () => {
      throw {};
    };
    const { find, press } = await open();
    await press("quiz-right");
    expect(find("practice-not-saved").text()).toContain(
      "1 answer is not saved yet",
    );
    expect(find("review-sign-in").exists()).toBe(true);
    onPost = () => ({ data: { saved: true, date: jstDate() } });
    await press("practice-retry");
    expect(posted).toHaveLength(2);
    expect(posted[1]).toEqual({ ...posted[0], waited: expect.any(Number) });
    expect(find("practice-not-saved").exists()).toBe(false);
  });
});
