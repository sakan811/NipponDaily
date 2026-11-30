import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import SoundAlikes from "~/app/components/SoundAlikes.vue";
import { PITCH_TYPES, pitchTypesOf } from "~/app/utils/pitch";

const entry = {
  date: "2026-10-03",
  term: "橋",
  kana: "はし",
  meaning: "bridge",
  pitch: [2],
};

const words = [
  {
    date: "2026-05-01",
    term: "箸",
    kana: "はし",
    meaning: "chopsticks",
    pitch: [1],
  },
];

const render = () => mount(SoundAlikes, { props: { entry, words } });

describe("SoundAlikes", () => {
  it("gives one hint per accent, as text under each row", () => {
    const wrapper = render();
    const hints = wrapper.findAll('[data-testid="sound-alike-hint"]');
    const expected = [
      ...pitchTypesOf(entry.kana, entry.pitch),
      ...pitchTypesOf(words[0]!.kana, words[0]!.pitch),
    ].map((type) => PITCH_TYPES[type].hint);

    expect(hints).toHaveLength(expected.length);
    expect(hints.map((h) => h.text())).toEqual(expected);
  });

  it("shows each accent without a tooltip", () => {
    const wrapper = render();
    const accents = wrapper.findAll('[data-testid="sound-alike-accent"]');

    expect(accents).toHaveLength(2);
    for (const accent of accents) {
      expect(accent.attributes("title")).toBeUndefined();
    }
  });
});
