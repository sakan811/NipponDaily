import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mount } from "@vue/test-utils";
import ErrorPage from "~/app/error.vue";
import ErrorBody from "~/app/components/ErrorBody.vue";
import { NOT_FOUND_COPY } from "~~/shared/error-copy";
import { useSeoMeta } from "#app";

vi.mock("#app", () => ({ clearError: vi.fn(), useSeoMeta: vi.fn() }));

const mountError = (error: object) =>
  mount(ErrorPage, {
    props: { error },
    global: {
      stubs: {
        ErrorBody,
        UApp: { template: "<div><slot /></div>" },
        AppShell: { template: "<div><slot /></div>" },
        UButton: {
          props: ["label"],
          template: "<button>{{ label }}</button>",
        },
      },
    },
  });

describe("error.vue", () => {
  it("keeps the real status and hides the error's details", () => {
    const w = mountError({
      statusCode: 503,
      message: "secret stack detail",
      stack: "at /srv/x.js",
    });
    expect(w.find("h1").text()).toBe("Something went wrong");
    expect(w.find("p[aria-hidden]").text()).toBe("503");
    expect(w.text()).not.toContain("secret");
    expect(w.text()).not.toContain("/srv");
    expect(w.text()).toContain("Try again");
    expect(w.text()).toContain("Today's word");
  });

  it("calls a 404 what it is, with no retry, and titles it so", () => {
    const w = mountError({ statusCode: 404 });
    expect(w.find("h1").text()).toBe("Nothing at this address");
    expect(w.text()).not.toContain("Try again");
    expect(w.text()).toContain("Today's word");
    const title = vi.mocked(useSeoMeta).mock.calls.at(-1)?.[0]
      .title as () => string;
    expect(title()).toBe("Page not found");
  });
});

describe("ErrorBody", () => {
  const mountBody = (sample: boolean) =>
    mount(ErrorBody, {
      props: { status: 404, copy: NOT_FOUND_COPY, sample },
    });

  it("is a charm hung from its cord", () => {
    const card = mountBody(false).get(".charm--featured");
    expect(card.find(".charm-cord").exists()).toBe(true);
    expect(card.get("h1").text()).toBe(NOT_FOUND_COPY.heading);
  });

  it("adds no heading as a sample inside another page", () => {
    const w = mountBody(true);
    expect(w.find("h1").exists()).toBe(false);
    expect(w.text()).toContain(NOT_FOUND_COPY.heading);
  });
});

describe("global reduced-motion guard", () => {
  it("neutralises transitions, animations, scroll and hover lift", () => {
    const css = readFileSync("app/assets/css/tailwind.css", "utf8");
    const block = css.slice(css.lastIndexOf("@media (prefers-reduced-motion"));
    for (const needle of [
      "transition-duration",
      "animation-duration",
      "scroll-behavior: auto",
      ".u-button:hover",
      ".today-card:hover",
      "translate: none",
    ])
      expect(block).toContain(needle);
  });
});
