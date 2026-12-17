import { ref } from "vue";

/** Quiet time after a swing before the same charm may swing again. */
const SWING_COOLDOWN_MS = 6000;

/**
 * The swing a hanging charm (omamori or ema) gives when the pointer first
 * arrives. One implementation for both: it never fires on focus (so tapping or
 * tabbing to a control inside the charm leaves it still), only for a pointer
 * that can hover, only after a cooldown, and never for a `still` charm that
 * holds controls the reader is working.
 */
export function useCharmSwing(isStill: () => boolean) {
  const swinging = ref(false);
  let lastEnd = Number.NEGATIVE_INFINITY;

  function swing(event: PointerEvent | MouseEvent): void {
    if (isStill() || swinging.value) return;
    if (
      "pointerType" in event &&
      event.pointerType !== "" &&
      event.pointerType !== "mouse"
    )
      return;
    if (Date.now() - lastEnd < SWING_COOLDOWN_MS) return;
    swinging.value = true;
  }

  function settle(): void {
    swinging.value = false;
    lastEnd = Date.now();
  }

  return { swinging, swing, settle };
}
