import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose";
import { isOwnerToken, reviewConfigOf } from "~/server/utils/review-access";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  REVIEW_CHOICE_POOL,
  REVIEW_KNOWN_DAYS,
  REVIEW_NEW_PER_DAY,
} from "~~/shared/limits";
import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import { kanjiIndex } from "~~/shared/kanji";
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
    answers = { "rpc/practice_progress": { days: [], cards: [] } };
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
    expect(data.others).toHaveLength(REVIEW_CHOICE_POOL);
    for (const w of data.others) {
      expect(w.level).toBe("N5");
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
    expect(data.newLeft).toBe(REVIEW_NEW_PER_DAY - 3);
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
      expect(data).toEqual({ saved: true });
      expect(calls.at(-1)).toMatchObject({
        url: "rpc/record_practice",
        body: { p_id: ID, p_deck: deck, p_card: card, p_knew: false },
      });
    }
    expect(calls).toHaveLength(4);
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
    const body = { id: ID, date: TODAY, grade: "good" };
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
    expect(data.fresh).toHaveLength(REVIEW_NEW_PER_DAY - 3);
    for (const w of data.fresh) {
      expect(w.level).toBe("N5");
      expect(w.date <= TODAY).toBe(true);
      expect([first!.date, second!.date]).not.toContain(w.date);
    }
    expect(data.nextInDays).toBe(3);
    expect(calls[0]!.headers.apikey).toBe(CONFIG.supabaseSecretKey);
    expect(calls[0]!.body.p_today).toBe(TODAY);
  });

  it("brings in no new word once the day's are begun", async () => {
    answers["rpc/review_state"] = state({
      introducedToday: REVIEW_NEW_PER_DAY + 1,
    });
    expect((await get()).data.fresh).toEqual([]);
  });

  it("saves an answer with the schedule it leads to", async () => {
    const date = openWords(TODAY)[0]!.date;
    answers.review_cards = [
      { due_on: TODAY, interval_days: 6, ease: "2.50", reps: 2, lapses: 0 },
    ];
    answers["rpc/record_review"] = true;
    const { data } = await post({ id: ID, date, grade: "good" });

    expect(data).toEqual({ date, again: false });
    expect(calls.at(-1)!.body).toMatchObject({
      p_id: ID,
      p_word_date: date,
      p_grade: "good",
      p_due_on: "2012-10-24",
      p_interval_days: 15,
      p_reps: 3,
    });
  });

  it("reports where the first try left the word when an answer is sent twice", async () => {
    const date = openWords(TODAY)[0]!.date;
    answers.review_cards = [
      { due_on: TODAY, interval_days: 0, ease: 2.3, reps: 0, lapses: 0 },
    ];
    answers["rpc/record_review"] = false;
    expect((await post({ id: ID, date, grade: "good" })).data.again).toBe(true);
  });

  it("refuses a bad answer before it reaches the database", async () => {
    const good = { id: ID, date: TODAY, grade: "good" };
    for (const body of [
      undefined,
      {},
      { ...good, id: "1" },
      { ...good, grade: "easy" },
      { ...good, date: "2012-10-10" },
      { ...good, date: `${TODAY}&select=*` },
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
