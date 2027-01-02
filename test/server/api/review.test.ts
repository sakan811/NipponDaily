import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLocalJWKSet,
  createRemoteJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose";
import { lookAlikes } from "~/app/utils/quiz";
import { reviewWordOf } from "~/server/utils/review-word";
import { isOwnerToken, reviewConfigOf } from "~/server/utils/review-access";
import {
  MAX_CHOICE_LENGTH,
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
  REVIEW_CHOICE_POOL,
  REVIEW_KANJI_WORDS,
  REVIEW_KNOWN_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_QUICK_LIMIT,
  REVIEW_SESSION_LIMIT,
} from "~~/shared/limits";
import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import { kanjiIndex } from "~~/shared/kanji";
import { byFrequency } from "~~/shared/explore";
import { openWords } from "~~/shared/words";

const CONFIG = {
  supabaseUrl: "https://db.test",
  supabaseSecretKey: "secret",
  accessIssuer: "https://team.test",
  accessAudience: "aud",
  ownerEmail: "owner@test.example",
};
const NOW = "2012-10-09T12:00:00Z";
const TODAY = "2012-10-09";
const ID = "7b0f3f5e-0f0e-4d1c-9b57-0d5d0c6f3a11";

const signer = await generateKeyPair("RS256");
const stranger = await generateKeyPair("RS256");
const JWKS = {
  keys: [{ ...(await exportJWK(signer.publicKey)), kid: "k", alg: "RS256" }],
};

const token = (
  claims: JWTPayload = {},
  { key = signer.privateKey, expires = "2012-10-09T13:00:00Z" } = {},
) =>
  new SignJWT({ email: CONFIG.ownerEmail, ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k" })
    .setIssuer(claims.iss ?? CONFIG.accessIssuer)
    .setAudience((claims.aud as string) ?? CONFIG.accessAudience)
    .setExpirationTime(new Date(expires))
    .sign(key);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("who may open the reviews", () => {
  const allowed = (t?: string) =>
    isOwnerToken(t, CONFIG, createLocalJWKSet(JWKS as any));

  it("lets the owner in, whatever the case of the email", async () => {
    expect(await allowed(await token())).toBe(true);
    expect(await allowed(await token({ email: "Owner@Test.example" }))).toBe(
      true,
    );
  });

  it("refuses everyone else", async () => {
    const refused = {
      none: undefined,
      garbage: "a.b.c",
      "another person": await token({ email: "other@test.example" }),
      "no email (a service token)": await token({ email: undefined }),
      "another app": await token({ aud: "other" }),
      "another team": await token({ iss: "https://evil.test" }),
      "another key": await token({}, { key: stranger.privateKey }),
      expired: await token({}, { expires: "2012-10-09T11:00:00Z" }),
    };
    for (const [why, t] of Object.entries(refused))
      expect(await allowed(t), why).toBe(false);
  });

  it("does not turn the owner away when the keys cannot be fetched", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const t = await token();
    const keys = () =>
      createRemoteJWKSet(new URL("https://team.test/cdn-cgi/access/certs"));
    for (const answer of [
      async () => new Response("down", { status: 503 }),
      async () => new Response("<html>", { status: 200 }),
      async () => new Response("{}", { status: 200 }),
      async () => {
        throw new TypeError("fetch failed");
      },
    ]) {
      vi.stubGlobal("fetch", answer);
      await expect(isOwnerToken(t, CONFIG, keys())).rejects.toMatchObject({
        statusCode: 502,
      });
    }
    log.mockRestore();
  });

  it("is off when any setting is missing", () => {
    expect(reviewConfigOf(CONFIG)).toEqual(CONFIG);
    expect(reviewConfigOf(undefined)).toBeUndefined();
    for (const key of Object.keys(CONFIG))
      expect(reviewConfigOf({ ...CONFIG, [key]: " " }), key).toBeUndefined();
  });
});

describe("/api/review", () => {
  /** Every request to the database, and what it answers by path. */
  let calls: { url: string; body?: any; headers: any }[];
  let answers: Record<string, unknown>;
  let headers: Record<string, string | undefined>;
  let review: unknown;

  beforeEach(async () => {
    calls = [];
    answers = {
      review_cards: [],
      deck_cards: [],
      review_log: [],
      deck_log: [],
      "rpc/practice_progress": { days: [], cards: [] },
      "rpc/review_progress": noReviews,
      "rpc/deck_review_state": state(),
      "rpc/deck_review_progress": noReviews,
    };
    review = CONFIG;
    headers = {
      "cf-access-jwt-assertion": await token(),
      "content-type": "application/json",
    };
    vi.stubGlobal("setResponseHeader", vi.fn());
    vi.stubGlobal("useRuntimeConfig", () => ({ public: {}, review }));
    vi.stubGlobal("getRequestHeader", (_: unknown, k: string) => headers[k]);
    vi.stubGlobal(
      "getQuery",
      vi.fn(() => ({})),
    );
    vi.stubGlobal("fetch", async (input: any, init: any = {}) => {
      const url = String(input);
      if (url.endsWith("/cdn-cgi/access/certs")) return Response.json(JWKS);
      const path = url.replace(`${CONFIG.supabaseUrl}/rest/v1/`, "");
      const name = path.split("?")[0]!;
      calls.push({
        url: path,
        body: init.body && JSON.parse(init.body),
        headers: init.headers,
      });
      const answer = answers[name];
      return answer instanceof Response ? answer : Response.json(answer);
    });
  });

  const failure = (p: Promise<unknown>): Promise<any> =>
    p.then(
      () => undefined,
      (e) => e,
    );
  const get = async (query = {}) => {
    (globalThis as any).getQuery.mockReturnValue(query);
    return (await import("~/server/api/review.get")).default({} as any);
  };
  const progress = async () =>
    (await import("~/server/api/review/progress.get")).default({} as any);
  const post = async (body: unknown) => {
    vi.stubGlobal("readBody", async () => body);
    return (await import("~/server/api/review.post")).default({} as any);
  };
  const practice = async () =>
    (await import("~/server/api/review/practice.get")).default({} as any);
  const practise = async (body: unknown) => {
    vi.stubGlobal("readBody", async () => body);
    return (await import("~/server/api/review/practice.post")).default(
      {} as any,
    );
  };
  const noReviews = {
    words: [],
    answers: 0,
    studiedDays: 0,
    days: [],
    due: [],
    hard: [],
  };
  const state = (over = {}) => ({
    due: [],
    dueCount: 0,
    seen: [],
    introducedToday: 0,
    nextDue: null,
    ...over,
  });

  it("sends other open words for the wrong choices, never one that is asked", async () => {
    answers["rpc/review_state"] = state();
    const { data } = await get({ level: "N5" });
    const asked = data.fresh.map((w: any) => w.date);
    // A pool of the level, and the words written like those asked, of any.
    expect(data.others.length).toBeGreaterThanOrEqual(REVIEW_CHOICE_POOL);
    const alike = new Set(
      asked.flatMap((date: string) =>
        lookAlikes(
          reviewWordOf(openWords(TODAY).find((w) => w.date === date)!),
          openWords(TODAY).filter((w) => !asked.includes(w.date)),
        ).map((w) => w.date),
      ),
    );
    for (const w of data.others) {
      if (!alike.has(w.date)) expect(w.level).toBe("N5");
      expect(w.date <= TODAY).toBe(true);
      expect(asked).not.toContain(w.date);
    }
  });

  it("adds up the saved answers, with every day and level in its place", async () => {
    const [first, second] = openWords(TODAY);
    answers["rpc/review_state"] = state({
      introducedToday: 3,
      nextDue: "2012-10-10",
    });
    answers["rpc/review_progress"] = {
      words: [
        [first!.date, REVIEW_KNOWN_DAYS],
        [second!.date, 0],
        ["1999-01-01", 5],
      ],
      answers: 7,
      studiedDays: 2,
      days: [{ date: TODAY, answers: 4, knew: 3 }],
      due: [{ date: "2012-10-10", count: 1 }],
      hard: [
        { date: second!.date, times: 2 },
        { date: "1999-01-01", times: 2 },
      ],
    };
    const { data } = await progress();
    expect(data.words).toEqual({ begun: 2, learning: 1, growing: 0, known: 1 });
    const sum = (key: "begun" | "known" | "open") =>
      data.levels.reduce((n: number, l: any) => n + l[key], 0);
    expect(sum("begun")).toBe(2);
    expect(sum("known")).toBe(1);
    expect(sum("open")).toBe(openWords(TODAY).length);
    expect(data.days).toHaveLength(PROGRESS_DAYS);
    expect(data.days.at(-1)).toEqual({ date: TODAY, answers: 4, knew: 3 });
    expect(data.days[0]).toMatchObject({ date: "2012-09-10", answers: 0 });
    expect(data.due).toHaveLength(PROGRESS_AHEAD_DAYS);
    expect(data.due[1]).toEqual({ date: "2012-10-10", count: 1 });
    expect(data.hard).toHaveLength(1);
    expect(data.hard[0]).toMatchObject({ times: 2, days: 0 });
    expect(data.hard[0].word.term).toBe(second!.term);
    expect(data.newLeft).toBe(REVIEW_NEW_PER_DAY.word - 3);
    expect(data.nextDue).toBe("2012-10-10");
    // The school grades share out every kanji once.
    for (const key of ["begun", "known", "open"] as const)
      expect(
        data.kanji.grades.reduce((n: number, g: any) => n + g[key], 0),
      ).toBe(data.kanji[key]);
    for (const kana of [data.kana.hiragana, data.kana.katakana])
      expect(kana.unseen).toHaveLength(kana.open - kana.begun);
    expect(data.kanji.open).toBeGreaterThanOrEqual(data.kanji.begun);
    expect(data.kanji.begun).toBeGreaterThanOrEqual(data.kanji.known);
    expect(data.kana.hiragana.open).toBeGreaterThanOrEqual(
      data.kana.hiragana.begun,
    );
    expect(data.kana.katakana.open).toBeGreaterThanOrEqual(
      data.kana.katakana.begun,
    );
  });

  it("ignores future word dates beyond today in progress", async () => {
    const [first] = openWords(TODAY);
    const future = openWords("2012-10-10").find((w) => w.date > TODAY)!;
    expect(future).toBeDefined();
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = {
      words: [
        [first!.date, REVIEW_KNOWN_DAYS],
        [future.date, REVIEW_KNOWN_DAYS],
      ],
      answers: 2,
      studiedDays: 1,
      days: [{ date: TODAY, answers: 2, knew: 2 }],
      due: [],
      hard: [{ date: future.date, times: 2 }],
    };
    const { data } = await progress();
    expect(data.words).toEqual({ begun: 1, learning: 0, growing: 0, known: 1 });
    expect(data.hard).toEqual([]);
  });

  it("adds up each free deck's answers, leaving out a card that is not open", async () => {
    const [first, second] = openWords(TODAY);
    const kanji = kanjiIndex(TODAY)[0]!.char;
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = noReviews;
    answers["rpc/practice_progress"] = {
      days: [{ date: TODAY, answers: 9, knew: 5 }],
      cards: [
        ["word", second!.date, 2, 0, false],
        ["kana", "ア", 1, 1, true],
        ["word", first!.date, 3, 2, true],
        ["word", "2999-01-01", 1, 0, false],
        ["kanji", kanji, 2, 1, false],
      ],
    };
    const { data } = await progress();
    expect(data.practice.word).toEqual({
      cards: 2,
      knewLast: 1,
      answers: 5,
      knew: 2,
      missed: [{ text: second!.term, date: second!.date }],
    });
    expect(data.practice.kanji.missed).toEqual([{ text: kanji }]);
    expect(data.practice.kana).toMatchObject({ cards: 1, missed: [] });
    expect(data.practice.days).toHaveLength(PROGRESS_DAYS);
    expect(data.practice.days.at(-1).answers).toBe(9);
    // The reviews' own numbers are not touched by it.
    expect(data.answers).toBe(0);
    expect(data.words.begun).toBe(0);
  });

  it("deals a deck of kanji: due first, then new ones, most used first", async () => {
    const index = kanjiIndex(TODAY);
    const [first, second] = index.map((k) => k.char);
    answers["rpc/review_state"] = state({
      due: openWords(TODAY)
        .slice(0, 4)
        .map((w) => w.date),
      introducedToday: 9,
    });
    answers["rpc/deck_review_state"] = state({
      due: [second],
      dueCount: 1,
      seen: [second],
      introducedToday: 1,
    });
    const { data } = await get({ deck: "kanji" });
    expect(data.due.map((k: any) => k.char)).toEqual([second]);
    expect(data.due[0].meanings.length).toBeGreaterThan(0);
    expect(data.fresh).toHaveLength(REVIEW_NEW_PER_DAY.kanji - 1);
    expect(data.fresh[0].char).toBe(first);
    for (const k of [...data.due, ...data.fresh]) {
      expect(k.lookAlikes.length, k.char).toBeGreaterThan(0);
      if (k.gap) expect(k.gap.word.term.split(k.char)).toHaveLength(2);
    }
    const asked = [...data.due, ...data.fresh].map((k: any) => k.char);
    expect(data.others).toHaveLength(REVIEW_CHOICE_POOL);
    for (const k of data.others) expect(asked).not.toContain(k.char);
    // What the other decks hold: due, and the new ones the day still allows.
    expect(data.elsewhere.word).toBe(4 + REVIEW_NEW_PER_DAY.word - 9);
    const states = calls.filter((c) => c.url.endsWith("review_state"));
    expect(states.map((c) => c.body.p_deck).sort()).toEqual([
      "kana",
      "kanji",
      undefined,
    ]);

    const graded = await get({ deck: "kanji", grade: "1" });
    for (const k of graded.data.fresh) expect(k.grade).toBe(1);
    expect(graded.data.due).toHaveLength(1);
  });

  it("begins the kanji of the words already begun first, and shows those words", async () => {
    const rare = kanjiIndex(TODAY).at(-1)!.char;
    const own = openWords(TODAY).find((w) => w.term.includes(rare))!;
    answers["rpc/review_state"] = state({ seen: [own.date] });
    const { data } = await get({ deck: "kanji" });
    const first = data.fresh.map((k: any) => k.char);
    expect(own.term).toContain(first[0]);
    const card = data.fresh.find((k: any) => own.term.includes(k.char));
    expect(card.words[0].date).toBe(own.date);
    for (const k of data.fresh) {
      expect(k.words.length).toBeLessThanOrEqual(REVIEW_KANJI_WORDS);
      for (const w of k.words) {
        expect(w.term).toContain(k.char);
        expect(w.date <= TODAY).toBe(true);
      }
    }
    // A database without the words' reviews begun still deals by use.
    answers["rpc/review_state"] = state();
    expect((await get({ deck: "kanji" })).data.fresh[0].char).toBe(
      kanjiIndex(TODAY)[0]!.char,
    );
  });

  it("puts a new card known before it was shown off for longer", async () => {
    answers["deck_cards"] = [];
    answers["rpc/record_deck_review"] = true;
    const answer = { id: ID, deck: "kana", card: "あ", grade: "good" };
    const days = async (body: object) => {
      await post(body);
      return calls.at(-1)!.body.p_interval_days;
    };
    expect(await days(answer)).toBe(1);
    expect(await days({ ...answer, known: true })).toBe(6);
    expect((await failure(post({ ...answer, known: "yes" })))?.statusCode).toBe(
      400,
    );
  });

  it("deals the kana in chart order, of the script when one is picked", async () => {
    answers["rpc/review_state"] = state();
    const { data } = await get({ deck: "kana" });
    expect(data.fresh).toHaveLength(REVIEW_NEW_PER_DAY.kana);
    expect(data.fresh[0]).toEqual({ kana: "あ" });
    const katakana = await get({ deck: "kana", script: "katakana" });
    expect(katakana.data.fresh[0]).toEqual({ kana: "ア" });
    expect((await failure(get({ deck: "grammar" })))?.statusCode).toBe(400);
  });

  it("saves a kanji's and a kana's answer in their own schedule", async () => {
    answers["rpc/record_deck_review"] = true;
    answers.deck_cards = [
      { due_on: TODAY, interval_days: 6, ease: "2.50", reps: 2, lapses: 0 },
    ];
    for (const [deck, card] of [
      ["kanji", kanjiIndex(TODAY)[0]!.char],
      ["kana", "ア"],
    ] as const) {
      const { data } = await post({ id: ID, deck, card, grade: "good" });
      expect(data).toEqual({ card, again: false });
      expect(calls.map((c) => c.url).join()).toContain(
        `deck_cards?deck=eq.${deck}&card=eq.${encodeURIComponent(card)}&`,
      );
      expect(calls.at(-1)).toMatchObject({
        url: "rpc/record_deck_review",
        body: { p_deck: deck, p_card: card, p_interval_days: 15 },
      });
    }
  });

  it("adds up the kanji's and the kana's own reviews", async () => {
    const kanji = kanjiIndex(TODAY)[0]!.char;
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = noReviews;
    answers["rpc/deck_review_state"] = state({ introducedToday: 1 });
    answers["rpc/deck_review_progress"] = {
      words: [
        [kanji, REVIEW_KNOWN_DAYS],
        ["あ", 0],
      ],
      answers: 5,
      studiedDays: 1,
      days: [{ date: TODAY, answers: 5, knew: 3 }],
      due: [{ date: TODAY, count: 1 }],
      hard: [
        { date: "あ", times: 2 },
        { date: kanji, times: 3 },
      ],
    };
    const { decks, words } = (await progress()).data;
    // A card that is not of the deck is left out of it.
    expect(decks.kanji).toMatchObject({
      begun: 1,
      known: 1,
      open: kanjiIndex(TODAY).length,
      newLeft: REVIEW_NEW_PER_DAY.kanji - 1,
      hard: [{ text: kanji, times: 3, days: REVIEW_KNOWN_DAYS }],
    });
    expect(decks.kana).toMatchObject({
      begun: 1,
      known: 0,
      hard: [{ text: "あ", times: 2, days: 0 }],
    });
    expect(decks.kana.days).toHaveLength(PROGRESS_DAYS);
    expect(words.begun).toBe(0);
  });

  it("keeps the words' reviews before the other decks' migration has run", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const missing = () => new Response("{}", { status: 404 });
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = noReviews;
    // Each request needs a body of its own to read.
    vi.stubGlobal("fetch", async (input: any) => {
      const url = String(input);
      if (url.endsWith("/cdn-cgi/access/certs")) return Response.json(JWKS);
      const name = url.split("/rest/v1/")[1]!.split("?")[0]!;
      return name.startsWith("rpc/deck_")
        ? missing()
        : Response.json(answers[name]);
    });
    const { data } = await get();
    expect(data.fresh).toHaveLength(REVIEW_NEW_PER_DAY.word);
    expect(JSON.parse(JSON.stringify(data.elsewhere))).toEqual({});
    expect((await progress()).data.decks).toBeNull();
    expect((await failure(get({ deck: "kana" }))).data.reason).toBe(
      REVIEW_DB_BEHIND,
    );
    log.mockRestore();
  });

  it("still counts the reviews before the practice migration has run", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = noReviews;
    const missing = () => new Response("{}", { status: 404 });
    answers["rpc/practice_progress"] = missing();
    expect((await progress()).data.practice).toBeNull();
    answers["rpc/practice_progress"] = missing();
    expect((await failure(practice())).data.reason).toBe(REVIEW_DB_BEHIND);
    // Any other failure is not taken for that.
    answers["rpc/practice_progress"] = new Response("{}", { status: 500 });
    expect((await failure(progress()))?.statusCode).toBe(502);
    log.mockRestore();
  });

  it("saves an answer on a free card, and never its schedule", async () => {
    answers["rpc/record_practice"] = true;
    const kanji = kanjiIndex(TODAY)[0]!.char;
    for (const [deck, card] of [
      ["word", openWords(TODAY)[0]!.date],
      ["kanji", kanji],
      ["kana", "あ"],
      ["kana", "ア"],
    ]) {
      const { data } = await practise({ id: ID, deck, card, knew: false });
      expect(data).toEqual({ saved: true, date: TODAY });
      expect(calls.at(-1)).toMatchObject({
        url: "rpc/record_practice",
        body: { p_id: ID, p_deck: deck, p_card: card, p_knew: false },
      });
    }
    expect(calls).toHaveLength(4);
  });

  it("saves an answer that waited past midnight for the day it was given", async () => {
    answers["rpc/record_practice"] = true;
    const answer = { id: ID, deck: "kana", card: "あ", knew: true };
    const hours = (n: number) => n * 60 * 60 * 1000;
    // It is nine in the evening in Japan.
    const { data } = await practise({ ...answer, waited: hours(22) });
    expect(data.date).toBe("2012-10-08");
    expect(calls.at(-1)!.body.p_answered_at).toBe("2012-10-08T14:00:00.000Z");
    // The same day's needs no time, which an older database would not take.
    expect((await practise({ ...answer, waited: hours(20) })).data.date).toBe(
      TODAY,
    );
    expect(calls.at(-1)!.body).not.toHaveProperty("p_answered_at");
    for (const waited of [-1, 0.5, "1", 1e300])
      expect((await failure(practise({ ...answer, waited })))?.statusCode).toBe(
        400,
      );
  });

  it("takes an answer back by its id, for the owner alone", async () => {
    const undo = async (body: unknown) => {
      vi.stubGlobal("readBody", async () => body);
      return (await import("~/server/api/review/undo.post")).default({} as any);
    };
    for (const undone of [true, false]) {
      answers["rpc/undo_review"] = undone;
      expect((await undo({ id: ID })).data).toEqual({ undone });
      expect(calls.at(-1)).toMatchObject({
        url: "rpc/undo_review",
        body: { p_id: ID },
      });
    }
    expect((await failure(undo({ id: "x" })))?.statusCode).toBe(400);
    headers["cf-access-jwt-assertion"] = undefined;
    expect((await failure(undo({ id: ID })))?.statusCode).toBe(403);
    expect(calls).toHaveLength(2);
  });

  it("dates the count of the free cards' answers", async () => {
    answers["rpc/practice_progress"] = {
      days: [{ date: TODAY, answers: 3, knew: 1 }],
      cards: [],
    };
    expect((await practice()).data).toEqual({ date: TODAY, answers: 3 });
  });

  it("refuses an answer to a card no deck holds", async () => {
    const good = { id: ID, deck: "kana", card: "あ", knew: true };
    for (const body of [
      undefined,
      { ...good, id: "1" },
      { ...good, deck: "grammar" },
      { ...good, knew: "yes" },
      { ...good, card: "a" },
      { ...good, card: "" },
      { ...good, card: "水" },
      { ...good, deck: "kanji" },
      { ...good, deck: "word", card: "2012-10-10" },
    ])
      expect((await failure(practise(body)))?.statusCode).toBe(400);
    headers["content-type"] = "text/plain";
    expect((await failure(practise(good)))?.statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  it("asks the database nothing for a stranger, or when it is not set up", async () => {
    const body = { id: ID, deck: "word", card: TODAY, grade: "good" };
    const free = { id: ID, deck: "kana", card: "あ", knew: true };
    headers["cf-access-jwt-assertion"] = undefined;
    expect((await failure(get()))?.statusCode).toBe(403);
    expect((await failure(progress()))?.statusCode).toBe(403);
    expect((await failure(post(body)))?.statusCode).toBe(403);
    expect((await failure(practice()))?.statusCode).toBe(403);
    expect((await failure(practise(free)))?.statusCode).toBe(403);
    review = { ...CONFIG, supabaseSecretKey: "" };
    expect((await failure(get()))?.statusCode).toBe(404);
    expect((await failure(progress()))?.statusCode).toBe(404);
    expect((await failure(post(body)))?.statusCode).toBe(404);
    expect((await failure(practice()))?.statusCode).toBe(404);
    expect((await failure(practise(free)))?.statusCode).toBe(404);
    expect(calls).toEqual([]);
  });

  it("deals the due words, then the day's new ones of the level", async () => {
    const [first, second] = openWords(TODAY);
    answers["rpc/review_state"] = state({
      due: [second!.date],
      dueCount: 1,
      seen: [first!.date, second!.date],
      introducedToday: 3,
      nextDue: "2012-10-12",
    });
    const { data } = await get({ level: "N5" });

    expect(data.due.map((w: any) => w.term)).toEqual([second!.term]);
    expect(data.fresh).toHaveLength(REVIEW_NEW_PER_DAY.word - 3);
    for (const w of data.fresh) {
      expect(w.level).toBe("N5");
      expect(w.date <= TODAY).toBe(true);
      expect([first!.date, second!.date]).not.toContain(w.date);
    }
    expect(data.nextInDays).toBe(3);
    expect(calls[0]!.headers.apikey).toBe(CONFIG.supabaseSecretKey);
    expect(calls[0]!.body.p_today).toBe(TODAY);
  });

  it("counts no saved card that its deck no longer holds", async () => {
    const held = openWords(TODAY).map((w) => w.date);
    const due = ["1999-01-01", ...held.slice(0, REVIEW_SESSION_LIMIT + 5)];
    answers["rpc/review_state"] = state({ due, dueCount: due.length });
    answers["rpc/review_progress"] = {
      ...noReviews,
      due: [{ date: TODAY, count: due.length }],
    };
    const { data } = await get();
    expect(data.due).toHaveLength(REVIEW_SESSION_LIMIT);
    expect(data.dueCount).toBe(REVIEW_SESSION_LIMIT + 5);
    // The new words wait for the set that ends the due ones.
    expect(data.fresh).toEqual([]);
    expect(data.heldNew).toBe(REVIEW_NEW_PER_DAY.word);
    expect((await get({ deck: "kana" })).data.elsewhere.word).toBe(
      REVIEW_SESSION_LIMIT + 5 + REVIEW_NEW_PER_DAY.word,
    );
    expect((await progress()).data.due[0].count).toBe(REVIEW_SESSION_LIMIT + 5);
  });

  it.each([
    ["word", "1999-01-01", "review_cards", "rpc/review"],
    ["kanji", "〇", "deck_cards", "rpc/deck_review"],
  ])(
    "lets a %s its deck no longer holds count for nothing",
    async (deck, gone, table, rpc) => {
      answers["rpc/review_state"] = state();
      answers[`${rpc}_state`] = state({
        seen: [gone],
        introducedToday: 1,
        nextDue: "2012-10-10",
      });
      answers[`${rpc}_progress`] = {
        ...noReviews,
        words: [[gone, 1]],
        due: [
          { date: "2012-10-10", count: 1 },
          { date: "2012-10-12", count: 2 },
        ],
      };
      const real = globalThis.fetch;
      vi.stubGlobal("fetch", async (input: any, init: any) => {
        const answer = await real(input, init);
        const { pathname, searchParams } = new URL(String(input));
        if (!pathname.endsWith(`/${table}`)) return answer;
        const card = searchParams.get(deck === "word" ? "word_date" : "card");
        return Response.json(
          card === `in.(${gone})`
            ? [{ due_on: "2012-10-10", introduced_on: TODAY }]
            : card === `not.in.(${gone})` &&
                searchParams.get("due_on") === `gt.${TODAY}`
              ? [{ due_on: "2012-10-12" }]
              : [],
        );
      });
      const { data } = await get({ deck });
      expect(data.nextInDays).toBe(3);
      expect(data.fresh).toHaveLength(
        REVIEW_NEW_PER_DAY[deck as "word" | "kanji"],
      );
      const all = (await progress()).data;
      const sums = deck === "word" ? all : all.decks.kanji;
      expect(sums.nextDue).toBe("2012-10-12");
      expect(sums.due.slice(0, 4).map((d: any) => d.count)).toEqual([
        0, 0, 0, 2,
      ]);
    },
  );

  it("brings in the easiest level first, the words used most within it", async () => {
    answers["rpc/review_state"] = state();
    const easiest = openWords(TODAY)
      .filter((w) => w.level === "N5")
      .sort(byFrequency);
    const { data } = await get();
    expect(data.fresh.map((w: any) => w.date)).toEqual(
      easiest.slice(0, REVIEW_NEW_PER_DAY.word).map((w) => w.date),
    );
  });

  it("brings in fewer new words after a week of misses, on both pages alike", async () => {
    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = {
      ...noReviews,
      days: [{ date: "2012-10-08", answers: 40, knew: 20 }],
    };
    const { data } = await get();
    expect(data.newPerDay).toBeLessThan(REVIEW_NEW_PER_DAY.word);
    expect(data.fresh).toHaveLength(data.newPerDay);
    expect((await progress()).data.newLeft).toBe(data.newPerDay);
    expect((await get({ deck: "kana" })).data.elsewhere.word).toBe(
      data.newPerDay,
    );
  });

  it("deals a few due cards and no new one for a quick review", async () => {
    const due = openWords(TODAY)
      .slice(0, REVIEW_QUICK_LIMIT + 2)
      .map((w) => w.date);
    answers["rpc/review_state"] = state({ due, dueCount: due.length });
    const { data } = await get({ quick: "1" });
    expect(data.due).toHaveLength(REVIEW_QUICK_LIMIT);
    expect(data.dueCount).toBe(due.length);
    expect(data.fresh).toEqual([]);
    expect(data.heldNew).toBe(REVIEW_NEW_PER_DAY.word);
    answers["rpc/review_state"] = state({ due: due.slice(0, 1), dueCount: 1 });
    const few = (await get({ quick: "1" })).data;
    expect(few.due).toHaveLength(1);
    expect(few.fresh).toEqual([]);
    expect(few.heldNew).toBe(REVIEW_NEW_PER_DAY.word);
    expect((await failure(get({ quick: "yes" })))?.statusCode).toBe(400);
  });

  it("revises the weakest words: begun, not due, not well known", async () => {
    const [due, known, easy, missed, forgotten] = openWords(TODAY).map(
      (w) => w.date,
    ) as [string, string, string, string, string];
    answers["rpc/review_state"] = state({
      due: [due],
      dueCount: 1,
      seen: [due, known, easy, missed, forgotten],
    });
    answers["rpc/review_progress"] = {
      ...noReviews,
      words: [
        [due, 0],
        [known, REVIEW_KNOWN_DAYS],
        [easy, 3],
        [missed, 6],
        [forgotten, 15],
        ["1999-01-01", 1],
      ],
      hard: [{ date: forgotten, times: 4 }],
    };
    answers["rpc/practice_progress"] = {
      days: [],
      cards: [["word", missed, 2, 1, false]],
    };
    const { data } = await get({ revise: "1" });
    expect(data.due.map((w: any) => w.date)).toEqual([forgotten, missed, easy]);
    expect(data.fresh).toEqual([]);
    expect(data.dueCount).toBe(3);
    // What the day itself has left is told beside it.
    expect(data.elsewhere.word).toBe(1 + REVIEW_NEW_PER_DAY.word);
    expect((await get()).data.weak).toBe(3);
    expect((await failure(get({ revise: "yes" })))?.statusCode).toBe(400);
  });

  it("ranks a revision by every missed word, and the progress page shows the top ones", async () => {
    const dates = openWords(TODAY).map((w) => w.date);
    const settled = dates.slice(0, PROGRESS_HARD_WORDS);
    const [missed, never] = dates.slice(PROGRESS_HARD_WORDS) as [
      string,
      string,
    ];
    answers["rpc/review_state"] = state({ seen: [...settled, missed, never] });
    const hard = [
      ...settled.map((date) => ({ date, times: 9 })),
      { date: missed, times: 8 },
    ];
    // As the database does, it lists no more than it was asked for.
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: any, init: any = {}) => {
      if (String(input).endsWith("rpc/review_progress"))
        answers["rpc/review_progress"] = {
          ...noReviews,
          words: [
            ...settled.map((date) => [date, REVIEW_KNOWN_DAYS]),
            [missed, 6],
            [never, 1],
          ],
          hard: hard.slice(0, JSON.parse(init.body).p_hard),
        };
      return real(input, init);
    });
    const { data } = await get({ revise: "1" });
    expect(data.due.map((w: any) => w.date)).toEqual([missed, never]);
    expect((await progress()).data.hard).toHaveLength(PROGRESS_HARD_WORDS);
  });

  it("counts the streak over every deck and the free cards, on both pages alike", async () => {
    answers["rpc/review_state"] = state();
    const day = (date: string) => ({ date, answers: 2, knew: 1 });
    answers["rpc/review_progress"] = {
      ...noReviews,
      days: [day("2012-10-07")],
    };
    answers["rpc/practice_progress"] = { days: [day("2012-10-08")], cards: [] };
    answers["rpc/deck_review_progress"] = { ...noReviews, days: [day(TODAY)] };
    const { streak } = (await get()).data;
    // The kanji and the kana both answer with today.
    expect(streak).toMatchObject({ days: 3, today: { answers: 4, knew: 2 } });
    expect((await progress()).data.streak).toEqual(streak);
  });

  it("brings in no new word once the day's are begun", async () => {
    answers["rpc/review_state"] = state({
      introducedToday: REVIEW_NEW_PER_DAY.word + 1,
    });
    expect((await get()).data.fresh).toEqual([]);
  });

  it("saves an answer with the schedule it leads to", async () => {
    const date = openWords(TODAY)[0]!.date;
    answers.review_cards = [
      { due_on: TODAY, interval_days: 6, ease: "2.50", reps: 2, lapses: 0 },
    ];
    answers["rpc/record_review"] = true;
    const { data } = await post({
      id: ID,
      deck: "word",
      card: date,
      grade: "good",
    });

    expect(data).toEqual({ card: date, again: false });
    expect(calls.at(-1)!.body).toMatchObject({
      p_id: ID,
      p_word_date: date,
      p_grade: "good",
      p_due_on: "2012-10-24",
      p_interval_days: 15,
      p_reps: 3,
    });
  });

  const MIX_UP = { side: "term", right: "water", wrong: "fire", of: "火" };
  const miss = (over = {}) => ({
    id: ID,
    deck: "word",
    card: openWords(TODAY)[0]!.date,
    grade: "again",
    mixUp: MIX_UP,
    ...over,
  });

  it("saves what a wrong answer was mixed up with, and never needs it", async () => {
    answers["rpc/record_review"] = true;
    await post(miss());
    expect(calls.at(-1)!.body).toMatchObject({
      p_grade: "again",
      p_mix_up: MIX_UP,
    });
    const without = [
      miss({ grade: "good" }),
      miss({ mixUp: undefined }),
      miss({ mixUp: { ...MIX_UP, wrong: 1 } }),
      miss({ mixUp: { ...MIX_UP, wrong: "x".repeat(MAX_CHOICE_LENGTH + 1) } }),
    ];
    for (const body of without) {
      await post(body);
      expect(calls.at(-1)!.body).not.toHaveProperty("p_mix_up");
    }
  });

  it("saves a miss without its mix-up before that migration has run", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    Object.defineProperty(answers, "rpc/record_review", {
      get: () =>
        "p_mix_up" in calls.at(-1)!.body
          ? new Response("{}", { status: 404 })
          : true,
    });
    expect((await post(miss())).data.again).toBe(true);
    const sent = calls.filter((c) => c.url === "rpc/record_review");
    expect(sent.map((c) => "p_mix_up" in c.body)).toEqual([true, false]);
    log.mockRestore();
  });

  it("deals the last mix-ups of the due cards not well known, or none", async () => {
    const [a, b] = openWords(TODAY).map((e) => e.date) as [string, string];
    answers["rpc/review_state"] = state({
      due: [a, b],
      dueCount: 2,
      seen: [a, b],
    });
    answers["rpc/review_progress"] = {
      ...noReviews,
      words: [
        [a, 0],
        [b, REVIEW_KNOWN_DAYS],
      ],
    };
    answers.review_log = [
      { card: a, mix_up: MIX_UP },
      { card: a, mix_up: { ...MIX_UP, wrong: "older" } },
      { card: a, mix_up: { ...MIX_UP, side: "kana" } },
    ];
    expect((await get()).data.mixUps).toEqual({
      [a]: [MIX_UP, { ...MIX_UP, side: "kana" }],
    });
    const asked = calls.find((c) => c.url.startsWith("review_log?"))!.url;
    expect(asked).toContain(a);
    expect(asked).not.toContain(b);

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers.review_log = new Response("{}", { status: 400 });
    const { data } = await get();
    expect(data.mixUps).toEqual({});
    expect(data.due).toHaveLength(2);
    log.mockRestore();
  });

  it("fits the days away to how the last answers went", async () => {
    const date = openWords(TODAY)[0]!.date;
    answers.review_cards = [
      { due_on: TODAY, interval_days: 6, ease: "2.50", reps: 2, lapses: 0 },
    ];
    answers["rpc/record_review"] = true;
    const last = (grade: string) =>
      Array.from({ length: 60 }, () => ({
        grade,
        // Still the day before in UTC.
        reviewed_at: "2012-10-08T16:00:00+00:00",
        due_on: TODAY,
        interval_days: 6,
      }));
    const days = async () => {
      await post({ id: ID, deck: "word", card: date, grade: "good" });
      return calls.at(-1)!.body.p_interval_days;
    };
    answers.review_log = last("again");
    expect(await days()).toBeLessThan(15);
    answers.review_log = last("good");
    expect(await days()).toBeGreaterThan(15);
    answers["rpc/review_state"] = state();
    expect((await progress()).data.recall).toEqual({ answers: 60, knew: 60 });
  });

  it("saves an answer even when the last ones cannot be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers.review_cards = [
      { due_on: TODAY, interval_days: 6, ease: "2.50", reps: 2, lapses: 0 },
    ];
    answers["rpc/record_review"] = true;
    answers.review_log = new Response("{}", { status: 400 });
    const card = openWords(TODAY)[0]!.date;
    await post({ id: ID, deck: "word", card, grade: "good" });
    expect(calls.at(-1)!.body.p_interval_days).toBe(15);
    log.mockRestore();
  });

  it("deals what would fade most first when more is due than a set holds", async () => {
    const due = openWords(TODAY)
      .slice(0, REVIEW_SESSION_LIMIT + 2)
      .map((w) => w.date);
    const [settled] = due;
    const young = due.at(-1)!;
    answers["rpc/review_state"] = state({ due, dueCount: due.length });
    answers.review_cards = [
      { card: settled, due_on: "2012-10-01", interval_days: 90 },
      { card: young, due_on: "2012-10-08", interval_days: 1 },
      { card: "1999-01-01", due_on: "2012-10-08", interval_days: 1 },
    ];
    const dates = (await get()).data.due.map((w: any) => w.date);
    expect(dates).toHaveLength(REVIEW_SESSION_LIMIT);
    expect(dates.slice(0, 2)).toEqual([young, settled]);
    // Without an answer the longest due stay first.
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers.review_cards = new Response("{}", { status: 500 });
    expect((await get()).data.due[0].date).toBe(settled);
    log.mockRestore();
  });

  it("sends the words written like one it asks for its choices", async () => {
    const words = openWords(TODAY);
    const grown = words.find(
      (w) => lookAlikes(reviewWordOf(w), words).length === 3,
    )!;
    answers["rpc/review_state"] = state({ due: [grown.date], dueCount: 1 });
    const others = async (days: number) => {
      answers["rpc/review_progress"] = {
        ...noReviews,
        words: [[grown.date, days]],
      };
      return (await get()).data.others.map((w: any) => w.date);
    };
    const near = await others(REVIEW_KNOWN_DAYS);
    expect(near.length).toBeGreaterThan(REVIEW_CHOICE_POOL);
    expect(new Set(near).size).toBe(near.length);
    expect(near).not.toContain(grown.date);
    // The reader may ask for look-alikes of a word begun only now.
    expect(await others(1)).toEqual(near);
  });

  it("sends a word's own sentence to leave it out of", async () => {
    const fit = (w: { term: string; examples?: any[] }) =>
      (w.examples ?? []).filter(
        (ex) => ex.form === w.term && ex.ja.split(w.term).length === 2,
      );
    const words = openWords(TODAY);
    const grown = words.find((w) => fit(w).length > 1)!;
    const bare = words.find((w) => !fit(w).length)!;
    const young = words.find((w) => fit(w).length && w !== grown)!;
    const due = [grown, bare, young].map((w) => w.date);
    answers["rpc/review_state"] = state({ due, dueCount: 3 });
    answers["rpc/review_progress"] = {
      ...noReviews,
      words: [
        [grown.date, REVIEW_KNOWN_DAYS],
        [bare.date, REVIEW_KNOWN_DAYS],
        [young.date, 1],
      ],
    };
    const { sentences } = (await get()).data;
    expect(sentences).toHaveProperty(grown.date);
    expect(sentences).toHaveProperty(young.date);
    expect(sentences).not.toHaveProperty(bare.date);
    expect(fit(grown)).toContainEqual(sentences[grown.date]);
    // Tomorrow brings another one.
    vi.setSystemTime(new Date("2012-10-10T12:00:00Z"));
    headers["cf-access-jwt-assertion"] = await token(
      {},
      { expires: "2012-10-10T13:00:00Z" },
    );
    expect((await get()).data.sentences[grown.date].id).not.toBe(
      sentences[grown.date].id,
    );
  });

  it("reports where the first try left the word when an answer is sent twice", async () => {
    const date = openWords(TODAY)[0]!.date;
    answers.review_cards = [
      { due_on: TODAY, interval_days: 0, ease: 2.3, reps: 0, lapses: 0 },
    ];
    answers["rpc/record_review"] = false;
    expect(
      (await post({ id: ID, deck: "word", card: date, grade: "good" })).data
        .again,
    ).toBe(true);
  });

  it("refuses a bad answer before it reaches the database", async () => {
    const good = { id: ID, deck: "word", card: TODAY, grade: "good" };
    for (const body of [
      undefined,
      {},
      { ...good, id: "1" },
      { ...good, grade: "easy" },
      { ...good, card: "2012-10-10" },
      { ...good, deck: "kana" },
      { ...good, deck: "kanji", card: "あ" },
      { ...good, card: `${TODAY}&select=*` },
    ])
      expect((await failure(post(body)))?.statusCode).toBe(400);
    headers["content-type"] = "text/plain";
    expect((await failure(post(good)))?.statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  it("answers a 502 without the database's words when it fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers["rpc/review_state"] = new Response("secret detail", {
      status: 500,
    });
    const error = await failure(get());
    expect(error.statusCode).toBe(502);
    expect(error.data.reason).toBeUndefined();
    expect(JSON.stringify([error, log.mock.calls])).not.toContain("secret");
    log.mockRestore();
  });

  it("answers a 502 when an RPC payload has an unexpected shape", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    answers["rpc/review_state"] = { due: "not-an-array" };
    expect((await failure(get()))?.statusCode).toBe(502);

    answers["rpc/review_state"] = state();
    answers["rpc/review_progress"] = {
      words: [["2012-10-09", "bad-interval"]],
      answers: 1,
      studiedDays: 1,
      days: [],
      due: [],
      hard: [],
    };
    expect((await failure(progress()))?.statusCode).toBe(502);
    log.mockRestore();
  });

  it("says when it was the server's key that was refused", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const status of [401, 403]) {
      answers["rpc/review_state"] = new Response("secret detail", { status });
      const error = await failure(get());
      expect(error.statusCode).toBe(502);
      expect(error.data.reason).toBe(REVIEW_KEY_REFUSED);
      expect(JSON.stringify([error, log.mock.calls])).not.toContain("secret");
    }
    log.mockRestore();
  });
});
