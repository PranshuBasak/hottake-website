import { describe as group, expect, it } from "vitest";
import { ballAt, describe, frameTimes, MAX_STEPS_PER_FRAME, scenario, simulate, STEP } from "./fixed-timestep";

group("fixed timestep (games/_kit/loop.js)", () => {
  it("at 60 Hz runs one step per frame after the first", () => {
    const f = scenario({ hz: 60, spike: false, pause: false });
    expect(f[0].steps).toBe(0);
    expect(f.slice(1).every((x) => x.steps === 1)).toBe(true);
    expect(f.at(-1)!.simSteps).toBe(f.length - 1);
  });

  it("at 30 Hz runs two steps per frame; at 144 Hz most frames run none", () => {
    const f30 = scenario({ hz: 30, spike: false, pause: false });
    expect(f30.slice(1).every((x) => x.steps === 2)).toBe(true);
    const f144 = scenario({ hz: 144, spike: false, pause: false });
    const zero = f144.filter((x) => x.steps === 0).length;
    expect(zero).toBeGreaterThan(f144.length / 2);
    expect(f144.every((x) => x.steps <= 1)).toBe(true);
  });

  it("sim time tracks wall time whatever the refresh rate", () => {
    for (const hz of [30, 60, 144] as const) {
      const f = scenario({ hz, spike: false, pause: false });
      const last = f.at(-1)!;
      const simMs = last.simSteps * STEP * 1000 + last.accAfter * 1000;
      expect(Math.abs(simMs - last.now)).toBeLessThan(1);
    }
  });

  it("caps dt at 0.25 s and drops the backlog after 5 steps", () => {
    const f = scenario({ hz: 60, spike: true, pause: false });
    const stall = f.find((x) => x.rawDt > 0.3)!;
    expect(stall.dt).toBe(0.25);
    expect(stall.steps).toBe(MAX_STEPS_PER_FRAME);
    expect(stall.dropped).toBe(true);
    expect(stall.accAfter).toBeLessThanOrEqual(STEP + 1e-9);
  });

  it("while paused adds nothing and redraws at most every 200 ms", () => {
    const f = scenario({ hz: 60, spike: false, pause: true });
    const paused = f.filter((x) => x.paused);
    expect(paused.length).toBeGreaterThan(5);
    expect(paused.every((x) => x.steps === 0 && x.dt === 0)).toBe(true);
    const drawn = paused.filter((x) => x.rendered).map((x) => x.now);
    expect(drawn.length).toBe(1);
    for (let i = 1; i < drawn.length; i++) expect(drawn[i] - drawn[i - 1]).toBeGreaterThanOrEqual(200);
    // Accumulator is untouched across the pause.
    const before = f[f.indexOf(paused[0]) - 1];
    expect(paused[0].accAfter).toBe(before.accAfter);
  });

  it("interpolates between the last two sim states by alpha", () => {
    const f = simulate([0, 10, 20, 30, 40]);
    for (const x of f) {
      expect(x.alpha).toBeGreaterThanOrEqual(0);
      expect(x.alpha).toBeLessThanOrEqual(1);
      expect(x.drawnX).toBeCloseTo(x.prevX + (x.currX - x.prevX) * x.alpha, 12);
    }
  });

  it("the ball bounces between 0 and 1", () => {
    for (let n = 0; n < 500; n++) {
      expect(ballAt(n)).toBeGreaterThanOrEqual(0);
      expect(ballAt(n)).toBeLessThanOrEqual(1);
    }
  });

  it("frame times are deterministic and the spike shifts later frames", () => {
    expect(frameTimes({ hz: 60, spike: false })).toEqual(frameTimes({ hz: 60, spike: false }));
    const a = frameTimes({ hz: 30, spike: false });
    const b = frameTimes({ hz: 30, spike: true });
    expect(b.length).toBe(a.length);
    expect(b.at(-1)! - a.at(-1)!).toBeCloseTo(320, 6);
  });

  it("describes every frame in words", () => {
    const f = scenario({ hz: 60, spike: true, pause: true });
    f.forEach((x, i) => expect(describe(x, i).length).toBeGreaterThan(20));
  });
});
