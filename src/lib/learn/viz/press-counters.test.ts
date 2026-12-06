import { describe, expect, it } from "vitest";
import { STORY, apply, initial, pressDelta, run, storyState } from "./press-counters";

describe("pressDelta (InputTracker.read in screen-sdk.js)", () => {
  it("counts across the 255 → 0 wrap", () => {
    expect(pressDelta(2, 254)).toBe(4);
    expect(pressDelta(5, 5)).toBe(0);
    expect(pressDelta(1, 255)).toBe(2);
  });
  it("treats a counter that went backwards as a reset (0, not ~250 presses)", () => {
    expect(pressDelta(3, 10)).toBe(0);
    expect(pressDelta(0, 200)).toBe(56); // 56 forward steps is still plausible
    expect(pressDelta(0, 100)).toBe(0); // 156 forward steps: more than 128, treated as a reset
  });
});

describe("counter reader vs flag reader", () => {
  it("a tap between ticks is counted by the counter, missed by the flag", () => {
    const s = run(["tap", "send", "tick"], initial(10));
    expect(s.byCounter).toBe(1);
    expect(s.byFlag).toBe(0);
  });

  it("a lost packet loses nothing: the next packet carries the count", () => {
    const s = run(["tap", "lose", "send", "tap", "send", "tick"], initial(0));
    expect(s.wire.c).toBe(2);
    expect(s.byCounter).toBe(2);
  });

  it("a long hold counts once in both readers", () => {
    const s = run(["hold", "send", "tick", "send", "tick", "release", "send", "tick"], initial(0));
    expect(s.byCounter).toBe(1);
    expect(s.byFlag).toBe(1);
    expect(s.taps).toBe(1);
  });

  it("hold twice is one press; release when up does nothing", () => {
    const s = initial(0);
    expect(apply(apply(s, "hold"), "hold").counter).toBe(1);
    expect(apply(s, "release")).toBe(s);
  });

  it("the story ends with 4 presses made, 4 counted, 1 flagged, and wraps past 255", () => {
    const end = storyState(STORY.length - 1);
    expect(end.taps).toBe(4);
    expect(end.byCounter).toBe(4);
    expect(end.byFlag).toBe(1);
    expect(storyState(4).counter).toBe(1);
  });
});
