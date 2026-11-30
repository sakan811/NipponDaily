import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PageHero from "~/app/components/PageHero.vue";

describe("PageHero Component", () => {
  it("renders the kicker, the title as the h1 and the lede in the slot", () => {
    const wrapper = mount(PageHero, {
      props: { kicker: "Explore", title: "Find words by how they're built" },
      slots: { default: "Search every word that has opened." },
    });

    expect(wrapper.find("p.kicker").text()).toBe("Explore");
    expect(wrapper.find("h1").text()).toBe("Find words by how they're built");
    expect(wrapper.find(".rule-double").exists()).toBe(true);
    expect(wrapper.find("p.font-body-serif").text()).toBe(
      "Search every word that has opened.",
    );
  });

  it("passes the testid to its root when one is given", () => {
    const wrapper = mount(PageHero, {
      props: { kicker: "Kana", title: "Hiragana & Katakana", testid: "hero" },
    });

    expect(wrapper.attributes("data-testid")).toBe("hero");
    expect(wrapper.find("h1").text()).toBe("Hiragana & Katakana");
  });

  it("sets no testid when none is given", () => {
    const wrapper = mount(PageHero, {
      props: { kicker: "Patterns", title: "What the vocabulary is made of" },
    });

    expect(wrapper.attributes("data-testid")).toBeUndefined();
  });
});
