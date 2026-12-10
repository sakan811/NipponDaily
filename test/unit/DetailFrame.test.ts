import { describe, it, expect } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import DetailFrame from "~/app/components/DetailFrame.vue";
import { rememberExplorePath } from "~/app/composables/useExplore";

const frame = (backTo = "/explore") =>
  mount(DetailFrame, {
    props: {
      backTo,
      backLabel: "Explore the words",
      errorTitle: "Unable to load",
      ready: true,
    },
    global: {
      stubs: {
        AppShell: { template: "<div><slot /></div>" },
        PageSkeleton: true,
        TrendingFallback: true,
        UIcon: true,
      },
    },
  });

describe("DetailFrame back link", () => {
  it("leads to plain Explore when the reader did not come from results", async () => {
    const wrapper = frame();
    await flushPromises();
    expect(wrapper.find("a").attributes("href")).toBe("/explore");
  });

  it("leads back to the results a reader came from, once", async () => {
    rememberExplorePath("/explore?level=N5&q=water");
    const wrapper = frame();
    await flushPromises();
    expect(wrapper.find("a").attributes("href")).toBe(
      "/explore?level=N5&q=water",
    );

    // The next page that is not opened from Explore gets the plain address.
    const later = frame();
    await flushPromises();
    expect(later.find("a").attributes("href")).toBe("/explore");
  });

  it("leaves another page's own back link alone", async () => {
    rememberExplorePath("/explore?level=N5");
    const wrapper = frame("/parts");
    await flushPromises();
    expect(wrapper.find("a").attributes("href")).toBe("/parts");
  });
});
