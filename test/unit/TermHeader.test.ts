import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import TermHeader from "~/app/components/TermHeader.vue";

describe("TermHeader Component", () => {
  it("renders the kicker, the term as a Japanese h1 and the lines in the slot", () => {
    const wrapper = mount(TermHeader, {
      props: {
        kicker: "A kanji",
        term: "日",
        size: "text-7xl sm:text-8xl",
        testid: "kanji-char",
      },
      slots: { default: "<p>sun, day</p>" },
    });

    expect(wrapper.find("p.kicker").text()).toBe("A kanji");
    const h1 = wrapper.find("h1");
    expect(h1.text()).toBe("日");
    expect(h1.attributes("lang")).toBe("ja");
    expect(h1.attributes("data-testid")).toBe("kanji-char");
    expect(h1.classes()).toContain("text-7xl");
    expect(h1.classes()).toContain("sm:text-8xl");
    expect(wrapper.find("header p:not(.kicker)").text()).toBe("sun, day");
  });
});
