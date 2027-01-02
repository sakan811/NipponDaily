import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { useRequestEvent, useRoute } from "#app";
import LearnPage from "~/app/pages/learn.vue";
import { useCardStyle } from "~/app/composables/useCardStyle";
import { useReviewWays } from "~/app/composables/useReviewWays";
import { kanaCards } from "~/app/data/kana-guide";
import { kanaSides, mixedCardSide, mixedSide } from "~/app/utils/quiz";
import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import { LEARN_BROWSE_PATH, PROGRESS_PATH, REVIEW_PATH } from "~~/shared/nav";
import { DAILY_GOAL, REVIEW_NEW_PER_DAY, RUN_PRAISED } from "~~/shared/limits";
import { jstDate } from "~~/shared/jst";
import { REVIEW_GRADES } from "~~/shared/review";
import { streakOf } from "~~/shared/streak";

const word = (n: number) => ({
  date: `2010-01-0${n}`,
  term: `語${n}`,
  kana: `ご${n}`,
  meaning: `word ${n}`,
  level: "N5",
});

/** What the API answers, and every answer posted to it. */
let payload: Record<string, unknown>;
let posted: { id: string; deck: string; card: string; grade: string }[];
let onPost: () => void;
/** The ids sent to be undone, and what the server says of them. */
let undone: string[];
let onUndo: () => unknown;
const mounted: { unmount: () => void }[] = [];

const open = async (query: Record<string, string> = { view: "today" }) => {
  const route = reactive({ path: "/learn", query });
  vi.mocked(useRoute).mockReturnValue(route as any);
  const wrapper = mount(LearnPage, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);
  const press = async (id: string) => {
    await find(id).trigger("click");
    await flushPromises();
  };
  return { wrapper, find, press, route };
};

/** Whether the server says the reviews are set up. */
const setUp = (on: boolean) =>
  vi
    .mocked(useRequestEvent)
    .mockReturnValue({ context: { reviewsOn: on } } as any);

describe("The Learn page's reviews (/learn?view=today)", () => {
  beforeEach(() => {
    (global as any).clearStates();
    // “Mixed” asks by the day, so only its own tests leave it on.
    useReviewWays().value = { word: "term", kanji: "kanji", kana: "kana" };
    setUp(true);
    payload = {
      due: [word(1), word(2)],
      fresh: [],
      dueCount: 2,
      others: [3, 4, 5].map(word),
    };
    posted = [];
    onPost = () => {};
    undone = [];
    onUndo = () => ({ data: { undone: true } });
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockImplementation(
      async (url: string, opts: any) => {
        if (url === "/api/daily-word") return { data: { entry: {} } };
        if (url === "/api/review/undo") {
          undone.push(opts.body.id);
          return onUndo();
        }
        if (url !== "/api/review")
          return { data: { count: 1, words: [word(9)] } };
        if (opts?.method !== "POST") return { data: payload };
        posted.push(opts.body);
        onPost();
        return {
          data: { card: opts.body.card, again: opts.body.grade === "again" },
        };
      },
    );
  });
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

  it("offers Missed and Knew it only once the card is turned", async () => {
    useCardStyle().value = "flip";
    const { find, press } = await open();
    expect(find("learn-prompt").text()).toBe("語1");
    expect(find("review-again").exists()).toBe(false);
    expect(find("review-good").exists()).toBe(false);
    await press("learn-reveal");
    expect(find("learn-kana").text()).toBe("ご1");
    expect(find("review-again").text()).toBe("Missed");
    expect(find("review-good").text()).toBe("Knew it");
    expect(find("review-hard").exists()).toBe(false);
    expect(find("review-easy").exists()).toBe(false);
    expect(find("learn-shuffle").exists()).toBe(false);
  });

  it("saves each answer, moves on face down, and ends", async () => {
    useCardStyle().value = "flip";
    const { find, press } = await open();
    await press("learn-reveal");
    await press("review-good");
    expect(posted[0]).toMatchObject({ card: "2010-01-01", grade: "good" });
    expect(find("learn-prompt").text()).toBe("語2");
    expect(find("learn-answer").exists()).toBe(false);
    expect(document.activeElement).toBe(find("learn-reveal").element);
    await press("learn-reveal");
    await press("review-good");
    expect(find("review-done").text()).toContain("You answered 2 cards.");
    expect(find("review-done").text()).toContain("all for today");
    expect(find("review-done-progress").attributes("href")).toBe(PROGRESS_PATH);
    expect(find("review-done-practise").attributes("href")).toBe(
      LEARN_BROWSE_PATH,
    );
    expect(find("learn-progress-link").exists()).toBe(false);
    expect(document.activeElement).toBe(find("review-done").element);
  });

  it("asks a forgotten word again at the end, face down even when alone", async () => {
    payload = { due: [word(1)], fresh: [], dueCount: 1, others: [] };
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
    useCardStyle().value = "flip";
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

  describe("Undo last answer", () => {
    it("asks a mis-tapped card again, with every count as before", async () => {
      useCardStyle().value = "flip";
      payload.streak = answered(3);
      const { find, press } = await open();
      expect(find("review-undo").exists()).toBe(false);
      const strip = find("streak-strip").text();
      await press("learn-reveal");
      await press("review-again");
      expect(find("learn-prompt").text()).toBe("語2");
      await press("review-undo");
      expect(undone).toEqual([posted[0]!.id]);
      expect(find("learn-prompt").text()).toBe("語1");
      expect(find("learn-answer").exists()).toBe(false);
      expect(find("streak-strip").text()).toBe(strip);
      expect(find("review-undo").exists()).toBe(false);
      expect(document.activeElement).toBe(find("learn-reveal").element);
      for (let i = 0; i < 2; i++) {
        await press("learn-reveal");
        await press("review-good");
      }
      expect(posted[1]!.id).not.toBe(posted[0]!.id);
      expect(find("review-done").text()).toContain("You answered 2 cards.");
      expect(find("review-missed").exists()).toBe(false);
    });

    it("takes back the answer that ended the set", async () => {
      payload = { due: [word(1)], fresh: [], dueCount: 1, others: [] };
      const { find, press } = await open();
      await press("learn-reveal");
      await press("review-good");
      expect(find("review-done").exists()).toBe(true);
      await press("review-undo");
      expect(find("learn-prompt").text()).toBe("語1");
    });

    it("is offered for a chosen answer once the next card is on screen", async () => {
      const { find, press } = await open();
      await press("quiz-wrong");
      expect(find("review-undo").exists()).toBe(false);
      await press("review-next");
      await press("review-undo");
      expect(find("learn-prompt").text()).toBe("語1");
      expect(find("review-next").exists()).toBe(false);
      // Once the next answer is saved, the one before stays.
      await press("quiz-right");
      expect(find("review-undo").exists()).toBe(false);
    });

    it("says why an answer stays, and can be tried again when offline", async () => {
      useCardStyle().value = "flip";
      const { find, press } = await open();
      await press("learn-reveal");
      await press("review-again");
      onUndo = () => {
        throw {};
      };
      await press("review-undo");
      expect(find("learn-prompt").text()).toBe("語2");
      expect(find("review-not-undone").text()).toContain("not undone");
      expect(find("review-sign-in").exists()).toBe(true);
      onUndo = () => ({ data: { undone: false } });
      await press("review-undo");
      expect(find("review-not-undone").text()).toContain("no longer");
      expect(find("review-undo").exists()).toBe(false);
      expect(find("learn-prompt").text()).toBe("語2");
    });

    it("still saves an answer given while an undo that fails is on its way", async () => {
      const { find, press } = await open();
      await press("quiz-right");
      await press("review-next");
      let fail = () => {};
      onUndo = () => new Promise((_, no) => (fail = () => no({})));
      await press("review-undo");
      await press("quiz-right");
      expect(posted).toHaveLength(1);
      fail();
      await flushPromises();
      await press("review-next");
      expect(posted.map((p) => p.card)).toEqual([word(1).date, word(2).date]);
      expect(find("review-done").exists()).toBe(true);
    });
  });

  it("sends a changed answer as another one, as the first may have been saved", async () => {
    useCardStyle().value = "flip";
    onPost = () => {
      if (posted.length === 1)
        throw Object.assign(new Error(), { statusCode: 502 });
    };
    const { press } = await open();
    await press("learn-reveal");
    await press("review-good");
    await press("review-again");
    expect(posted.map((p) => p.grade)).toEqual(["good", "again"]);
    expect(posted[1]!.id).not.toBe(posted[0]!.id);
  });

  it("forgets an unsaved answer once the cards are loaded again", async () => {
    payload = { due: [], fresh: [word(1)], dueCount: 0, others: [] };
    onPost = () => {
      if (posted.length === 1)
        throw Object.assign(new Error(), { statusCode: 502 });
    };
    const { press, route } = await open();
    await press("review-known");
    await press("learn-reveal");
    await press("review-good");
    expect(posted[0]).toMatchObject({ known: true });
    route.query = { view: "today", level: "N5" };
    await flushPromises();
    await press("review-learn");
    await press("learn-reveal");
    await press("review-good");
    expect(posted[1]).not.toHaveProperty("known");
    expect(posted[1]!.id).not.toBe(posted[0]!.id);
  });

  describe("left open past midnight in Japan", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-24T14:00:00Z"));
    });
    afterEach(() => void vi.useRealTimers());
    const wake = async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
    };
    const dayOf = (cards: number[]) => {
      const today = jstDate();
      return {
        due: cards.map(word),
        fresh: [],
        dueCount: cards.length,
        others: [],
        streak: streakOf([[{ date: today, answers: 1, knew: 1 }]], today),
      };
    };
    const turnDay = () => {
      vi.setSystemTime(new Date("2026-12-24T15:00:05Z"));
      payload = dayOf([3, 4]);
    };

    it("takes up the new day's cards at once when none is being answered", async () => {
      payload = dayOf([1, 2]);
      const { find } = await open();
      await wake();
      expect(find("learn-prompt").text()).toBe("語1");
      turnDay();
      await wake();
      expect(find("learn-prompt").text()).toBe("語3");
    });

    it("leaves a turned card to be answered first", async () => {
      useCardStyle().value = "flip";
      payload = dayOf([1, 2]);
      const { find, press } = await open();
      await press("learn-reveal");
      turnDay();
      await wake();
      expect(find("learn-prompt").text()).toBe("語1");
      await press("review-good");
      expect(posted).toMatchObject([{ card: word(1).date }]);
      expect(find("learn-prompt").text()).toBe("語3");
    });

    it("leaves a reading being typed", async () => {
      payload = dayOf([1, 2]);
      const { wrapper, find, press } = await open();
      await press("learn-style-type");
      const box = wrapper.find<HTMLInputElement>("input");
      box.element.focus();
      await box.setValue("g");
      turnDay();
      await wake();
      expect(find("learn-prompt").text()).toBe("語1");
    });
  });

  it("answers a turned flip card with key 1 or 2", async () => {
    const { press } = await open();
    await press("learn-style-flip");
    const key = async (k: string) => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
      await flushPromises();
    };
    await key("2");
    expect(posted).toEqual([]);
    (document.querySelector('[data-testid="learn-reveal"]') as any).click();
    await flushPromises();
    await key("2");
    expect(posted[0]!.grade).toBe("good");
  });

  it("asks for the level in the address, and again when it changes", async () => {
    const { route } = await open({ level: "N4" });
    const levels = () =>
      (global as any).$fetch.mock.calls
        .filter((c: any) => c[0] !== "/api/review/practice")
        .map((c: any) => c[1].query?.level);
    expect(levels()).toEqual(["N4"]);
    route.query = { level: "nope" };
    await flushPromises();
    expect(levels()).toEqual(["N4", undefined]);
  });

  it("says when the next word is due, and offers the rest of a long day", async () => {
    payload = { due: [], fresh: [], dueCount: 0, nextInDays: 1, others: [] };
    const quiet = await open();
    expect(quiet.find("review-done").text()).toContain("due tomorrow");
    payload = { due: [], fresh: [], dueCount: 5, others: [] };
    const busy = await open();
    expect(busy.find("review-more").text()).toBe("Next set");
  });

  it("does not repeat a next day read before the answers", async () => {
    payload = {
      due: [word(1)],
      fresh: [],
      dueCount: 1,
      nextInDays: 9,
      others: [],
    };
    const { find, press } = await open();
    await press("learn-reveal");
    await press("review-good");
    expect(find("review-done").text()).toContain("You answered 1 card.");
    expect(find("review-done").text()).not.toContain("due in");
  });

  const TODAY = "2012-10-09";
  const answered = (answers: number) =>
    streakOf([[{ date: TODAY, answers, knew: answers }]], TODAY);

  it("counts each answer into the streak and the goal, and praises a good set", async () => {
    payload = {
      due: [1, 2, 3].map(word),
      fresh: [],
      dueCount: 3,
      others: [4, 5, 6].map(word),
      streak: answered(DAILY_GOAL - 4),
    };
    const { find, press } = await open();
    for (let i = 1; i <= 3; i++) {
      await press("quiz-right");
      expect(find("review-run").exists()).toBe(i >= RUN_PRAISED);
      await press("review-next");
    }
    expect(find("streak-strip").text()).toContain("1-day streak");
    expect(find("streak-strip").text()).toContain(
      `${DAILY_GOAL - 1} of ${DAILY_GOAL} today`,
    );
    expect(find("review-sum").text()).toBe(
      "100% right · 3 in a row · 30 points",
    );
    expect(find("hanamaru").exists()).toBe(true);
    expect(find("review-revise").attributes("to")).toBe(
      "/learn?view=today&revise=1",
    );
  });

  it("ends a set with a miss without the flower, and still says what it earned", async () => {
    const { find, press } = await open();
    await press("quiz-wrong");
    await press("review-next");
    for (let i = 0; i < 2; i++) {
      await press("quiz-right");
      await press("review-next");
    }
    expect(find("review-sum").text()).toContain("67% right");
    expect(find("hanamaru").exists()).toBe(false);
    // A database that cannot count the days shows no streak.
    expect(find("streak-strip").exists()).toBe(false);
  });

  it("mixes the kana from the first review, turned or chosen, but not a new or a typed one", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    (global as any).clearStates();
    const card = kanaCards().find((c) => c.kana === "ア")!;
    const plain = "ア";
    const day = Array.from({ length: 60 }, (_, i) =>
      new Date(Date.UTC(2012, 1, 1 + i)).toISOString().slice(0, 10),
    ).find((d) => mixedCardSide(kanaSides(card), plain, d) === "sound")!;
    vi.setSystemTime(new Date(`${day}T03:00:00Z`));
    const query = { view: "today", deck: "kana" };
    payload = { due: [{ kana: plain }], fresh: [], dueCount: 1, others: [] };
    const { find, press, wrapper } = await open(query);
    expect(find("learn-prompt").text()).toBe("a");
    await press("learn-style-flip");
    expect(find("learn-prompt").text()).toBe("a");
    await press("learn-style-type");
    expect(find("learn-prompt").text()).toBe(plain);
    await press("learn-style-choose");
    wrapper.unmount();
    payload = { due: [], fresh: [{ kana: plain }], dueCount: 0, others: [] };
    const fresh = await open(query);
    expect(fresh.find("learn-prompt").text()).toBe(plain);
    await fresh.press("review-learn");
    expect(fresh.find("learn-prompt").text()).toBe("a");
    vi.useRealTimers();
  });

  it("mixes every way to ask a word, by the day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const sentence = {
      id: 11,
      enId: 12,
      ja: "これは語1です。",
      en: "This is word 1.",
      form: "語1",
    };
    payload = {
      ...payload,
      sentences: { "2010-01-01": sentence },
    };
    (global as any).clearStates();
    const seen = new Set<string>();
    for (let day = 1; day <= 60 && seen.size < 7; day++) {
      vi.setSystemTime(new Date(Date.UTC(2012, 1, day)));
      const { find, press, wrapper } = await open();
      const side = mixedSide(word(1) as any, jstDate(), {
        sentence: true,
        alike: true,
      });
      seen.add(side);
      if (side === "tiles")
        expect(find("quiz-tiles").exists(), side).toBe(true);
      else
        expect(find("quiz-right").text(), side).toBe(
          { kana: "ご1", alike: "word 1", term: "word 1" }[side as string] ??
            "語1",
        );
      const prompt = find("learn-prompt").text();
      if (side === "gap") {
        expect(prompt).not.toContain("語1");
        expect(find("sentence-gap").exists()).toBe(true);
        expect(find("learn-gap-en").text()).toBe(sentence.en);
        expect(wrapper.text()).toContain("Tatoeba #11");
        await press("quiz-right");
        expect(find("learn-prompt").text()).toBe(sentence.ja);
        for (const id of ["learn-term", "learn-kana", "learn-meaning"])
          expect(find(id).exists(), id).toBe(true);
      } else
        expect(prompt).toBe(
          { meaning: "word 1", reading: "ご1" }[side as string] ?? "語1",
        );
      await press("learn-style-type");
      expect(find("learn-prompt").text()).toBe("語1");
      await press("learn-style-choose");
      wrapper.unmount();
    }
    expect(seen.size).toBe(7);
    vi.useRealTimers();
  });

  it("says so when fewer new words join", async () => {
    expect((await open()).find("review-pace").text()).not.toContain(
      "fewer than",
    );
    payload = { ...payload, newPerDay: 5 };
    expect((await open()).find("review-pace").text()).toContain(
      `fewer than the usual ${REVIEW_NEW_PER_DAY.word}`,
    );
  });

  it("offers a quick review only while cards are due", async () => {
    expect((await open()).find("review-quick").attributes("href")).toBe(
      "/learn?view=today&quick=1",
    );
    payload = { ...payload, due: [], fresh: [word(1)], dueCount: 0 };
    expect((await open()).find("review-quick").exists()).toBe(false);
  });

  it("asks a few due cards by choices alone in a quick review", async () => {
    useReviewWays().value.word = "mixed";
    useCardStyle().value = "type";
    payload = { ...payload, due: [word(1)], dueCount: 3, heldNew: 4 };
    const { find, press, route } = await open({ view: "today", quick: "1" });
    const asked = (global as any).$fetch.mock.calls.filter(
      (c: any) => c[0] === "/api/review",
    );
    expect(asked[0][1].query).toEqual({ deck: "word", quick: "1" });
    expect(find("quick-note").exists()).toBe(true);
    expect(find("learn-options").exists()).toBe(false);
    expect(find("learn-prompt").text()).toBe("語1");
    expect(find("today-decks-kanji").attributes("href")).toContain("quick=1");
    await press("quiz-right");
    await press("review-next");
    expect(posted[0]).toMatchObject({ card: "2010-01-01", grade: "good" });
    expect(find("review-done").text()).toContain("6 more words are waiting");
    expect(find("review-more").text()).toBe("Another quick set");
    expect(find("review-back").attributes("to")).toBe("/learn?view=today");
    expect(useCardStyle().value).toBe("type");
    // Only new cards are left: a quick set has nothing to ask.
    payload = { due: [], fresh: [], dueCount: 0, heldNew: 4, others: [] };
    route.query = { view: "today", quick: "1", deck: "kana" };
    await flushPromises();
    expect(find("review-done").text()).toContain("No kana are due now");
    expect(find("review-done").text()).toContain("New ones wait");
    expect(find("review-more").exists()).toBe(false);
    // With nothing left for today, it does not lead back to an empty deck.
    payload = { due: [word(1)], fresh: [], dueCount: 1, others: [] };
    route.query = { view: "today", quick: "1" };
    await flushPromises();
    await press("learn-reveal");
    await press("review-good");
    expect(find("review-back").exists()).toBe(false);
    expect(find("review-revise").exists()).toBe(true);
  });

  it("revises the weakest words apart from the day's", async () => {
    payload = {
      due: [word(1)],
      fresh: [],
      dueCount: 1,
      others: [3, 4, 5].map(word),
      elsewhere: { word: 7 },
    };
    const { find, press, route } = await open({ view: "today", revise: "1" });
    const asked = (global as any).$fetch.mock.calls.filter(
      (c: any) => c[0] === "/api/review",
    );
    expect(asked[0][1].query).toEqual({ deck: "word", revise: "1" });
    expect(find("revise-note").exists()).toBe(true);
    expect(find("learn-levels").exists()).toBe(false);
    await press("quiz-right");
    await press("review-next");
    expect(find("today-decks-word").text()).toContain("7 left today");
    expect(find("review-done").text()).toContain("end of this revision");
    expect(find("review-back").attributes("to")).toBe("/learn?view=today");
    payload = { due: [], fresh: [], dueCount: 0, others: [] };
    route.query = { view: "today", revise: "1", deck: "kana" };
    await flushPromises();
    expect(find("review-done").text()).toContain("no kana to revise");
  });

  it("shows a new word before it asks for it, and saves nothing until then", async () => {
    payload = { ...payload, due: [word(1)], fresh: [word(2)], dueCount: 1 };
    const { find, press } = await open();
    await press("quiz-right");
    await press("review-next");
    expect(find("learn-card").text()).toContain("New word");
    expect(find("learn-meaning").text()).toBe("word 2");
    expect(find("learn-sentence").exists()).toBe(true);
    for (const id of ["quiz-choices", "learn-reveal", "review-next"])
      expect(find(id).exists(), id).toBe(false);
    expect(document.activeElement).toBe(find("review-learn").element);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "2" }));
    await press("review-learn");
    // The only card left: it is asked at once, face down.
    expect(posted).toHaveLength(1);
    expect(find("learn-prompt").text()).toBe("語2");
    expect(find("learn-answer").exists()).toBe(false);
    await press("quiz-right");
    expect(posted[1]).toMatchObject({ card: "2010-01-02", grade: "good" });
    expect(posted[1]).not.toHaveProperty("known");
    await press("review-next");
    expect(find("review-done").text()).toContain("You answered 2 cards.");
  });

  it("asks a new word at once when it is known already, and says so", async () => {
    payload = { ...payload, due: [], fresh: [1, 2].map(word), dueCount: 0 };
    const { find, press } = await open();
    await press("review-known");
    expect(find("learn-prompt").text()).toBe("語1");
    expect(find("learn-answer").exists()).toBe(false);
    await press("quiz-right");
    expect(posted[0]).toMatchObject({ card: "2010-01-01", known: true });
    await press("review-next");
    expect(find("learn-card").text()).toContain("New word");
    // Enter alone goes on, before anything has focus.
    (document.activeElement as HTMLElement).blur();
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", cancelable: true }),
    );
    await flushPromises();
    expect(find("quiz-choices").exists()).toBe(true);
  });

  it("tells what a wrong pick was, opens a sentence, and lists the miss at the end", async () => {
    payload = { ...payload, due: [word(1)], dueCount: 1 };
    const { find, press } = await open();
    const picked = find("quiz-wrong").text();
    await press("quiz-wrong");
    expect(find("quiz-picked").text()).toBe(
      `“${picked}” is 語${picked.slice(-1)}.`,
    );
    expect(find("learn-sentence").exists()).toBe(true);
    // The sentence takes no focus from the card.
    expect(document.activeElement).not.toBe(find("learn-sentence").element);
    await press("review-next");
    await press("quiz-right");
    expect(find("quiz-picked").text()).toBe(`You picked “${picked}” before.`);
    expect(find("learn-sentence").exists()).toBe(false);
    await press("review-next");
    const link = find("review-missed").find("a");
    expect(link.text()).toBe("語1");
    expect(link.attributes("href")).toBe("/words/2010-01-01");
    expect(find("review-missed").findAll("li")).toHaveLength(1);
  });

  /** The reviews fail; the free cards still answer. */
  const failing = (error: object) =>
    (global as any).$fetch.mockImplementation(async (url: string) => {
      if (url === "/api/review") throw Object.assign(new Error(), error);
      return { data: { count: 1, words: [word(9)] } };
    });

  it("tells the owner what went wrong, and how to come back", async () => {
    const told = async () => (await open()).find("review-trouble").text();
    failing({});
    expect(await told()).toContain("sign in");
    const away = await open();
    expect(away.find("review-sign-in").attributes("href")).toBe(REVIEW_PATH);
    failing({ statusCode: 502 });
    expect(await told()).toContain("paused");
    failing({
      statusCode: 502,
      data: { data: { reason: REVIEW_KEY_REFUSED } },
    });
    const refused = await told();
    expect(refused).toContain("secret key");
    expect(refused).not.toContain("paused");
  });

  it("tries again in place when the reviews could not be reached", async () => {
    const answers = (global as any).$fetch.getMockImplementation();
    failing({});
    const { find, press } = await open();
    (global as any).$fetch.mockImplementation(answers);
    await press("review-retry");
    expect(find("learn-prompt").text()).toBe("語1");
  });

  it("offers the sign-in beside an unsaved answer only when it could help", async () => {
    for (const [error, offered] of [
      [{}, true],
      [{ statusCode: 403 }, true],
      [{ statusCode: 502 }, false],
    ] as const) {
      onPost = () => {
        throw Object.assign(new Error(), error);
      };
      const { find, press } = await open();
      await press("quiz-right");
      // Told once, in the bar of buttons that stays on screen.
      const alerts = find("learn-steps").findAll("[role=alert]");
      expect(alerts).toHaveLength(1);
      expect(alerts[0]!.attributes("data-testid")).toBe("review-not-saved");
      expect(find("review-sign-in").exists()).toBe(offered);
    }
  });

  it("says what the level row picks, and the keys as they are", async () => {
    const { find, wrapper } = await open();
    expect(find("learn-levels-label").text()).toBe("New words from");
    expect(find("learn-levels-label").classes()).not.toContain(
      "max-sm:sr-only",
    );
    expect(wrapper.text()).toContain("Number keys: pick a choice");
    for (const { label } of REVIEW_GRADES)
      expect(wrapper.text()).toContain(label);
    expect(wrapper.text()).not.toContain("1 or 2");
  });

  it("gives a stranger the free cards, with no sign of the reviews", async () => {
    failing({ statusCode: 403 });
    for (const query of [{}, { view: "today" }]) {
      const { find } = await open(query);
      expect(find("learn-prompt").text()).toBe("語9");
      expect(find("review-trouble").exists()).toBe(false);
      expect(find("learn-view-today").exists()).toBe(false);
      expect(find("learn-view-kana").exists()).toBe(true);
    }
  });

  it("gives the free cards at the plain address when the reviews cannot be reached", async () => {
    failing({});
    const { find } = await open({});
    expect(find("learn-prompt").text()).toBe("語9");
    expect(find("learn-view-browse").attributes("aria-current")).toBe("page");
    expect(find("learn-view-today").exists()).toBe(true);
  });

  it("opens at the plain address only where they are set up", async () => {
    expect((await open({})).find("learn-prompt").text()).toBe("語1");
    (global as any).clearStates();
    setUp(false);
    const { find } = await open({});
    expect(find("learn-prompt").text()).toBe("語9");
    expect(find("learn-view-today").exists()).toBe(false);
    expect(find("learn-view-kana").exists()).toBe(true);
    expect((global as any).$fetch).not.toHaveBeenLastCalledWith(
      "/api/review",
      expect.anything(),
    );
  });

  it("deals a deck in the address, and keeps every way back to it", async () => {
    const { find, wrapper } = await open({ level: "N5" });
    expect(find("learn-prompt").text()).toBe("語9");
    expect(find("learn-view-today").attributes("href")).toBe(
      "/learn?view=today&level=N5",
    );
    // The plain address is the reviews', so no link to a deck may be it.
    const links = wrapper.findAll("main a, section a, nav a");
    const decks = links.filter((a) =>
      ["All", "Words"].includes(a.text().trim()),
    );
    expect(decks.length).toBeGreaterThan(1);
    for (const a of decks) expect(a.attributes("href")).not.toBe("/learn");
  });

  it("offers a sentence on a turned card, asked for word by word", async () => {
    useCardStyle().value = "flip";
    const { find, press } = await open();
    await press("learn-reveal");
    expect(find("learn-sentence-show").exists()).toBe(true);
    await press("learn-sentence-show");
    expect(find("learn-sentence").exists()).toBe(true);
    await press("review-good");
    await press("learn-reveal");
    expect(find("learn-sentence").exists()).toBe(false);
  });

  it("auto-grades a quiz choice and offers Next without rating buttons", async () => {
    const { find, press, wrapper } = await open();
    expect(wrapper.findAll('[data-testid="quiz-wrong"]')).toHaveLength(3);
    expect(find("quiz-right").text()).toBe("word 1");
    await press("quiz-wrong");
    expect(find("quiz-verdict").text()).toBe("Not this time.");
    // The one picked is marked, and the right one.
    const marks = wrapper
      .findAll('[data-testid="quiz-wrong"]')
      .map((c) => c.classes("border-error-500"));
    expect(marks).toEqual([true, false, false]);
    expect(find("quiz-right").classes("border-primary-500")).toBe(true);
    expect(find("learn-answer").exists()).toBe(true);
    expect(posted[0]).toMatchObject({ card: "2010-01-01", grade: "again" });
    expect(find("review-again").exists()).toBe(false);
    expect(find("review-good").exists()).toBe(false);
    expect(find("review-next").text()).toBe("Next");
    await press("review-next");
    expect(find("learn-prompt").text()).toBe("語2");
    await press("quiz-right");
    expect(find("quiz-verdict").text()).toBe("Right.");
    expect(posted[1]).toMatchObject({ card: "2010-01-02", grade: "good" });
    await press("review-next");
    // The missed word comes back at the end.
    expect(find("learn-prompt").text()).toBe("語1");
  });

  it.each(["choose", "type"] as const)(
    "counts a question whose answer was shown as missed, once (%s)",
    async (style) => {
      useCardStyle().value = style;
      const { find, press, wrapper } = await open();
      await press("learn-reveal");
      expect(find("quiz-verdict").text()).toBe("Not this time.");
      expect(find("review-good").exists()).toBe(false);
      expect(posted).toMatchObject([{ card: word(1).date, grade: "again" }]);
      // Turned back and answered right, it is still missed.
      await press("learn-reveal");
      if (style === "type") {
        await find("quiz-typed").setValue("ご1");
        await wrapper.find("form").trigger("submit");
      } else await press("quiz-right");
      await flushPromises();
      expect(posted).toHaveLength(1);
      await press("review-next");
      expect(find("learn-prompt").text()).toBe("語2");
    },
  );

  it("offers the choice a card was mixed up with again, and names it", async () => {
    payload = {
      ...payload,
      others: Array.from({ length: 30 }, (_, i) => ({
        ...word(3),
        date: `2011-01-${String(i + 1).padStart(2, "0")}`,
        term: `他${i}`,
        kana: `た${i}`,
        meaning: `other ${i}`,
      })),
    };
    const { find, press, wrapper } = await open();
    const wrongs = () =>
      wrapper.findAll('[data-testid="quiz-wrong"]').map((c) => c.text());
    const [picked] = wrongs();
    await press("quiz-wrong");
    await press("review-next");
    await press("quiz-right");
    expect(find("quiz-picked").text()).toBe("");
    await press("review-next");
    expect(find("learn-prompt").text()).toBe("語1");
    expect(wrongs()).toContain(picked);
    expect(wrongs()).toHaveLength(3);
    await press("quiz-right");
    expect(find("quiz-picked").text()).toBe(`You picked “${picked}” before.`);
    await press("review-next");
    expect(find("review-mix-up").text()).toContain(
      `You picked “${picked}” (他`,
    );
  });

  it("offers a mix-up of an earlier visit, and saves a new one", async () => {
    payload.mixUps = {
      [word(1).date]: [
        { side: "kana", right: "ご1", wrong: "よる", of: "夜" },
        { side: "alike", right: "word 1", wrong: "night", of: "夜" },
      ],
    };
    const { find, press, wrapper } = await open();
    const choices = wrapper.findAll('[data-testid="quiz-wrong"]');
    expect(choices.map((c) => c.text())).toContain("night");
    await press("quiz-right");
    expect(find("quiz-picked").text()).toBe("You picked “night” before.");
    expect(posted[0]).not.toHaveProperty("mixUp");
    await press("review-next");
    const wrong = find("quiz-wrong").text();
    await press("quiz-wrong");
    expect(posted[1]).toMatchObject({
      grade: "again",
      mixUp: { side: "term", right: "word 2", wrong, of: expect.any(String) },
    });
  });

  it("forgets a mix-up that was taken back", async () => {
    const { find, press } = await open();
    await press("quiz-wrong");
    await press("review-next");
    await press("review-undo");
    await press("quiz-right");
    expect(find("quiz-picked").text()).toBe("");
  });

  it("keeps a right answer right when the card is turned back and shown", async () => {
    const { find, press } = await open();
    await press("quiz-right");
    await press("learn-reveal");
    await press("learn-reveal");
    expect(find("quiz-verdict").text()).toBe("");
    await press("review-next");
    expect(posted).toMatchObject([{ card: word(1).date, grade: "good" }]);
  });

  it("advances an auto-graded quiz card with Enter", async () => {
    const { find } = await open();
    const key = async (k: string) => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: k, cancelable: true }),
      );
      await flushPromises();
    };
    await key("1");
    expect(find("learn-answer").exists()).toBe(true);
    expect(posted).toHaveLength(1);
    await key("Enter");
    expect(find("learn-prompt").text()).toBe("語2");
  });

  /** A key pressed where focus is; whether the page left it to the browser. */
  const pressKey = async (key: string) => {
    const event = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    await flushPromises();
    return !event.defaultPrevented;
  };

  it("leaves Enter and Space to a focused link or button once answered", async () => {
    const { find, press } = await open();
    await press("quiz-right");
    for (const id of [
      "learn-sentence-show",
      "learn-word-link",
      "learn-reveal",
      "learn-view-browse",
      "review-next",
    ])
      for (const key of ["Enter", " "]) {
        (find(id).element as HTMLElement).focus();
        expect(await pressKey(key), `${id} ${key}`).toBe(true);
        expect(find("learn-prompt").text()).toBe("語1");
      }
    // The browser's own click on Next moves on, by one card.
    await press("review-next");
    expect(find("learn-prompt").text()).toBe("語2");
    expect(find("learn-position").text()).toBe("Card 2 of 2");
  });

  it("moves on by keys alone: a number picks and takes focus, Enter goes on", async () => {
    const { find } = await open();
    (find("learn-reveal").element as HTMLElement).focus();
    await pressKey("1");
    expect(
      document.activeElement?.closest('[data-testid="quiz-choices"]'),
    ).not.toBeNull();
    expect(await pressKey("Enter")).toBe(false);
    expect(find("learn-prompt").text()).toBe("語2");
  });

  it("retries a failed auto-save when pressing Next", async () => {
    onPost = () => {
      if (posted.length === 1)
        throw Object.assign(new Error(), { statusCode: 502 });
    };
    const { find, press } = await open();
    await press("quiz-right");
    expect(find("review-not-saved").exists()).toBe(true);
    expect(find("review-next").text()).toBe("Try again");
    expect(find("learn-prompt").text()).toBe("語1");
    await press("review-next");
    expect(posted[1]!.id).toBe(posted[0]!.id);
    expect(find("review-not-saved").exists()).toBe(false);
    expect(find("learn-prompt").text()).toBe("語1");
    await press("review-next");
    expect(find("learn-prompt").text()).toBe("語2");
  });

  const kanji = (char: string, meaning: string) => ({
    char,
    count: 3,
    grade: 1,
    strokeCount: 4,
    on: ["スイ"],
    kun: ["みず"],
    meanings: [meaning],
  });

  it("puts a reading together from tiles, when the reader asks for it", async () => {
    const { find, press, wrapper } = await open();
    await press("learn-way-tiles");
    const place = async (text: string) => {
      const tile = wrapper
        .findAll('[data-testid="quiz-tile"]')
        .find(
          (t) => t.text() === text && t.attributes("aria-disabled") !== "true",
        );
      await tile!.trigger("click");
    };
    await place("1");
    expect(find("quiz-built").text()).toContain("1");
    await press("quiz-tile-back");
    await place("ご");
    await place("1");
    await find("quiz-tiles").trigger("submit");
    await flushPromises();
    expect(find("quiz-verdict").text()).toBe("Right.");
    expect(document.activeElement).toBe(find("quiz-built").element);
    expect(posted[0]).toMatchObject({ card: "2010-01-01", grade: "good" });
    // The next card is asked the same way, and a wrong answer is a miss.
    await press("review-next");
    await place("ご");
    await find("quiz-tiles").trigger("submit");
    await flushPromises();
    expect(posted[1]).toMatchObject({ card: "2010-01-02", grade: "again" });
  });

  it("asks a kanji by its look-alikes, its reading and a word it is left out of", async () => {
    const alikes = [
      { char: "氷", meanings: ["ice"] },
      { char: "永", meanings: ["eternity"] },
    ];
    payload = {
      due: [
        {
          ...kanji("水", "water"),
          lookAlikes: alikes,
          gap: {
            word: {
              ...word(1),
              term: "水車",
              kana: "すいしゃ",
              meaning: "water wheel",
            },
            without: alikes.slice(1),
          },
        },
      ],
      fresh: [],
      dueCount: 1,
      others: [{ ...kanji("木", "tree"), on: ["モク"], kun: ["き"] }],
    };
    const { find, press } = await open({ view: "today", deck: "kanji" });
    await press("learn-way-alike");
    expect(find("learn-prompt").text()).toBe("water");
    expect(find("quiz-right").text()).toBe("水");
    await press("learn-way-reading");
    expect(find("learn-prompt").text()).toBe("水");
    expect(["モク", "き"]).toContain(find("quiz-wrong").text());
    await press("learn-way-gap");
    expect(find("learn-prompt").text()).not.toContain("水");
    expect(find("learn-gap-en").text()).toContain("すいしゃ");
    expect(find("quiz-wrong").text()).toBe("永");
    await press("quiz-right");
    expect(find("learn-prompt").text()).toBe("水車");
    expect(posted[0]).toMatchObject({
      deck: "kanji",
      card: "水",
      grade: "good",
    });
  });

  it("asks a kana by its sound, its look-alikes and its twin", async () => {
    payload = { due: [{ kana: "シ" }], fresh: [], dueCount: 1, others: [] };
    const { wrapper, find, press } = await open({
      view: "today",
      deck: "kana",
    });
    await press("learn-way-alike");
    expect(find("learn-prompt").text()).toBe("shi");
    expect(find("quiz-right").text()).toBe("シ");
    expect(
      wrapper.findAll('[data-testid="quiz-wrong"]').map((w) => w.text()),
    ).toContain("ツ");
    await press("learn-way-pair");
    expect(find("learn-prompt").text()).toBe("シ");
    expect(find("quiz-right").text()).toBe("し");
    await press("quiz-right");
    expect(find("kana-answer-twin").text()).toBe("し");
    expect(find("kana-answer").text()).toBe("shi");
  });

  it("reviews the kanji: chosen by meaning or typed by reading, with their credit", async () => {
    payload = {
      due: [kanji("水", "water"), kanji("火", "fire")],
      fresh: [],
      dueCount: 2,
      others: [kanji("木", "tree"), kanji("金", "gold")],
      elsewhere: { word: 3, kana: 0 },
    };
    const { find, press, wrapper } = await open({
      view: "today",
      deck: "kanji",
      grade: "1",
    });
    expect((global as any).$fetch).toHaveBeenCalledWith(
      "/api/review",
      expect.objectContaining({ query: { deck: "kanji", grade: "1" } }),
    );
    expect(find("today-decks-kanji").attributes("aria-current")).toBe("page");
    expect(find("today-decks-kanji").text()).toContain("2 left today");
    expect(find("today-picks-2").attributes("href")).toBe(
      "/learn?view=today&deck=kanji&grade=2",
    );
    expect(wrapper.text()).toContain("KANJIDIC2");
    expect(find("learn-prompt").text()).toBe("水");
    expect(find("quiz-right").text()).toBe("water");
    await press("quiz-right");
    expect(posted[0]).toMatchObject({
      deck: "kanji",
      card: "水",
      grade: "good",
    });
    expect(find("learn-answer").text()).toContain("スイ");
    await press("review-next");
    expect(find("today-decks-kanji").text()).toContain("1 left today");

    await press("learn-style-type");
    expect(find("learn-card").text()).toContain("How is it read?");
    await find("quiz-typed").setValue("mizu");
    await find("quiz-check").trigger("submit");
    await flushPromises();
    await press("review-next");
    // The end leads on to the decks that still hold something.
    expect(find("review-done").text()).toContain("all the kanji for today");
    expect(find("review-go-word").text()).toBe("Go on to 3 words");
    expect(find("review-go-kana").exists()).toBe(false);
  });

  it("reviews the kana by their sound, and asks a missed one again", async () => {
    payload = {
      due: [{ kana: "ア" }],
      fresh: [],
      dueCount: 1,
      others: [],
      elsewhere: { word: 0, kanji: 0 },
    };
    const { find, press } = await open({ view: "today", deck: "kana" });
    expect(find("learn-prompt").text()).toBe("ア");
    expect(find("quiz-right").text()).toBe("a");
    await press("quiz-wrong");
    expect(posted[0]).toMatchObject({
      deck: "kana",
      card: "ア",
      grade: "again",
    });
    await press("review-next");
    expect(find("learn-prompt").text()).toBe("ア");
    expect(find("today-decks-kana").text()).toContain("1 left today");
  });

  it("never gives a card the last one's answer after a change of deck", async () => {
    const kanji = { char: "水", meanings: ["water"], on: ["スイ"], kun: [] };
    const { find, press, route } = await open({ view: "today" });
    await press("learn-style-choose");
    const choice = find("quiz-choices")
      .findAll("button")
      .find((b) => b.text().includes("word 1"))!;
    await choice.trigger("click");
    await flushPromises();
    expect(posted).toHaveLength(1);
    await press("learn-reveal");
    payload = { due: [kanji], fresh: [], dueCount: 1, others: [] };
    route.query = { view: "today", deck: "kanji" };
    await flushPromises();
    await press("learn-reveal");
    expect(find("review-next").exists()).toBe(false);
    expect(find("review-again").exists()).toBe(true);
    expect(posted).toHaveLength(1);
  });

  it("sends an answer given while the last deck's is still being saved", async () => {
    const { find, press, route } = await open();
    await press("learn-style-flip");
    await press("learn-reveal");
    let finish = () => {};
    const real = (global as any).$fetch.getMockImplementation();
    (global as any).$fetch.mockImplementation(async (url: string, o: any) => {
      if (o?.method === "POST" && !posted.length)
        await new Promise<void>((done) => (finish = done));
      return real(url, o);
    });
    await find("review-good").trigger("click");
    const kana = { kana: "あ" };
    payload = { due: [kana], fresh: [], dueCount: 1, others: [] };
    route.query = { view: "today", deck: "kana" };
    await flushPromises();
    await press("learn-reveal");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "2" }));
    finish();
    await flushPromises();
    await flushPromises();
    expect(posted.map((p) => p.card)).toEqual(["2010-01-01", "あ"]);
  });

  it.each([
    ["deck", { deck: "kana" }, { kana: "あ" }],
    ["level", { level: "N4" }, word(7)],
  ])(
    "saves nothing for a card not yet answered when the %s changes during a save",
    async (_, query, next) => {
      const { find, press, route } = await open();
      await press("learn-style-choose");
      let finish = () => {};
      const real = (global as any).$fetch.getMockImplementation();
      (global as any).$fetch.mockImplementation(async (url: string, o: any) => {
        if (o?.method === "POST" && !posted.length)
          await new Promise<void>((done) => (finish = done));
        return real(url, o);
      });
      await find("quiz-right").trigger("click");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      payload = { due: [next], fresh: [], dueCount: 1, others: [] };
      route.query = { view: "today", ...query } as any;
      await flushPromises();
      finish();
      await flushPromises();
      await flushPromises();
      expect(posted.map((p) => p.card)).toEqual(["2010-01-01"]);
      expect(find("learn-answer").exists()).toBe(false);
    },
  );

  it("changes deck in place, and keeps the others open when one has trouble", async () => {
    const { find, route } = await open();
    expect(find("learn-prompt").text()).toBe("語1");
    failing({ statusCode: 502, data: { data: { reason: REVIEW_DB_BEHIND } } });
    route.query = { view: "today", deck: "kanji" };
    await flushPromises();
    expect(find("review-trouble").text()).toContain("supabase/migrations/");
    expect(find("today-decks-word").attributes("href")).toBe(
      "/learn?view=today",
    );
  });
});
