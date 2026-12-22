import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import OmamoriCharm from "~/app/components/OmamoriCharm.vue";
import EmaPlaque from "~/app/components/EmaPlaque.vue";

describe("OmamoriCharm", () => {
  it("renders slot content inside the charm face with its cord", () => {
    const wrapper = mount(OmamoriCharm, {
      props: { mark: "学", size: "sm", index: 3 },
      slots: { default: "<p>あ</p>" },
    });

    expect(wrapper.find(".omamori__face").classes()).toContain("charm--tile");
    expect(wrapper.find(".charm-cord").exists()).toBe(true);
    expect(wrapper.find(".omamori__face").text()).toContain("あ");
    expect(wrapper.find(".omamori__mark").text()).toBe("学");
    expect(wrapper.attributes("style")).toContain("--charm-i: 3");
  });

  it("swings once on hover and settles after the animation ends", async () => {
    const wrapper = mount(OmamoriCharm);
    const swing = wrapper.find(".omamori__swing");

    await wrapper.trigger("mouseenter");
    expect(swing.classes()).toContain("is-swinging");

    await swing.trigger("animationend");
    expect(swing.classes()).not.toContain("is-swinging");
  });

  it("sways continuously when idle", () => {
    const wrapper = mount(OmamoriCharm, { props: { idle: true } });
    expect(wrapper.classes()).toContain("omamori--idle");
  });
});

describe("a still OmamoriCharm", () => {
  it("does not swing on hover", async () => {
    const wrapper = mount(OmamoriCharm, { props: { still: true } });
    await wrapper.trigger("mouseenter");
    expect(wrapper.find(".omamori__swing").classes()).not.toContain(
      "is-swinging",
    );
  });
});

describe("EmaPlaque", () => {
  it("swings on hover, never on focus, and settles after the animation ends", async () => {
    const wrapper = mount(EmaPlaque, { props: { shake: true } });
    const swing = wrapper.find(".ema__swing");

    expect(wrapper.classes()).toContain("ema--shake");
    await wrapper.trigger("focusin");
    expect(swing.classes()).not.toContain("is-swinging");
    await wrapper.trigger("mouseenter");
    expect(swing.classes()).toContain("is-swinging");

    await swing.trigger("animationend");
    expect(swing.classes()).not.toContain("is-swinging");
  });

  it("renders content on the board and a stamp slot", () => {
    const wrapper = mount(EmaPlaque, {
      slots: { default: "<p>水</p>", stamp: "<span class='stamp'>印</span>" },
    });

    expect(wrapper.find(".ema__board").text()).toContain("水");
    expect(wrapper.find(".ema__cord").exists()).toBe(true);
    expect(wrapper.find(".stamp").exists()).toBe(true);
  });

  it("shakes when asked to", () => {
    const wrapper = mount(EmaPlaque, { props: { shake: true } });
    expect(wrapper.classes()).toContain("ema--shake");
  });
});
