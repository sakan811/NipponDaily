import { describe, it, expect } from "vitest";
import {
  SEASON_IDS,
  SEASONS,
  DEFAULT_SEASON,
  seasonForDate,
  monthsText,
  seasonSpanText,
} from "~~/shared/seasons";

describe("shared/seasons.ts", () => {
  it("describes every implemented preset", () => {
    for (const id of SEASON_IDS) {
      expect(SEASONS[id].id).toBe(id);
      // A preset owns months, a day window, or both.
      expect(
        SEASONS[id].months.length + (SEASONS[id].window ? 1 : 0),
      ).toBeGreaterThan(0);
    }
  });

  it("covers every month exactly once", () => {
    const months = SEASON_IDS.flatMap((id) => [...SEASONS[id].months]);
    expect([...months].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1),
    );
  });

  it("gives Sakura and Christmas day windows inside spring and winter", () => {
    expect([...SEASONS.spring.months]).toEqual([3, 4, 5]);
    expect([...SEASONS.sakura.months]).toEqual([]);
    expect(SEASONS.sakura.window).toEqual({ month: 4, from: 1, to: 15 });
    expect([...SEASONS.christmas.months]).toEqual([]);
    expect(SEASONS.christmas.window).toEqual({ month: 12, from: 15, to: 25 });
    expect([...SEASONS.winter.months]).toEqual([12, 1, 2]);
  });

  it("writes a season's months as a range, or one month alone", () => {
    expect(monthsText([3, 4, 5])).toBe("Mar–May");
    expect(monthsText([1, 2])).toBe("Jan–Feb");
    expect(monthsText([12, 1, 2])).toBe("Dec–Feb");
    expect(monthsText([12])).toBe("Dec");
    expect(seasonSpanText(SEASONS.spring)).toBe("Mar–May");
    expect(seasonSpanText(SEASONS.sakura)).toBe("Apr 1–15");
    expect(seasonSpanText(SEASONS.christmas)).toBe("Dec 15–25");
    expect(seasonSpanText(SEASONS.winter)).toBe("Dec–Feb");
  });

  it.each([
    ["2026-03-15T00:00:00Z", "spring"],
    ["2026-03-31T14:59:59Z", "spring"], // 23:59 on 31 March in Japan
    ["2026-03-31T15:00:00Z", "sakura"], // 00:00 on 1 April in Japan
    ["2026-04-01T00:00:00Z", "sakura"],
    ["2026-04-15T14:59:59Z", "sakura"], // 23:59 on 15 April in Japan
    ["2026-04-15T15:00:00Z", "spring"], // 00:00 on 16 April in Japan
    ["2026-05-10T00:00:00Z", "spring"],
    ["2026-07-15T00:00:00Z", "summer"],
    ["2026-09-24T00:00:00Z", "autumn"],
    ["2026-01-10T00:00:00Z", "winter"],
    ["2026-12-01T00:00:00Z", "winter"],
    ["2026-12-14T14:59:59Z", "winter"], // 23:59 on 14 December in Japan
    ["2026-12-14T15:00:00Z", "christmas"], // 00:00 on 15 December in Japan
    ["2026-12-25T14:59:59Z", "christmas"], // 23:59 on 25 December in Japan
    ["2026-12-25T15:00:00Z", "winter"], // 00:00 on 26 December in Japan
    ["2026-12-31T12:00:00Z", "winter"],
    ["2026-12-31T15:00:00Z", "winter"], // 1 January in Japan
  ])("maps %s to %s", (iso, expected) => {
    expect(seasonForDate(new Date(iso))).toBe(expected);
  });

  it("uses Japan time at month boundaries", () => {
    // 2026-02-28 20:00 UTC is already 2026-03-01 05:00 in JST → spring.
    expect(seasonForDate(new Date("2026-02-28T20:00:00Z"))).toBe("spring");
    // 2026-05-31 14:00 UTC is 23:00 JST, still May → spring.
    expect(seasonForDate(new Date("2026-05-31T14:00:00Z"))).toBe("spring");
  });

  it("keeps sakura as the default season", () => {
    expect(DEFAULT_SEASON).toBe("sakura");
  });
});
