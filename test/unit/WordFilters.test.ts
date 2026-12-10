import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import WordFilters from "~/app/components/WordFilters.vue";
import { WORD_PROCESSES } from "~~/shared/word-labels";
import type { ExploreFacets, ExploreFilters } from "~~/types/index";

const facets: ExploreFacets = {
  level: [{ value: "N5", count: 4 }],
  stratum: [{ value: "wago", count: 3 }],
  process: [
    { value: "compound", count: 5 },
    { value: "ateji", count: 0 },
  ],
  pos: [{ value: "noun", count: 2 }],
  frequency: [],
  pitch: [],
};

const mountFilters = (modelValue: ExploreFilters = {}) =>
  mount(WordFilters, {
    props: { modelValue, facets, startOpen: true },
  });

describe("WordFilters", () => {
  it("shows the explanation of a picked option as text under its group", () => {
    const wrapper = mountFilters({ process: ["compound"] });

    const explain = wrapper.find('[data-testid="facet-explain-process"]');
    expect(explain.exists()).toBe(true);
    expect(explain.text()).toContain(WORD_PROCESSES.compound.label);
    expect(explain.text()).toContain(WORD_PROCESSES.compound.description);
  });

  it("keeps the reason for a disabled option visible as text too", () => {
    const wrapper = mountFilters();

    const explain = wrapper.find('[data-testid="facet-explain-process"]');
    expect(explain.text()).toContain(WORD_PROCESSES.ateji.description);
  });

  it("shows no explanation for an option that is neither picked nor disabled", () => {
    const wrapper = mountFilters();

    expect(
      wrapper.find('[data-testid="facet-explain-process"]').text(),
    ).not.toContain(WORD_PROCESSES.compound.description);
  });

  it("puts no option explanation in a hover-only title", () => {
    const wrapper = mountFilters({ process: ["compound"] });

    wrapper
      .findAll('[data-testid="facet-process"] button')
      .forEach((button) => expect(button.attributes("title")).toBeUndefined());
  });

  it("reads each count as words, and styles it with utilities so dark mode applies", () => {
    const wrapper = mountFilters();
    const count = wrapper.find('[data-testid="facet-process"] button span');
    expect(wrapper.find('[data-testid="facet-process"] button').text()).toMatch(
      /\d+ words$/,
    );
    expect(wrapper.find('[data-testid="facet-level"] button').text()).toMatch(
      /4 words$/,
    );
    expect(count.exists()).toBe(true);
    expect(
      wrapper.find('[data-testid="facet-process"] .tabular-nums').classes(),
    ).toContain("dark:text-stone-400");
  });

  it("puts each group's panel directly after its own button", () => {
    const wrapper = mountFilters();
    const row = wrapper.find('[data-testid="facet-tabs"]').element;
    const kids = [...row.children];
    const tab = kids.findIndex(
      (el) => el.getAttribute("data-testid") === "facet-tab-process",
    );
    expect(kids[tab + 1]!.id).toBe("facet-panel-process");
  });

  it("closes the open group on Escape and returns focus to its button", async () => {
    const wrapper = mount(WordFilters, {
      props: { modelValue: {}, facets, startOpen: true },
      attachTo: document.body,
    });
    const tab = wrapper.find('[data-testid="facet-tab-process"]');
    await tab.trigger("click");
    expect(tab.attributes("aria-expanded")).toBe("true");

    await wrapper
      .find('[data-testid="facet-process"] button')
      .trigger("keydown", { key: "Escape" });
    await wrapper.vm.$nextTick();
    expect(tab.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(tab.element);
    wrapper.unmount();
  });

  it("shows each active filter as a chip, and offers best match only with text", () => {
    const wrapper = mountFilters({ q: "water", level: ["N5"] });
    const chips = wrapper.find('[data-testid="active-filters"]');
    expect(chips.text()).toContain("“water”");
    expect(chips.text()).toContain("N5");
    expect(
      wrapper
        .findAll('[data-testid="explore-sort"] option')
        .map((o) => o.text()),
    ).toContain("Best match");
    const plain = mountFilters({ level: ["N5"] });
    expect(
      plain.findAll('[data-testid="explore-sort"] option').map((o) => o.text()),
    ).not.toContain("Best match");
  });

  it("moves focus to the search after Clear filters", async () => {
    const wrapper = mount(WordFilters, {
      props: { modelValue: { q: "water" }, facets },
      attachTo: document.body,
    });
    await wrapper.find('[data-testid="explore-clear"]').trigger("click");
    await wrapper.vm.$nextTick();
    expect(document.activeElement?.id).toBe("word-filter-q");
    wrapper.unmount();
  });
});
