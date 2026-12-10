import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import SearchField from "~/app/components/SearchField.vue";

const mountField = () =>
  mount(SearchField, {
    props: { modelValue: "", id: "q", label: "Search", placeholder: "Word" },
  });

describe("SearchField", () => {
  it("passes typed text on", async () => {
    const wrapper = mountField();
    await wrapper.find("input").setValue("water");
    expect(wrapper.emitted("update:modelValue")).toEqual([["water"]]);
  });

  it("says nothing while an input method is composing, and passes the text on when it ends", async () => {
    const wrapper = mountField();
    const input = wrapper.find("input");
    await input.trigger("compositionstart");
    (input.element as HTMLInputElement).value = "み";
    await input.trigger("input");
    (input.element as HTMLInputElement).value = "みず";
    await input.trigger("input");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();

    await input.trigger("compositionend");
    expect(wrapper.emitted("update:modelValue")).toEqual([["みず"]]);

    // Typing after the composition is searched as usual.
    await input.setValue("みずう");
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["みずう"]);
  });

  it("has a placeholder dark enough to read in both colour modes", () => {
    const cls = mountField().find("input").classes();
    expect(cls).toContain("placeholder:text-stone-600");
    expect(cls).toContain("dark:placeholder:text-stone-400");
  });
});
