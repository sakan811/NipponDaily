import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import UColorModeButton from "~/app/components/UColorModeButton.vue";
import UButton from "~/app/components/UButton.vue";

const mountButton = () =>
  mount(UColorModeButton, {
    global: { components: { UButton, UIcon: { template: "<i />" } } },
  });

describe("UColorModeButton", () => {
  beforeEach(() => {
    document.documentElement.classList.remove("dark");
    localStorage.clear();
  });

  it("toggles dark mode and persists it", async () => {
    const wrapper = mountButton();
    const button = wrapper.find("button");
    expect(button.attributes("aria-pressed")).toBe("false");

    await button.trigger("click");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("color-theme")).toBe("dark");
    expect(button.attributes("aria-pressed")).toBe("true");

    await button.trigger("click");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("color-theme")).toBe("light");
    expect(button.attributes("aria-pressed")).toBe("false");
  });

  it("still toggles dark mode when localStorage.setItem throws", async () => {
    const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const wrapper = mountButton();
    const button = wrapper.find("button");

    await button.trigger("click");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(button.attributes("aria-pressed")).toBe("true");

    await button.trigger("click");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(button.attributes("aria-pressed")).toBe("false");

    setItem.mockRestore();
  });
});
