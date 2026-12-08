import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import UButton from "~/app/components/UButton.vue";

// The real component, not the global stub the page tests use.
const global = { stubs: { UButton: false } };

describe("UButton", () => {
  it("is pressable and not busy by default", async () => {
    const wrapper = mount(UButton, { global, slots: { default: "Go" } });
    const button = wrapper.find("button");
    expect(button.attributes("disabled")).toBeUndefined();
    expect(button.attributes("aria-busy")).toBeUndefined();
    await button.trigger("click");
    expect(wrapper.emitted("click")).toHaveLength(1);
  });

  it("while loading, shows a spinner, says it is busy and cannot be pressed again", async () => {
    const wrapper = mount(UButton, {
      global,
      props: { loading: true, icon: "i-heroicons-arrow-right" },
      slots: { default: "Show more" },
    });
    const button = wrapper.find("button");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("loading")).toBeUndefined();
    const icons = button.findAll(".u-icon");
    expect(icons.map((i) => i.attributes("name"))).toEqual([
      "i-heroicons-arrow-path",
    ]);
    await button.trigger("click");
    expect(wrapper.emitted("click")).toBeUndefined();
  });
});
