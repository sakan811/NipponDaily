import { describe, it, expect, beforeEach, vi } from "vitest";
import { nextTick, reactive } from "vue";
import { mount } from "@vue/test-utils";
import { useRoute } from "#app";
import LearnPage from "~/app/pages/learn.vue";
import { kanaCards } from "~/app/data/kana-guide";

let route = reactive({
  path: "/learn",
  query: {} as Record<string, string>,
});
const open = (query: Record<string, string> = {}) => {
  route = reactive({ path: "/learn", query: { view: "kana", ...query } });
  vi.mocked(useRoute).mockReturnValue(route as any);
  const wrapper = mount(LearnPage);
  const at = (id: string) => `[data-testid="${id}"]`;
  return {
    find: (id: string) => wrapper.find(at(id)),
    all: (id: string) => wrapper.findAll(at(id)),
  };
};

describe("Kana cards (/learn?view=kana)", () => {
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

  it("folds the card options behind a button that names the choice", async () => {
    const { find } = open();
    const toggle = find("learn-options");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(find("learn-options-chosen").text()).toBe("Kana → sound, Choose");
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    await find("learn-mode-sound").trigger("click");
    await find("learn-style-flip").trigger("click");
    expect(find("learn-options-chosen").text()).toBe("Sound → kana, Flip");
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
    route.query = { view: "kana", script: "katakana" };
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

  it("offers sounds to choose from, all of the card's own script", async () => {
    const { find, all } = open({ script: "katakana" });
    await find("learn-mode-sound").trigger("click");
    expect(find("quiz-right").text()).toBe("ア");
    const offered = all("quiz-wrong").map((c) => c.text());
    expect(offered).toHaveLength(3);
    const katakana = kanaCards("katakana").map((c) => c.kana);
    for (const kana of offered) expect(katakana).toContain(kana);
    await find("quiz-right").trigger("click");
    expect(find("quiz-verdict").text()).toBe("Right.");
    expect(find("learn-answer").exists()).toBe(true);
    await find("learn-next").trigger("click");
    expect(find("quiz-verdict").text()).toBe("");
  });

  it("takes a typed sound, and keeps the style for the next deck", async () => {
    const { find } = open();
    await find("learn-style-type").trigger("click");
    await find("quiz-typed").setValue(" A ");
    await find("quiz-check").trigger("submit");
    expect(find("quiz-verdict").text()).toBe("Right.");
    await find("learn-next").trigger("click");
    await find("quiz-typed").setValue("a");
    await find("quiz-check").trigger("submit");
    expect(find("quiz-verdict").text()).toBe("Not this time.");
    expect(open().find("learn-style-type").attributes("aria-pressed")).toBe(
      "true",
    );
  });
});
