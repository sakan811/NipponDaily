import { describe, it, expect } from "vitest";
import { MAX_QUERY_LENGTH } from "~~/shared/limits";
import {
  activeFilterKeys,
  filtersFromQuery,
  queryFromFilters,
  splitList,
} from "~~/shared/explore-query";

describe("splitList", () => {
  it("splits on commas, trims, drops blanks and repeats", () => {
    expect(splitList("a, b,,a")).toEqual(["a", "b"]);
    expect(splitList(["a,b", "c"])).toEqual(["a", "b", "c"]);
    expect(splitList(undefined)).toEqual([]);
    expect(splitList(3)).toEqual([]);
  });
});

describe("filtersFromQuery", () => {
  it("reads lists and drops values the API would refuse", () => {
    expect(
      filtersFromQuery({
        level: "N5,N6,N4",
        stratum: "wago,bogus,unstated",
        process: ["rendaku", "compound"],
        pos: "verb,bogus",
        frequency: "common,bogus,less",
        pitch: "odaka,low,unstated",
        match: "all",
        part: "日",
        q: " water ",
      }),
    ).toEqual({
      level: ["N5", "N4"],
      stratum: ["wago", "unstated"],
      process: ["rendaku", "compound"],
      pos: ["verb"],
      frequency: ["common", "less"],
      pitch: ["odaka", "unstated"],
      match: "all",
      part: "日",
      q: "water",
    });
  });

  it("returns nothing for an empty or unknown query", () => {
    expect(filtersFromQuery({})).toEqual({});
    expect(filtersFromQuery({ level: "N6", match: "some", q: "" })).toEqual({});
  });
});

describe("a hand-edited address", () => {
  it("never keeps half a character, which no address can carry", () => {
    const { q } = filtersFromQuery({
      q: "a".repeat(MAX_QUERY_LENGTH - 1) + "𠮟る",
    });
    expect(() => encodeURIComponent(q!)).not.toThrow();
  });

  it("takes only the exact match value", () => {
    expect(filtersFromQuery({ match: "all" }).match).toBe("all");
    expect(filtersFromQuery({ match: "allergic" }).match).toBeUndefined();
  });
});

describe("queryFromFilters", () => {
  it("joins lists with commas and leaves out empties and the default match", () => {
    expect(
      queryFromFilters({
        level: ["N5", "N4"],
        process: [],
        match: "any",
        q: "water",
      }),
    ).toEqual({ level: "N5,N4", q: "water" });
    expect(queryFromFilters({ pos: ["verb"], match: "all" })).toEqual({
      pos: "verb",
      match: "all",
    });
  });

  it("round-trips through filtersFromQuery", () => {
    const filters = {
      level: ["N3" as const],
      stratum: ["unstated" as const, "wago" as const],
      process: ["rendaku" as const, "compound" as const],
      match: "all" as const,
    };
    expect(filtersFromQuery(queryFromFilters(filters))).toEqual(filters);
  });
});

describe("the sort", () => {
  it("keeps a valid sort and drops an unknown one", () => {
    expect(filtersFromQuery({ sort: "oldest" })).toEqual({ sort: "oldest" });
    expect(filtersFromQuery({ sort: "easiest" })).toEqual({ sort: "easiest" });
    expect(filtersFromQuery({ sort: "reading" })).toEqual({ sort: "reading" });
    expect(filtersFromQuery({ sort: "alphabetical" })).toEqual({});
  });

  it("leaves the default out of the filters and out of the URL", () => {
    expect(filtersFromQuery({ sort: "newest" })).toEqual({});
    expect(queryFromFilters({ sort: "newest" })).toEqual({});
    expect(queryFromFilters({ level: ["N5"], sort: "newest" })).toEqual({
      level: "N5",
    });
  });

  it("writes a sort that is not the default", () => {
    expect(queryFromFilters({ sort: "easiest" })).toEqual({ sort: "easiest" });
  });

  it("round-trips a sort through the query", () => {
    const filters = { level: ["N4" as const], sort: "reading" as const };
    expect(filtersFromQuery(queryFromFilters(filters))).toEqual(filters);
  });

  it("makes best match the default with text, so only another order is kept", () => {
    expect(filtersFromQuery({ q: "water", sort: "relevance" })).toEqual({
      q: "water",
    });
    expect(queryFromFilters({ q: "water", sort: "relevance" })).toEqual({
      q: "water",
    });
    // Newest was the old default for a search, so a shared link that says so
    // keeps saying so.
    expect(filtersFromQuery({ q: "water", sort: "newest" })).toEqual({
      q: "water",
      sort: "newest",
    });
    expect(queryFromFilters({ q: "water", sort: "newest" })).toEqual({
      q: "water",
      sort: "newest",
    });
  });

  it("has no best match without text", () => {
    expect(filtersFromQuery({ sort: "relevance" })).toEqual({});
    expect(queryFromFilters({ sort: "relevance" })).toEqual({
      sort: "relevance",
    });
  });

  it("is not counted as a filter", () => {
    expect(activeFilterKeys({ sort: "oldest" })).toEqual([]);
    expect(activeFilterKeys({ sort: "oldest", q: "water" })).toEqual(["q"]);
    expect(activeFilterKeys({})).toEqual([]);
  });
});
