import { describe, it, expect, vi, afterEach } from "vitest";
import { preloadRouteComponents, useRoute } from "#app";
import { flushPromises, mount } from "@vue/test-utils";
import AppHeader from "~/app/components/AppHeader.vue";
import UHeader from "~/app/components/UHeader.vue";
import UButton from "~/app/components/UButton.vue";
import { NAV_SECTIONS, SECTION_PATHS, inSection } from "~~/shared/nav";

const mountHeader = () =>
  mount(AppHeader, {
    global: {
      stubs: { UHeader },
      components: {
        UButton,
        UIcon: { template: "<i />" },
        SeasonButton: { template: "<span />" },
        BgmControl: { template: "<span />" },
        UColorModeButton: { template: "<span />" },
        NuxtLink: { props: ["to"], template: "<a :href='to'><slot /></a>" },
      },
    },
  });

const LINKS = NAV_SECTIONS.map((s) => s.to);

describe("inSection", () => {
  it("holds a section's own page and the pages under it, not a lookalike", () => {
    expect(inSection(SECTION_PATHS.kanji, SECTION_PATHS.kanji)).toBe(true);
    expect(inSection(`${SECTION_PATHS.kanji}/日`, SECTION_PATHS.kanji)).toBe(
      true,
    );
    expect(inSection(`${SECTION_PATHS.kana}`, SECTION_PATHS.kanji)).toBe(false);
    expect(inSection(`${SECTION_PATHS.kanji}x`, SECTION_PATHS.kanji)).toBe(
      false,
    );
  });
});

describe("AppHeader", () => {
  afterEach(() => {
    vi.mocked(useRoute).mockReturnValue({
      path: "/",
      query: {},
      params: {},
    } as any);
  });

  it("has a menu button on small screens that opens every nav link", async () => {
    const wrapper = mountHeader();
    const toggle = wrapper.find('button[aria-label="Open menu"]');
    expect(toggle.exists()).toBe(true);
    expect(wrapper.find('nav[aria-label="Main menu"]').exists()).toBe(false);

    await toggle.trigger("click");

    const links = wrapper
      .findAll('nav[aria-label="Main menu"] a')
      .map((a) => a.attributes("href"));
    expect(links).toEqual(LINKS);
  });

  it("writes the dateline in Japan's date, whatever the reader's clock says", async () => {
    vi.useFakeTimers();
    try {
      // 20:00 on 11 December in New York is 10:00 on 12 December in Japan.
      vi.setSystemTime(new Date("2026-12-12T01:00:00Z"));
      const wrapper = mountHeader();
      await flushPromises();
      expect(wrapper.text()).toContain("Saturday, December 12, 2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("turns the dateline with the day when the tab comes back", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-12T01:00:00Z"));
      const wrapper = mountHeader();
      await flushPromises();
      vi.setSystemTime(new Date("2026-12-12T22:00:00Z"));
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
      expect(wrapper.text()).toContain("Sunday, December 13, 2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("closes the menu on Esc", async () => {
    const wrapper = mountHeader();
    await wrapper.find('button[aria-label="Open menu"]').trigger("click");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(
      wrapper
        .find('button[aria-label="Open menu"]')
        .attributes("aria-expanded"),
    ).toBe("false");
  });

  it("closes the menu on a click elsewhere or when focus moves out of it", async () => {
    const wrapper = mount(
      { components: { AppHeader }, template: "<AppHeader />" },
      {
        attachTo: document.body,
        global: {
          stubs: { UHeader, UButton, UIcon: true, SeasonButton: true },
          components: {
            NuxtLink: { props: ["to"], template: "<a :href='to'><slot /></a>" },
          },
        },
      },
    );
    const outside = document.body.appendChild(document.createElement("button"));
    const openIt = async () => {
      await wrapper.find('button[aria-label="Open menu"]').trigger("click");
      expect(wrapper.find('[data-testid="header-menu"]').exists()).toBe(true);
    };
    const closed = () =>
      wrapper.find('button[aria-label="Open menu"]').exists();

    await openIt();
    outside.click();
    await flushPromises();
    expect(closed()).toBe(true);

    await openIt();
    const link = wrapper.find('[data-testid="header-menu"] a')
      .element as HTMLElement;
    // From one link to the next the menu stays; past the last it closes.
    link.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: link }),
    );
    await flushPromises();
    expect(closed()).toBe(false);
    link.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: outside }),
    );
    await flushPromises();
    expect(closed()).toBe(true);
    outside.remove();
    wrapper.unmount();
  });

  it("keeps the wordmark for readers but hides it where the header is too narrow for it and the icons", () => {
    const wordmark = mountHeader()
      .findAll("span")
      .find((s) => s.text() === "NipponDaily");
    expect(wordmark?.classes()).toContain("@max-[22rem]/header:sr-only");
  });

  it("loads the menu's pages as it opens, before a link is tapped", async () => {
    vi.mocked(preloadRouteComponents).mockClear();
    const wrapper = mountHeader();
    expect(preloadRouteComponents).not.toHaveBeenCalled();
    await wrapper.find('button[aria-label="Open menu"]').trigger("click");

    expect(
      vi.mocked(preloadRouteComponents).mock.calls.map(([to]) => to),
    ).toEqual(LINKS);
  });

  it("closes the menu after a link is chosen", async () => {
    const wrapper = mountHeader();
    await wrapper.find('button[aria-label="Open menu"]').trigger("click");

    await wrapper.find('nav[aria-label="Main menu"] a').trigger("click");

    expect(wrapper.find('button[aria-label="Open menu"]').exists()).toBe(true);
  });

  it("marks the section a reader is in, on its sub-pages too", async () => {
    vi.mocked(useRoute).mockReturnValue({
      path: `${SECTION_PATHS.kanji}/日`,
      query: {},
      params: {},
    } as any);
    const wrapper = mountHeader();
    await wrapper.find('button[aria-label="Open menu"]').trigger("click");

    const marked = (nav: string) =>
      wrapper
        .findAll(`${nav} a`)
        .filter((a) => a.classes().includes("text-primary-600"))
        .map((a) => a.attributes("href"));
    expect(
      wrapper
        .findAll("a[aria-current]")
        .map((a) => [a.attributes("href"), a.attributes("aria-current")]),
    ).toEqual([
      [SECTION_PATHS.kanji, "true"],
      [SECTION_PATHS.kanji, "true"],
    ]);
    expect(marked("nav.hidden")).toEqual([SECTION_PATHS.kanji]);
    expect(marked('nav[aria-label="Main menu"]')).toEqual([
      SECTION_PATHS.kanji,
    ]);
  });

  it("says what each section holds in the phone menu", async () => {
    const wrapper = mountHeader();
    await wrapper.find('button[aria-label="Open menu"]').trigger("click");

    const menu = wrapper.find('nav[aria-label="Main menu"]').text();
    for (const section of NAV_SECTIONS) expect(menu).toContain(section.summary);
  });

  it("keeps the desktop nav in the header with the same links", () => {
    const wrapper = mountHeader();
    const links = wrapper
      .findAll("nav.hidden a")
      .map((a) => a.attributes("href"));
    expect(links).toEqual(LINKS);
  });
});
