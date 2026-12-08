import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import JaText from "../../app/components/JaText.vue";

describe("JaText", () => {
  it("marks each Japanese run and keeps the spaces between runs", () => {
    const wrapper = mount(JaText, { props: { text: "和語 Native Japanese" } });
    expect(wrapper.html()).toContain('<span lang="ja">和語</span>');
    expect(wrapper.text()).toBe("和語 Native Japanese");
  });
});
