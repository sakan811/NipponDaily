import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import {
  ASK_AGAIN_MS,
  ASK_AGAIN_TIMES,
  useNewDay,
} from "~/app/composables/useNewDay";

const open = (turned: () => void, shown?: () => string) =>
  mount(
    defineComponent({
      setup: () => (useNewDay(turned, shown), () => h("p")),
    }),
  );

describe("a page left open past midnight in Japan", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("asks again when this clock is ahead of the server's", () => {
    vi.setSystemTime(new Date("2026-12-24T14:59:00Z"));
    let day = "2026-12-24";
    let turns = 0;
    const page = open(
      () => {
        // The server is a few seconds behind, so the first answer is old.
        if (++turns === 2) day = "2026-12-25";
      },
      () => day,
    );
    expect(turns).toBe(0);
    vi.advanceTimersByTime(62_000);
    expect(turns).toBe(1);
    vi.advanceTimersByTime(ASK_AGAIN_MS * 10);
    expect(turns).toBe(2);
    page.unmount();
  });

  it("asks at once for a page drawn just before midnight", () => {
    vi.setSystemTime(new Date("2026-12-24T15:00:01Z"));
    const turned = vi.fn();
    const page = open(turned, () => "2026-12-24");
    expect(turned).toHaveBeenCalledTimes(1);
    // A clock that is wrong for good does not ask for ever.
    vi.advanceTimersByTime(ASK_AGAIN_MS * 60);
    expect(turned).toHaveBeenCalledTimes(ASK_AGAIN_TIMES);
    page.unmount();
    vi.advanceTimersByTime(ASK_AGAIN_MS * 60 * 24);
    expect(turned).toHaveBeenCalledTimes(ASK_AGAIN_TIMES);
  });

  it("turns once a day where nothing is fetched", () => {
    vi.setSystemTime(new Date("2026-12-24T14:59:00Z"));
    const turned = vi.fn();
    const page = open(turned);
    vi.advanceTimersByTime(3_600_000);
    expect(turned).toHaveBeenCalledTimes(1);
    page.unmount();
  });
});
