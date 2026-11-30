import { describe, it, expect } from "vitest";
import { h } from "vue";
import { mount } from "@vue/test-utils";
import GroupedIndex from "~/app/components/GroupedIndex.vue";
import TrendingFallback from "~/app/components/TrendingFallback.vue";

type Item = { text: string; count: number };

const items: Item[] = [
  { text: "後", count: 2 },
  { text: "人", count: 1 },
  { text: "日", count: 3 },
];

const mountIndex = (
  overrides: Partial<{ items: Item[] | null; error: string | null }> = {},
) =>
  mount(GroupedIndex, {
    props: {
      kicker: "The Parts",
      title: "Words are built from the same pieces",
      errorTitle: "Unable to Load the Parts",
      items,
      itemKey: (item: Item) => item.text,
      loading: false,
      error: null,
      columns: "grid-cols-2 sm:grid-cols-3",
      recurringTitle: "Seen in more than one word",
      recurringEmpty: "No part has turned up twice yet.",
      recurringTestid: "parts-recurring",
      onceTitle: "Seen once so far",
      onceTestid: "parts-once",
      ...overrides,
    },
    slots: {
      lede: "Every part, gathered in one place.",
      recurring: (p: { item: Item }) =>
        h("span", { class: "rec-link" }, `${p.item.text} ${p.item.count}`),
      once: (p: { item: Item }) =>
        h("span", { class: "once-link" }, p.item.text),
      note: "Only some words are broken into parts.",
    },
  });

describe("GroupedIndex Component", () => {
  it("renders the hero with the kicker, title and lede", () => {
    const wrapper = mountIndex();

    expect(wrapper.find("p.kicker").text()).toBe("The Parts");
    expect(wrapper.find("h1").text()).toBe(
      "Words are built from the same pieces",
    );
    expect(wrapper.text()).toContain("Every part, gathered in one place.");
  });

  it("splits the items: more than one word above, one word below", () => {
    const wrapper = mountIndex();

    const recurring = wrapper.findAll('[data-testid="parts-recurring"] li');
    const once = wrapper.findAll('[data-testid="parts-once"] li');

    expect(recurring.map((li) => li.text())).toEqual(["後 2", "日 3"]);
    expect(once.map((li) => li.text())).toEqual(["人"]);
  });

  it("names both sections by their headings", () => {
    const wrapper = mountIndex();

    expect(wrapper.find("#recurring-heading").text()).toBe(
      "Seen in more than one word",
    );
    expect(wrapper.find("#once-heading").text()).toBe("Seen once so far");
    expect(wrapper.find("#once-heading").classes()).toContain("section-title");
  });

  it("shows the note after the sections", () => {
    const wrapper = mountIndex();

    expect(wrapper.text()).toContain("Only some words are broken into parts.");
  });

  it("shows the empty copy when nothing recurs, and leaves the grid out", () => {
    const wrapper = mountIndex({ items: [{ text: "人", count: 1 }] });

    expect(wrapper.find('[data-testid="parts-recurring"]').exists()).toBe(
      false,
    );
    expect(wrapper.text()).toContain("No part has turned up twice yet.");
    expect(wrapper.find('[data-testid="parts-once"]').exists()).toBe(true);
  });

  it("leaves the once section out when every item recurs", () => {
    const wrapper = mountIndex({
      items: [{ text: "日", count: 3 }],
    });

    expect(wrapper.find('[data-testid="parts-once"]').exists()).toBe(false);
    expect(wrapper.find("#once-heading").exists()).toBe(false);
  });

  it("shows the error card with its title and passes retry up", async () => {
    const wrapper = mountIndex({ items: null, error: "Database Timeout" });

    expect(wrapper.findComponent(TrendingFallback).exists()).toBe(true);
    expect(wrapper.text()).toContain("Unable to Load the Parts");
    expect(wrapper.text()).toContain("Database Timeout");
    expect(wrapper.find("#recurring-heading").exists()).toBe(false);

    wrapper.findComponent(TrendingFallback).vm.$emit("retry");
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("shows a skeleton while the index has not arrived", () => {
    const wrapper = mountIndex({ items: null });

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);
    expect(wrapper.find("#recurring-heading").exists()).toBe(false);
  });
});
