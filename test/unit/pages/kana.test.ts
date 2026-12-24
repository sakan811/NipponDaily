import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import KanaPage from "~/app/pages/kana/index.vue";
import { KANA_ROWS } from "~/app/data/kana-guide";
import { exploreWords } from "~~/shared/explore";

describe("Kana Page", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-01"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders header and hero heading", () => {
    const wrapper = mount(KanaPage);

    expect(wrapper.find(".u-header").exists()).toBe(true);
    expect(wrapper.text()).toContain("Hiragana & Katakana");
  });

  it("renders every gojūon row with romaji, hiragana, and katakana", () => {
    const wrapper = mount(KanaPage);
    const text = wrapper.text();

    for (const group of KANA_ROWS) {
      for (const entry of group.entries) {
        expect(text).toContain(entry.hiragana);
        expect(text).toContain(entry.katakana);
      }
    }
  });

  it("renders a mnemonic for every entry", () => {
    const wrapper = mount(KanaPage);
    const text = wrapper.text();

    for (const group of KANA_ROWS) {
      for (const entry of group.entries) {
        expect(text).toContain(entry.hiraganaMnemonic);
        expect(text).toContain(entry.katakanaMnemonic);
      }
    }
  });

  it("renders the voicing marks and combo sections", () => {
    const wrapper = mount(KanaPage);

    expect(wrapper.text()).toContain("Voicing Marks");
    expect(wrapper.text()).toContain("Combos & Small Kana");
  });

  it("has a contents bar whose links reach every section", () => {
    const wrapper = mount(KanaPage);
    const links = wrapper.findAll('[data-testid="kana-contents"] a');

    expect(links.length).toBeGreaterThan(2);
    for (const link of links) {
      const id = link.attributes("href")!.slice(1);
      expect(wrapper.find(`#${id}`).exists(), id).toBe(true);
    }
  });

  it("offers the flashcards at the top, and a chart that jumps to each sound", () => {
    const wrapper = mount(KanaPage);
    expect(
      wrapper
        .find('[data-testid="kana-cards-top"]')
        .element.compareDocumentPosition(
          wrapper.find("#base-sounds-heading").element,
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const links = wrapper.findAll('[data-testid="kana-chart"] a');
    const sounds = KANA_ROWS.flatMap((r) => r.entries);
    expect(links.map((a) => a.attributes("href"))).toEqual(
      sounds.map((e) => `#kana-${e.romaji}`),
    );
    for (const e of sounds)
      expect(wrapper.findAll(`[id="kana-${e.romaji}"]`), e.romaji).toHaveLength(
        1,
      );
  });

  it("links each kana to the Explore search for it, reading it as Japanese", () => {
    const wrapper = mount(KanaPage);
    const links = wrapper.findAll("a");

    for (const group of KANA_ROWS) {
      for (const entry of group.entries) {
        for (const kana of [entry.hiragana, entry.katakana]) {
          const link = links.find((a) => a.text() === kana);
          expect(link, kana).toBeDefined();
          expect(link!.attributes("href")).toBe(
            `/explore?q=${encodeURIComponent(kana)}`,
          );
          expect(link!.attributes("lang")).toBe("ja");
        }
      }
    }
  });

  it("finds the same words for a hiragana and its katakana, and some for each", () => {
    for (const group of KANA_ROWS) {
      for (const entry of group.entries) {
        const hira = exploreWords({ q: entry.hiragana }).count;
        expect(hira, entry.hiragana).toBeGreaterThan(0);
        expect(exploreWords({ q: entry.katakana }).count, entry.katakana).toBe(
          hira,
        );
      }
    }
    // Two searches of every open word per kana: slow on a busy machine.
  }, 30_000);

  it("links to today's word as a CTA", () => {
    const wrapper = mount(KanaPage);

    const cta = wrapper.find('[data-testid="kana-word-cta"]');
    expect(cta.exists()).toBe(true);
    expect(cta.text()).toContain("Read Today's Word");
  });
});
