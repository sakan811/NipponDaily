import { describe, expect, it } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import KanaStrokes from "~/app/components/KanaStrokes.vue";
import KanjiStrokes from "~/app/components/KanjiStrokes.vue";
import reference from "~~/data/reference/kana-strokes.json";

const open = async (kana: string) => {
  const wrapper = mount(KanaStrokes, { props: { kana } });
  expect(wrapper.findComponent(KanjiStrokes).exists()).toBe(false);
  (wrapper.element as HTMLDetailsElement).open = true;
  await wrapper.trigger("toggle");
  await flushPromises();
  return wrapper;
};

describe("KanaStrokes", () => {
  it("loads a kana's strokes only when its list is opened", async () => {
    const wrapper = await open("あ");
    await expect
      .poll(() => wrapper.findComponent(KanjiStrokes).exists())
      .toBe(true);
    expect(wrapper.findComponent(KanjiStrokes).props("strokes")).toEqual(
      reference.strokes["あ"],
    );
  });

  it("says so when there are none to draw", async () => {
    const wrapper = await open("漢");
    await expect.poll(() => wrapper.text()).toContain("could not be loaded");
  });
});
