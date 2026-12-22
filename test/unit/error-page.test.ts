import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { useSeoMeta } from "#app";
import ErrorRoot from "~/app/error.vue";
import NotFound from "~/app/pages/[...slug].vue";
import UButton from "~/app/components/UButton.vue";
import ErrorCard from "~/app/components/ErrorCard.vue";

const global = {
  stubs: { AppHeader: true, AppFooter: true, UButton, UIcon: true },
};
const SECRET = "ENOENT: /srv/app/data/words/2026.json";
const failure = (statusCode?: number) =>
  ({
    statusCode,
    statusMessage: SECRET,
    message: SECRET,
    data: { error: SECRET },
    stack: `Error: ${SECRET}\n    at render (/srv/app/server.mjs:1:1)`,
  }) as never;

describe("the error page", () => {
  beforeEach(() => {
    vi.stubGlobal("definePageMeta", vi.fn());
    document.documentElement.removeAttribute("data-season");
    vi.mocked(useSeoMeta).mockClear();
  });

  it.each([400, 403, 500, 503])(
    "shows a %i as a charm with a link home and no detail of the error",
    (statusCode) => {
      const wrapper = mount(ErrorRoot, {
        props: { error: failure(statusCode) },
        global,
      });
      const card = wrapper.get(".charm--featured");
      expect(card.find(".charm-cord").exists()).toBe(true);
      expect(card.get("h1").text()).toBe(String(statusCode));
      expect(card.get("h2").text()).toBe("Unable to Load This Page");
      expect(card.get("a").attributes("href")).toBe("/");
      expect(wrapper.html()).not.toContain(SECRET);
      expect(wrapper.html()).not.toContain("server.mjs");
      wrapper.unmount();
    },
  );

  it("reads as the catch-all's page when the error is a 404", () => {
    const root = mount(ErrorRoot, { props: { error: failure(404) }, global });
    const page = mount(NotFound, { global });
    for (const wrapper of [root, page]) {
      expect(wrapper.get("h1").text()).toBe("404");
      expect(wrapper.get("h2").text()).toBe("Page Not Found");
    }
    root.unmount();
  });

  it("falls back to 500 when the error states no status", () => {
    const wrapper = mount(ErrorRoot, {
      props: { error: failure(undefined) },
      global,
    });
    expect(wrapper.get("h1").text()).toBe("500");
    wrapper.unmount();
  });

  it("is not indexed", () => {
    mount(ErrorRoot, { props: { error: failure(500) }, global }).unmount();
    expect(vi.mocked(useSeoMeta).mock.calls[0]![0]).toMatchObject({
      robots: "noindex, nofollow",
    });
  });

  it("shows no heading as a sample inside another page", () => {
    const wrapper = mount(ErrorCard, {
      props: { status: 500, sample: true },
      global,
    });
    expect(wrapper.find("h1, h2").exists()).toBe(false);
    expect(wrapper.text()).toContain("500");
  });
});
