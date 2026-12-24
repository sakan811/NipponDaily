import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import TrendingFallback from "~/app/components/TrendingFallback.vue";

describe("TrendingFallback Component", () => {
  it("renders default error title and fallback message when error prop is null", () => {
    const wrapper = mount(TrendingFallback, {
      props: {
        error: null,
        loading: false,
      },
    });

    expect(wrapper.text()).toContain("Unable to Load This Page");
    expect(wrapper.text()).toContain(
      "Service temporarily unavailable. Please try again.",
    );
  });

  it("renders a custom title and detail when given", () => {
    const wrapper = mount(TrendingFallback, {
      props: {
        error: null,
        title: "Unable to Load Today's Word",
        detail: "The word could not be fetched.",
      },
    });

    expect(wrapper.text()).toContain("Unable to Load Today's Word");
    expect(wrapper.text()).toContain("The word could not be fetched.");
    expect(wrapper.text()).not.toContain("Unable to Load This Page");
  });

  it("renders custom error message when error prop is provided", () => {
    const wrapper = mount(TrendingFallback, {
      props: {
        error: "Database Connection Timeout",
        loading: false,
      },
    });

    expect(wrapper.text()).toContain("Database Connection Timeout");
  });

  it("emits retry event when Try Again button is clicked", async () => {
    const wrapper = mount(TrendingFallback, {
      props: {
        error: "Network Error",
        loading: false,
      },
    });

    const button = wrapper.find("button");
    expect(button.exists()).toBe(true);
    await button.trigger("click");

    expect(wrapper.emitted("retry")).toBeTruthy();
  });

  it("keeps focus on the page when the retry button leaves it", async () => {
    const main = document.body.appendChild(document.createElement("main"));
    main.id = "main";
    main.tabIndex = -1;
    const wrapper = mount(TrendingFallback, {
      props: { error: "Network Error", loading: false },
      attachTo: main,
    });
    await wrapper.find("button").trigger("click");
    wrapper.unmount();
    expect(document.activeElement).toBe(main);
    main.remove();
  });

  it("heads the card with the level it is given", () => {
    const h = (level?: 1 | 2) =>
      mount(TrendingFallback, {
        props: { error: "x", ...(level ? { headingLevel: level } : {}) },
      });

    expect(h().find("h2").exists()).toBe(true);
    expect(h(1).find("h1").exists()).toBe(true);
    expect(h(1).find("h2").exists()).toBe(false);
  });

  it("says a 400/404 is not here, with no retry and links onward", () => {
    const wrapper = mount(TrendingFallback, {
      props: {
        error: "That day hasn't arrived yet.",
        title: "Unable to Load This Word",
        notFound: true,
      },
    });

    expect(wrapper.text()).toContain("Nothing here");
    expect(wrapper.text()).toContain("That day hasn't arrived yet.");
    expect(wrapper.text()).not.toContain("Unable to Load This Word");
    expect(wrapper.text()).not.toContain("usually temporary");
    expect(wrapper.text()).not.toContain("Try Again");
    expect(wrapper.find("button").exists()).toBe(false);
    expect(wrapper.text()).toContain("Today's word");
    expect(wrapper.text()).toContain("Explore the words");
  });
});
