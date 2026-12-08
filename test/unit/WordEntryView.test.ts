import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import WordEntryView from "~/app/components/WordEntryView.vue";
import { PITCH_TYPES, pitchType } from "~/app/utils/pitch";
import type { WordEntry } from "~~/types/index";

/** A hand-built fixture: this tests the component, not the catalogue. */
const entry = (over: Partial<WordEntry> = {}): WordEntry => ({
  date: "2026-10-03",
  term: "手紙",
  kana: "てがみ",
  meaning: "letter",
  level: "N5",
  pos: ["noun (common) (futsuumeishi)"],
  stratum: "wago",
  processes: ["compound", "rendaku"],
  headline: "A letter is a “hand paper”.",
  morphemes: [
    { text: "手", reading: "て", meaning: "hand" },
    { text: "紙", reading: "がみ", base: "かみ", meaning: "paper" },
  ],
  sources: [
    { quote: "Compound of 手 (te, “hand”) + 紙 (kami, “paper”)." },
    { quote: "The kami changes to gami as an instance of rendaku (連濁)." },
  ],
  wiktionaryDump: "2026-09-02",
  ...over,
});

const render = (over: Partial<WordEntry> = {}) =>
  mount(WordEntryView, { props: { entry: entry(over) } });

describe("WordEntryView", () => {
  it("shows the word, reading, meaning, level and layer", () => {
    const wrapper = render();

    expect(wrapper.find('[data-testid="word-term"]').text()).toBe("手紙");
    expect(wrapper.find('[data-testid="word-kana"]').text()).toBe("てがみ");
    expect(wrapper.find('[data-testid="word-meaning"]').text()).toBe("letter");
    const badges = wrapper.find('[data-testid="word-badges"]').text();
    expect(badges).toContain("JLPT N5");
    expect(badges).toContain("和語");
    expect(badges).toContain("Native Japanese");
    expect(badges).toContain("Rendaku");
  });

  it("can cover the meaning and show it again, keeping nothing", async () => {
    const wrapper = render();

    await wrapper.find('[data-testid="word-cover"]').trigger("click");
    expect(wrapper.find('[data-testid="word-meaning"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="word-reveal"]').exists()).toBe(true);

    await wrapper.find('[data-testid="word-reveal"]').trigger("click");
    expect(wrapper.find('[data-testid="word-meaning"]').text()).toBe("letter");
  });

  it("keeps the cover switch mounted, so focus stays on it", async () => {
    const wrapper = render();
    const toggle = () => wrapper.find('[data-testid="word-cover"]');
    expect(toggle().attributes("aria-pressed")).toBe("false");

    await toggle().trigger("click");
    expect(toggle().exists()).toBe(true);
    expect(toggle().attributes("aria-pressed")).toBe("true");

    await toggle().trigger("click");
    expect(wrapper.find('[data-testid="word-meaning"]').text()).toBe("letter");
  });

  it("starts the next word with its meaning showing", async () => {
    const wrapper = render();
    await wrapper.find('[data-testid="word-cover"]').trigger("click");

    await wrapper.setProps({ entry: entry({ date: "2026-10-04" }) });
    expect(wrapper.find('[data-testid="word-meaning"]').exists()).toBe(true);
  });

  it("can hide the readings over a sentence's kanji", async () => {
    const wrapper = render({
      examples: [
        {
          id: 1,
          ja: "手紙を書く。",
          en: "I write a letter.",
          enId: 2,
          form: "手紙",
          furigana: [["手紙", "てがみ"], ["を"], ["書", "か"], ["く。"]],
        },
      ],
    });
    expect(wrapper.findAll("ruby").length).toBeGreaterThan(0);

    await wrapper.find('[data-testid="word-readings-toggle"]').trigger("click");
    expect(wrapper.findAll("ruby")).toHaveLength(0);
    expect(wrapper.find('[data-testid="word-example"]').text()).toContain(
      "手紙を書く。",
    );
  });

  it("can cover the reading, blank the word and cover the translations", async () => {
    const wrapper = render({
      examples: [
        {
          id: 1,
          ja: "手紙を書く。",
          en: "I write a letter.",
          enId: 2,
          form: "手紙",
          furigana: [["手紙", "てがみ"], ["を"], ["書", "か"], ["く。"]],
        },
      ],
    });
    const find = (id: string) => wrapper.find(`[data-testid="${id}"]`);

    await find("word-cover-kana").trigger("click");
    expect(find("word-kana").exists()).toBe(false);
    await find("word-kana-reveal").trigger("click");
    expect(find("word-kana").text()).toBe("てがみ");

    await find("word-blank-toggle").trigger("click");
    const sentence = find("word-example").text();
    expect(sentence).not.toContain("手紙");
    expect(sentence).not.toContain("てがみ");
    expect(find("word-blank").text()).toBe("＿＿blank");

    await find("word-cover-english").trigger("click");
    expect(find("word-example-en").exists()).toBe(false);
    await find("word-example-en-reveal").trigger("click");
    expect(find("word-example-en").text()).toBe("I write a letter.");

    // The next word starts with everything showing again.
    await wrapper.setProps({ entry: entry({ date: "2026-10-04" }) });
    expect(find("word-kana").exists()).toBe(true);
  });

  it("offers the sentence switches only where there are sentences", () => {
    const wrapper = render();
    expect(wrapper.find('[data-testid="word-cover-kana"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="word-blank-toggle"]').exists()).toBe(
      false,
    );
  });

  it("offers the readings toggle only where a sentence has readings", () => {
    expect(render().find('[data-testid="word-readings-toggle"]').exists()).toBe(
      false,
    );
  });

  it("links each part to the page listing every word it appears in", () => {
    const wrapper = render();

    const parts = wrapper.findAll('[data-testid="word-morpheme"] a');
    expect(parts.map((a) => a.attributes("href"))).toEqual([
      "/parts/%E6%89%8B",
      "/parts/%E7%B4%99",
    ]);
  });

  it("names the part of speech plainly at a glance, linked to Explore", () => {
    const wrapper = render({ pos: ["Ichidan verb", "transitive verb"] });

    const groups = wrapper.findAll('[data-testid="word-pos"]');
    expect(groups.map((t) => t.text())).toEqual(["Verb"]);
    expect(groups[0]!.attributes("href")).toBe("/explore?pos=verb");
  });

  it("keeps JMdict's part-of-speech tags verbatim in the labels", () => {
    const wrapper = render({ pos: ["Ichidan verb", "transitive verb"] });

    expect(
      wrapper.findAll('[data-testid="word-pos-tag"]').map((t) => t.text()),
    ).toEqual(["Ichidan verb", "; transitive verb"]);
  });

  it("says the part of speech is not stated when JMdict gave none, unlinked", () => {
    const wrapper = render({ pos: [] });
    const groups = wrapper.findAll('[data-testid="word-pos"]');

    expect(groups.map((t) => t.text())).toEqual(["Not stated"]);
    expect(groups[0]!.attributes("href")).toBeUndefined();
    expect(wrapper.find('[data-testid="word-pos-tags"]').exists()).toBe(false);
  });

  it("puts the meaning straight under the word, before the pitch accent", () => {
    const html = render({ pitch: [0] }).html();

    expect(html.indexOf('data-testid="word-meaning"')).toBeLessThan(
      html.indexOf('data-testid="word-pitch"'),
    );
  });

  it("links each fact at a glance to the words that share it", () => {
    const links = render({ pitch: [0], priority: ["ichi1"] })
      .find('[data-testid="word-badges"]')
      .findAll("a")
      .map((a) => a.attributes("href"));

    expect(links).toEqual([
      "/explore?level=N5",
      "/explore?pos=noun",
      "/explore?stratum=wago",
      "/explore?process=compound",
      "/explore?process=rendaku",
      "/explore?pitch=heiban",
      "/explore?frequency=common",
    ]);
  });

  it("does not say when the word was first opened", () => {
    expect(render().text()).not.toMatch(/first opened|October 3, 2026/i);
  });

  it("lays out the morphemes left to right with plus signs between", () => {
    const wrapper = render();

    const parts = wrapper.findAll('[data-testid="word-morpheme"]');
    expect(parts).toHaveLength(2);
    expect(parts[0]!.text()).toContain("手");
    expect(parts[0]!.text()).toContain("hand");
    expect(parts[1]!.text()).toContain("がみ");
    // The rendaku'd reading says where it came from.
    expect(parts[1]!.text()).toContain("from かみ");
    expect(wrapper.find('[data-testid="word-morphemes"]').text()).toContain(
      "+",
    );
  });

  it("admits when the source gives no breakdown", () => {
    const wrapper = render({ morphemes: [] });

    expect(wrapper.find('[data-testid="word-morphemes"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="word-no-breakdown"]').text()).toContain(
      "any other split would be a guess",
    );
  });

  it("quotes the page's other readings apart from the word's own origin", () => {
    const wrapper = render({
      term: "抱く",
      kana: "だく",
      otherReadings: [
        {
          readings: ["いだく"],
          quotes: ["/udaku/ → /idaku/", "Shift from udaku."],
        },
        {
          readings: ["うだく"],
          quotes: ["First cited to a text from roughly 810 CE."],
        },
      ],
    });

    const block = wrapper.find('[data-testid="word-other-readings"]');
    expect(block.text()).toContain("Other readings of 抱く");
    expect(block.text()).toContain("not だく");
    const groups = block.findAll('[data-testid="word-other-reading"]');
    expect(groups.map((g) => g.find("h3").text())).toEqual([
      "いだく",
      "うだく",
    ]);
    expect(groups[0]!.findAll("li").map((li) => li.text())).toEqual([
      "“/udaku/ → /idaku/”",
      "“Shift from udaku.”",
    ]);
    // The word's own quotes stay in their own list.
    expect(wrapper.find('[data-testid="word-sources"]').text()).not.toContain(
      "udaku",
    );
  });

  it("shows no other-readings block when the page has none", () => {
    expect(render().find('[data-testid="word-other-readings"]').exists()).toBe(
      false,
    );
  });

  it("says why when the only proposed split is hedged", () => {
    const wrapper = render({
      morphemes: [],
      sources: [
        { quote: "/winaka/ → /inaka/" },
        {
          quote:
            "Possibly a compound of 居 (i, “to be”) + 中 (naka, “inside, middle”).",
        },
      ],
    });

    const text = wrapper.find('[data-testid="word-no-breakdown"]').text();
    expect(text).toContain(
      "the only split Wiktionary offers is marked as uncertain",
    );
    expect(text).not.toContain("doesn't give a split");
  });

  it("says where the meanings come from when the parts are KANJIDIC2's", () => {
    const wrapper = render({
      morphemes: [
        {
          text: "商",
          reading: "しょう",
          meaning: "merchant",
          glossSource: "kanjidic2",
        },
        {
          text: "人",
          reading: "にん",
          meaning: "person",
          glossSource: "kanjidic2",
        },
      ],
    });
    expect(wrapper.find('[data-testid="word-kanjidic-note"]').text()).toContain(
      "KANJIDIC2",
    );
    expect(wrapper.find('[data-testid="word-no-breakdown"]').exists()).toBe(
      false,
    );
    expect(render().find('[data-testid="word-kanjidic-note"]').exists()).toBe(
      false,
    );
  });

  it("quotes every source line verbatim, with no paraphrase around them", () => {
    const e = entry();
    const wrapper = render();

    const quotes = wrapper.findAll('[data-testid="word-sources"] li');
    expect(quotes).toHaveLength(e.sources.length);
    e.sources.forEach((s, i) => expect(quotes[i]!.text()).toContain(s.quote));
    expect(wrapper.text()).toContain("Nothing below is paraphrased");
  });

  it("flags a hedged line and shows the 'not settled' callout only then", () => {
    const hedged = render({
      sources: [
        { quote: "From Old Japanese." },
        { quote: "Probably a compound of 手 (te) + 紙 (kami)." },
      ],
    });
    expect(hedged.find('[data-testid="word-uncertainty"]').text()).toContain(
      "Not settled",
    );
    const lines = hedged.findAll('[data-testid="word-sources"] li');
    expect(lines[0]!.text()).not.toContain("Hedged");
    expect(lines[1]!.text()).toContain("Hedged");

    expect(render().find('[data-testid="word-uncertainty"]').exists()).toBe(
      false,
    );
  });

  it("links the Wiktionary page and names the dump it was quoted from", () => {
    const e = entry();
    const link = render().find(`a[href*="/wiki/"]`);

    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toContain("en.wiktionary.org");
    expect(link.attributes("href")).toContain(encodeURIComponent("手紙"));
    expect(link.text()).toContain(e.wiktionaryDump);
  });

  it("states the source licenses", () => {
    const text = render().text();

    expect(text).toContain("CC BY-SA 4.0");
    expect(text).toContain("JMdict");
    expect(text).toContain("KANJIDIC2");
  });

  it("defines each label it shows", () => {
    const wrapper = render({
      stratum: "gairaigo",
      processes: ["clipping"],
    });

    expect(wrapper.text()).toContain(
      "A longer word or phrase shortened in everyday use.",
    );
    expect(wrapper.text()).toContain("外来語");
  });

  it("shows example sentences with the word marked, a translation and Tatoeba links", () => {
    const wrapper = render({
      examples: [
        {
          id: 1234,
          ja: "手紙を書いた。",
          en: "I wrote a letter.",
          enId: 5678,
          form: "手紙",
        },
      ],
    });

    const ex = wrapper.find('[data-testid="word-example"]');
    expect(ex.text()).toContain("手紙を書いた。");
    expect(ex.find("mark").text()).toBe("手紙");
    expect(ex.text()).toContain("I wrote a letter.");
    const links = ex.findAll("a").map((a) => a.attributes("href"));
    expect(links[0]).toMatch(/\/sentences\/show\/1234$/);
    expect(links[1]).toMatch(/\/sentences\/show\/5678$/);
    expect(wrapper.text()).toContain("Nobody has reviewed them one by one");
  });

  it("draws the readings over their kanji, the word's own form still marked", () => {
    const wrapper = render({
      examples: [
        {
          id: 1234,
          ja: "手紙を書いた。",
          en: "I wrote a letter.",
          enId: 5678,
          form: "手紙",
          furigana: [["手紙", "てがみ"], ["を"], ["書", "か"], ["いた。"]],
        },
      ],
    });

    const sentence = wrapper.find('[data-testid="word-example"] p');
    expect(sentence.findAll("ruby").map((r) => r.find("rt").text())).toEqual([
      "てがみ",
      "か",
    ]);
    expect(sentence.find("mark ruby rt").text()).toBe("てがみ");
    expect(sentence.findAll("rp").length).toBe(4);
    expect(sentence.element.getAttribute("lang")).toBe("ja");
  });

  it("shows no sentence section when the word has none", () => {
    expect(render().find('[data-testid="word-examples"]').exists()).toBe(false);
  });

  it("says so, section by section, when a source has nothing for the word", () => {
    const wrapper = render({
      headline: undefined,
      morphemes: [],
      sources: [],
      wiktionaryDump: undefined,
    });
    for (const id of [
      "word-no-sources",
      "word-no-parts-data",
      "word-no-examples",
      "word-no-pitch",
    ])
      expect(wrapper.find(`[data-testid="${id}"]`).text(), id).toContain(
        "We don't have the data for this section.",
      );
    expect(wrapper.find('[data-testid="word-headline"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="word-sources"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="word-no-breakdown"]').exists()).toBe(
      false,
    );
  });

  it("says what each source gave where the pitch accent sources disagree", () => {
    const wrapper = render({
      pitch: undefined,
      pitchDisagreement: {
        kanjium: [1],
        unidic: [0],
      },
    });
    const text = wrapper.find('[data-testid="word-pitch-disagreement"]').text();

    expect(text).toContain("disagree");
    expect(text).toContain("Kanjium");
    expect(text).toContain("head-high (atamadaka)");
    expect(text).toContain("UniDic");
    expect(text).toContain("flat (heiban)");
    // It is the section's answer, so the plain "no data" line is not added.
    expect(wrapper.find('[data-testid="word-no-pitch"]').exists()).toBe(false);
  });

  it("shows no notice for a section that has its data", () => {
    const wrapper = render({
      pitch: [0],
      examples: [
        {
          id: 1,
          ja: "手紙を書く。",
          en: "I write a letter.",
          enId: 2,
          form: "手紙",
        },
      ],
    });
    for (const id of [
      "word-no-sources",
      "word-no-parts-data",
      "word-no-examples",
      "word-no-pitch",
    ])
      expect(wrapper.find(`[data-testid="${id}"]`).exists(), id).toBe(false);
  });

  it("links each kanji of the word to its page", () => {
    const links = render().findAll('[data-testid="word-kanji"] a');
    expect(links.map((a) => a.attributes("href"))).toEqual([
      "/kanji/%E6%89%8B",
      "/kanji/%E7%B4%99",
    ]);
  });

  it("shows JMdict's register, field and dialect tags", () => {
    const notes = render({
      register: ["colloquial"],
      field: ["baseball"],
      dialect: ["Kansai-ben"],
    }).findAll('[data-testid="word-note"]');
    expect(notes.map((n) => [n.attributes("data-kind"), n.text()])).toEqual([
      ["register", "colloquial"],
      ["field", "baseball"],
      ["dialect", "Kansai-ben"],
    ]);
    expect(render().findAll('[data-testid="word-note"]')).toHaveLength(0);
  });

  it("shows a pitch type once in the glance when two accents share it", () => {
    // とうきょう is 4 morae: accents 2 and 3 are both middle-high (nakadaka).
    expect(pitchType(4, 2)).toBe(pitchType(4, 3));
    const wrapper = render({ term: "東京", kana: "とうきょう", pitch: [2, 3] });
    const badges = wrapper.find('[data-testid="word-badges"]').text();
    const label = PITCH_TYPES.nakadaka.label;
    expect(badges.split(label)).toHaveLength(2);
  });

  it("shows the pitch accent over the reading, one line for each accent", () => {
    const wrapper = render({ pitch: [0, 2] });
    const lines = wrapper.findAll('[data-testid="word-pitch"] li');
    expect(lines).toHaveLength(2);
    expect(lines[0]!.text()).toContain("flat (heiban)");
    expect(lines[0]!.text().replace(/\s/g, "")).toContain("てがみ");
    expect(lines[1]!.text()).toContain("middle-high (nakadaka)");
    expect(lines[1]!.text()).toContain("falls after が (beat 2)");
    // The drawn diagram is one image to a screen reader, labelled in words.
    expect(
      lines[1]!
        .find('[data-testid="word-pitch-diagram"]')
        .attributes("aria-label"),
    ).toBe("て low, が high, み low; falls after が (beat 2)");
    expect(lines[1]!.text()).toContain("↓");
    expect(render().find('[data-testid="word-pitch"]').exists()).toBe(false);
    expect(
      render({ pitch: [0] })
        .find('[data-testid="word-pitch-help"]')
        .text(),
    ).toContain("A line over a kana");
    expect(
      render({ pitch: [0] })
        .find('[data-testid="word-mora-help"]')
        .text(),
    ).toContain("ん, っ and the long-vowel mark ー");
    expect(render().find('[data-testid="word-pitch-help"]').exists()).toBe(
      false,
    );
  });

  it("marks a common word", () => {
    expect(
      render({ priority: ["ichi1", "news1"] })
        .find('[data-testid="word-common"]')
        .exists(),
    ).toBe(true);
    expect(
      render({ priority: ["news2"] })
        .find('[data-testid="word-common"]')
        .exists(),
    ).toBe(false);
    expect(render().find('[data-testid="word-common"]').exists()).toBe(false);
  });

  it("tags the Japanese term and reading with lang=ja", () => {
    const wrapper = render();

    expect(wrapper.find('[data-testid="word-term"]').attributes("lang")).toBe(
      "ja",
    );
    expect(wrapper.find('[data-testid="word-kana"]').attributes("lang")).toBe(
      "ja",
    );
  });

  it("links to each section, saying what it holds for this word", () => {
    const wrapper = render();
    const jump = wrapper.find('[data-testid="word-jump"]');
    const link = (href: string) =>
      jump.find(`a[href="${href}"]`).text().replace(/\s+/g, " ");

    expect(link("#pitch-heading")).toBe("Pitch accent none");
    expect(link("#parts-heading")).toBe("Taken apart 2 parts");
    expect(link("#examples-heading")).toBe("In a sentence none");
    expect(link("#sources-heading")).toBe("What Wiktionary says 2 lines");
    expect(jump.find('a[href="#labels-heading"]').exists()).toBe(true);
    expect(wrapper.find("#labels-heading").exists()).toBe(true);
    expect(
      jump
        .find('a[href="#labels-heading"] [data-testid="word-jump-count"]')
        .exists(),
    ).toBe(false);
  });

  it("counts the pitch accents in the jump link", () => {
    const wrapper = render({ pitch: [0, 2] });
    const link = wrapper
      .find('[data-testid="word-jump"] a[href="#pitch-heading"]')
      .text()
      .replace(/\s+/g, " ");

    expect(link).toBe("Pitch accent 2 accents");
  });

  it("says only the underlined values open Explore, not every value", () => {
    const wrapper = render();
    const hint = wrapper.find('[data-testid="word-badges"] + .hint').text();

    expect(hint).toContain(
      "Underlined values open Explore on every word that shares them.",
    );
    expect(hint).not.toContain("Each value");
  });

  it("points every section link at a heading on the page", () => {
    for (const over of [
      {},
      { pitch: [0] },
      { pos: [], stratum: undefined, processes: [] },
    ]) {
      const wrapper = render(over);
      const hrefs = wrapper
        .findAll('[data-testid="word-jump"] a')
        .map((a) => a.attributes("href")!);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs)
        expect(wrapper.find(`h2${href}`).exists(), href).toBe(true);
    }
  });

  it("always explains the JLPT level, so the labels section always shows", () => {
    const wrapper = render({ pos: [], stratum: undefined, processes: [] });

    expect(wrapper.find("#labels-heading").exists()).toBe(true);
    expect(wrapper.find('[data-testid="word-jlpt-note"]').text()).toContain(
      "N5, the easiest",
    );
    expect(
      wrapper.find('[data-testid="word-labels-link"]').attributes("href"),
    ).toBe("#labels-heading");
  });

  it("shows the common-word and note explanations as text, not in a title", () => {
    const wrapper = render({ priority: ["news1"], register: ["col"] });

    expect(
      wrapper.find('[data-testid="word-common"]').attributes("title"),
    ).toBeUndefined();
    expect(wrapper.find('[data-testid="word-common-help"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="word-note-help"]').text()).toContain(
      "col",
    );
  });

  it("gives each pitch accent's hint as text, with no tooltip", () => {
    const wrapper = render({ pitch: [0, 2] });
    // てがみ is three morae.
    const hints = wrapper
      .find('[data-testid="word-pitch-hints"]')
      .findAll("li")
      .map((li) => li.text());

    expect(hints).toEqual(
      [0, 2].map((accent) => PITCH_TYPES[pitchType(3, accent)].hint),
    );
    expect(
      wrapper.find('[data-testid="word-pitch-hints"]').findAll("[title]"),
    ).toHaveLength(0);
    expect(
      wrapper.find('[data-testid="word-pitch"]').findAll("[title]"),
    ).toHaveLength(0);
  });

  it("keeps the English name of a kanji link out of its Japanese text", () => {
    const wrapper = render();
    const link = wrapper.find('[data-testid="word-kanji"] a');

    expect(link.attributes("lang")).toBeUndefined();
    expect(link.find('span[lang="ja"]').text()).toBe("手");
  });
});
