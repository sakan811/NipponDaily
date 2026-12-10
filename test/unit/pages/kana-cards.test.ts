import { describe, it, expect, beforeEach, vi } from "vitest";
import { nextTick, reactive } from "vue";
import { mount } from "@vue/test-utils";
import { useRoute } from "#app";
import KanaCardsPage from "~/app/pages/kana/cards.vue";
import { kanaCards } from "~/app/data/kana-guide";

let route = reactive({
  path: "/kana/cards",
  query: {} as Record<string, string>,
});
const open = (query: Record<string, string> = {}) => {
  route = reactive({ path: "/kana/cards", query });
  vi.mocked(useRoute).mockReturnValue(route as any);
  const wrapper = mount(KanaCardsPage);
  return { find: (id: string) => wrapper.find(`[data-testid="${id}"]`) };
};

describe("Kana cards (/kana/cards)", () => {
  beforeEach(() => (global as any).clearStates());

  it("shows a kana face down, then its sound and mnemonic", async () => {
    const { find } = open();
    const [first] = kanaCards();
    expect(find("learn-prompt").text()).toBe(first!.kana);
    expect(find("learn-prompt").attributes("lang")).toBe("ja");
    expect(find("learn-answer").exists()).toBe(false);

    await find("learn-reveal").trigger("click");
    expect(find("kana-answer").text()).toBe(first!.romaji);
    expect(find("learn-answer").text()).toContain(first!.mnemonic);
  });

  it("asks for the kana of a sound, naming the script", async () => {
    const { find } = open({ script: "katakana" });
    await find("learn-mode-sound").trigger("click");
    expect(find("learn-prompt").text()).toBe("a");
    expect(find("learn-card").text()).toContain("Which katakana?");
    await find("learn-reveal").trigger("click");
    expect(find("kana-answer").text()).toBe("ア");
  });

  it("deals the script in the address, and both for anything else", async () => {
    const { find } = open({ script: "nonsense" });
    expect(find("learn-position").text()).toBe(
      `Card 1 of ${kanaCards().length}`,
    );
    await find("learn-next").trigger("click");
    route.query = { script: "katakana" };
    await nextTick();
    expect(find("learn-position").text()).toBe(
      `Card 1 of ${kanaCards("katakana").length}`,
    );
    expect(find("learn-prompt").text()).toBe("ア");
  });

  it("says when the deck has reached its last card", async () => {
    const { find } = open();
    expect(find("learn-end").exists()).toBe(false);
    await find("learn-prev").trigger("click");
    expect(find("learn-end").text()).toContain("last card");
    expect(find("learn-status").text()).toContain("Last card");
    await find("learn-next").trigger("click");
    expect(find("learn-end").exists()).toBe(false);
  });
});
