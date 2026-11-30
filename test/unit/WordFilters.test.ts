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
});
