import { describe, it, expect, beforeEach, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { useRoute } from "#app";
import KanjiPage from "~/app/pages/kanji/index.vue";
import { INDEX_CAP } from "~/app/composables/useIndexFilter";
import KanjiDetailPage from "~/app/pages/kanji/[char].vue";
import { kanjiDetail, kanjiIndex } from "~~/shared/kanji";
import {
  KANJI_UNGRADED_GROUP,
  KANJI_UNGRADED_LABEL,
  kanjiGradeGroup,
  kanjiGradeLabel,
} from "~~/shared/word-labels";

const TODAY = "2022-12-13";

const respond = (data: unknown) => ({
  success: true,
  data,
  timestamp: "2022-12-13T00:00:00Z",
});

describe("Kanji Page (/kanji)", () => {
  beforeEach(() => {
    (global as any).$fetch.mockReset();
    (global as any).$fetch.mockResolvedValue(
      respond({ kanji: kanjiIndex(TODAY) }),
    );
  });

  it("fetches the index", async () => {
    mount(KanjiPage);
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenCalledWith("/api/kanji");
  });

  it("lists kanji in more than one word with their count, linking to each", async () => {
    const wrapper = mount(KanjiPage);
    await flushPromises();

    const first = wrapper
      .find('[data-testid="kanji-recurring"]')
      .find('[data-testid="kanji-link"]');
    const top = kanjiIndex(TODAY)[0]!;
    expect(first.attributes("href")).toBe(
      `/kanji/${encodeURIComponent(top.char)}`,
    );
    expect(first.text()).toContain(top.char);
    expect(first.text()).toContain(`${top.count} words`);
  });

  it("lists the kanji of one word as chips", async () => {
    const wrapper = mount(KanjiPage);
    await flushPromises();

    const once = kanjiIndex(TODAY).filter((k) => k.count === 1);
    expect(once.length).toBeGreaterThan(INDEX_CAP);
    const list = () => wrapper.find('[data-testid="kanji-once"]').findAll("li");
    // The long tail starts folded, so a keyboard can reach what follows it.
    expect(list()).toHaveLength(INDEX_CAP);
    const button = wrapper.findAll('[data-testid="show-all"]').at(-1)!;
    expect(button.text()).toBe(`Show all ${once.length} kanji`);
    await button.trigger("click");
    expect(list()).toHaveLength(once.length);
  });

  it("finds a kanji as you type, counts the matches and says when there are none", async () => {
    const wrapper = mount(KanjiPage);
    await flushPromises();
    const top = kanjiIndex(TODAY)[0]!;
    const box = wrapper.find('[data-testid="kanji-filter"]');
    const status = () => wrapper.find('[data-testid="index-count"]');

    expect(status().text()).toBe(
      `${kanjiIndex(TODAY).length.toLocaleString("en")} kanji`,
    );
    expect(status().attributes("role")).toBe("status");

    await box.setValue(top.char);
    const links = wrapper.findAll('[data-testid="kanji-link"]');
    expect(links.map((a) => a.attributes("href"))).toEqual([
      `/kanji/${encodeURIComponent(top.char)}`,
    ]);
    expect(status().text()).toContain("1 of");

    await box.setValue("zzz");
    expect(wrapper.findAll('[data-testid="kanji-link"]')).toHaveLength(0);
    expect(status().text()).toBe("No kanji match “zzz”.");
    expect(wrapper.find('[data-testid="index-empty"]').exists()).toBe(true);

    // Esc empties the box and brings the whole index back.
    await box.trigger("keydown", { key: "Escape" });
    expect((box.element as HTMLInputElement).value).toBe("");
    expect(wrapper.find('[data-testid="index-empty"]').exists()).toBe(false);
  });

  it("finds each kanji of a pasted word, and a school grade by its name", async () => {
    const wrapper = mount(KanjiPage);
    await flushPromises();
    const [a, b] = kanjiIndex(TODAY);
    const box = wrapper.find('[data-testid="kanji-filter"]');

    await box.setValue(`${a!.char}${b!.char}`);
    expect(
      wrapper
        .findAll('[data-testid="kanji-link"]')
        .map((l) => l.attributes("href")),
    ).toEqual([a!.char, b!.char].map((c) => `/kanji/${encodeURIComponent(c)}`));

    await box.setValue("grade 1");
    const grade1 = kanjiIndex(TODAY).filter((k) => k.grade === 1).length;
    expect(wrapper.find('[data-testid="index-count"]').text()).toContain(
      `${grade1} of`,
    );
  });

  it("groups by school grade with ?by=grade, the ungraded last", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/kanji",
      query: { by: "grade" },
      params: {},
    } as any);
    const wrapper = mount(KanjiPage);
    await flushPromises();

    const keys = [
      ...new Set(kanjiIndex(TODAY).map((k) => kanjiGradeGroup(k.grade))),
    ].sort((x, y) => x - y);
    const labels = wrapper
      .findAll('[data-testid="kanji-grade"]')
      .map((g) => g.attributes("aria-label"));
    expect(labels).toEqual(
      keys.map((k) =>
        k === KANJI_UNGRADED_GROUP ? KANJI_UNGRADED_LABEL : kanjiGradeLabel(k),
      ),
    );
    expect(wrapper.find('[data-testid="kanji-recurring"]').exists()).toBe(
      false,
    );
  });

  it("shows the error state when the fetch fails", async () => {
    (global as any).$fetch.mockRejectedValue(new Error("boom"));
    const wrapper = mount(KanjiPage);
    await flushPromises();

    expect(wrapper.text()).toContain("Unable to Load the Kanji");
  });
});

describe("Kanji Detail Page (/kanji/[char])", () => {
  beforeEach(() => {
    (global as any).$fetch.mockReset();
    vi.mocked(useRoute).mockReturnValue({
      path: "/kanji/日",
      params: { char: "日" },
    } as any);
    (global as any).$fetch.mockResolvedValue(respond(kanjiDetail("日", TODAY)));
  });

  it("asks for the kanji in the route", async () => {
    mount(KanjiDetailPage);
    await flushPromises();

    expect((global as any).$fetch).toHaveBeenCalledWith("/api/kanji-detail", {
      query: { char: "日" },
    });
  });

  it("shows the character, its readings, meanings, grade and words", async () => {
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    const d = kanjiDetail("日", TODAY)!;
    expect(wrapper.find('[data-testid="kanji-char"]').text()).toBe("日");
    expect(wrapper.find('[data-testid="kanji-char"]').attributes("lang")).toBe(
      "ja",
    );
    expect(wrapper.find('[data-testid="kanji-on"]').text()).toContain("ニチ");
    expect(wrapper.find('[data-testid="kanji-kun"]').text()).toContain("ひ");
    expect(wrapper.find('[data-testid="kanji-meanings"]').text()).toContain(
      "day",
    );
    expect(wrapper.find('[data-testid="kanji-facts"]').text()).toContain(
      "grade 1",
    );
    expect(wrapper.findAll('[data-testid="kanji-word"]')).toHaveLength(
      d.words.length,
    );
    expect(wrapper.text()).toContain("KANJIDIC2");
  });

  it("groups the words by JLPT level, easiest first", async () => {
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    const d = kanjiDetail("日", TODAY)!;
    const groups = wrapper.findAll('[data-testid="kanji-level"]');
    const levels = ["N5", "N4", "N3", "N2", "N1"].filter((l) =>
      d.words.some((w) => w.level === l),
    );
    expect(groups.map((g) => g.attributes("aria-label"))).toEqual(
      levels.map((l) => `JLPT ${l}`),
    );
    for (const [i, level] of levels.entries()) {
      const words = d.words.filter((w) => w.level === level);
      expect(groups[i]!.text()).toContain(`JLPT ${level}`);
      expect(
        groups[i]!.findAll('[data-testid="kanji-word"]').map((a) =>
          a.attributes("href"),
        ),
      ).toEqual(words.map((w) => `/words/${w.date}`));
    }
  });

  it("draws the strokes one by one, with KanjiVG credited", async () => {
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    const d = kanjiDetail("日", TODAY)!;
    expect(wrapper.findAll('[data-testid="kanji-stroke"]')).toHaveLength(
      d.strokeCount,
    );
    expect(wrapper.text()).toContain("KanjiVG");
  });

  it("names the shapes inside the kanji, linking those that are kanji themselves", async () => {
    (global as any).$fetch.mockResolvedValue(respond(kanjiDetail("明", TODAY)));
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    const rows = wrapper.findAll('[data-testid="kanji-component"]');
    expect(rows.map((r) => r.find("a, span").text())).toEqual(["月", "日"]);
    expect(rows[1]!.find("a").attributes("href")).toBe(
      `/kanji/${encodeURIComponent("日")}`,
    );
    // The page says it is a lookup aid, not an origin.
    expect(wrapper.text()).toContain("not where it comes from");
  });

  it("leaves the shapes section out of a kanji with none", async () => {
    (global as any).$fetch.mockResolvedValue(
      respond({ ...kanjiDetail("日", TODAY)!, components: undefined }),
    );
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    expect(wrapper.find('[data-testid="kanji-components"]').exists()).toBe(
      false,
    );
  });

  it("shows no stroke order for a kanji without strokes", async () => {
    (global as any).$fetch.mockResolvedValue(
      respond({ ...kanjiDetail("日", TODAY)!, strokes: undefined }),
    );
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    expect(wrapper.find('[data-testid="kanji-strokes"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="kanji-no-strokes"]').text()).toContain(
      "We don't have the data for this section.",
    );
  });

  it("links to the part page only when a word shows the kanji as a part", async () => {
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();
    expect(wrapper.find('[data-testid="kanji-part-link"]').exists()).toBe(
      kanjiDetail("日", TODAY)!.isPart,
    );
  });

  it("hides the readings, and the on/kun tags with them, when the switch is pressed", async () => {
    const d = kanjiDetail("日", TODAY)!;
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    expect(wrapper.find('[data-testid="kanji-on-hidden"]').exists()).toBe(
      false,
    );
    if (d.words.some((w) => w.readingKind)) {
      expect(
        wrapper.findAll('[data-testid="kanji-word-kind"]').length,
      ).toBeGreaterThan(0);
    }

    await wrapper.find('[data-testid="kanji-hide-readings"]').trigger("click");

    expect(wrapper.find('[data-testid="kanji-on-hidden"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="kanji-kun-hidden"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="kanji-word-kind"]').exists()).toBe(
      false,
    );
    for (const w of d.words) expect(wrapper.text()).not.toContain(w.kana);
  });

  it("shows the error state for a kanji no open word uses", async () => {
    (global as any).$fetch.mockRejectedValue({ statusCode: 404 });
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    expect(wrapper.text()).toContain("Nothing here");
    expect(wrapper.text()).toContain(
      "No word written with this kanji has opened yet.",
    );
  });

  it("explains a 400 (non-single-character kanji)", async () => {
    (global as any).$fetch.mockRejectedValue({ statusCode: 400 });
    const wrapper = mount(KanjiDetailPage);
    await flushPromises();

    expect(wrapper.text()).toContain("Nothing here");
    expect(wrapper.text()).toContain(
      "No word written with this kanji has opened yet.",
    );
    expect(wrapper.text()).not.toContain("Please try again.");
  });
});
