import { describe, it, expect, vi, afterEach } from "vitest";
import { useCharmSwing } from "../../app/composables/useCharmSwing";

const mouse = { pointerType: "mouse" } as PointerEvent;
const touch = { pointerType: "touch" } as PointerEvent;

describe("the swing of a hanging charm", () => {
  afterEach(() => vi.useRealTimers());

  it("swings once for a mouse, then rests until the cooldown has passed", () => {
    vi.useFakeTimers();
    const { swinging, swing, settle } = useCharmSwing(() => false);
    swing(mouse);
    expect(swinging.value).toBe(true);
    settle();
    swing(mouse);
    expect(swinging.value).toBe(false);
    vi.advanceTimersByTime(7000);
    swing(mouse);
    expect(swinging.value).toBe(true);
  });

  it("never swings for a touch or a still charm", () => {
    const touched = useCharmSwing(() => false);
    touched.swing(touch);
    expect(touched.swinging.value).toBe(false);
    const still = useCharmSwing(() => true);
    still.swing(mouse);
    expect(still.swinging.value).toBe(false);
  });
});
