// The fixed-timestep loop from games/_kit/loop.js, replayed over a list of display-frame timestamps. Pure and
// deterministic: the same frame times always give the same steps, accumulator and interpolation alpha.

export const STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 5;
export const MAX_DT = 0.25;
export const PAUSED_RENDER_MS = 200;

/** The demo ball: moves at a constant speed and bounces between 0 and 1 (one sim step = 1/60 s). */
export const BALL_SPEED = 1.4; // track widths per second

export type Frame = {
  /** Display-frame time, ms. */
  now: number;
  /** Seconds added to the accumulator this frame (0 while paused). */
  dt: number;
  /** dt before the 0.25 s cap. */
  rawDt: number;
  paused: boolean;
  /** Fixed steps run in this frame. */
  steps: number;
  /** Indexes (1-based count) of the sim steps run in this frame. */
  stepIds: number[];
  accBefore: number;
  accAfter: number;
  /** True when 5 steps weren't enough and the backlog was dropped. */
  dropped: boolean;
  /** Whether this frame drew at all (paused frames redraw at most every 200 ms). */
  rendered: boolean;
  /** accAfter / STEP, clamped to 0..1: how far between the last two sim states the picture is drawn. */
  alpha: number;
  /** Sim steps run so far. */
  simSteps: number;
  /** Ball position after the previous and the latest sim step (0..1). */
  prevX: number;
  currX: number;
  /** Where the ball is drawn with interpolation, and without. */
  drawnX: number;
  rawX: number;
};

/** Ball position after `n` sim steps: constant speed, bouncing between the walls. */
export function ballAt(n: number): number {
  const d = (n * STEP * BALL_SPEED) % 2;
  return d <= 1 ? d : 2 - d;
}

/**
 * Replays loop.js's `frame(now)` for each timestamp. `paused(now)` says whether the game was paused at that
 * frame. Mirrors the original exactly: dt from the previous frame (0 on the first), capped at 0.25 s; steps
 * while acc >= STEP - 1e-9, at most 5, then the backlog is cut to one step; paused frames add nothing and
 * redraw at most every 200 ms.
 */
export function simulate(frameTimes: number[], paused: (now: number) => boolean = () => false): Frame[] {
  const out: Frame[] = [];
  let last: number | null = null;
  let acc = 0;
  let sim = 0;
  let pausedDrawAt: number | null = null;
  for (const now of frameTimes) {
    const rawDt = last === null ? 0 : (now - last) / 1000;
    const dt = Math.min(MAX_DT, rawDt);
    last = now;
    const isPaused = paused(now);
    const accBefore = acc;
    const stepIds: number[] = [];
    let dropped = false;
    let rendered = true;
    if (isPaused) {
      if (pausedDrawAt !== null && now - pausedDrawAt < PAUSED_RENDER_MS) rendered = false;
      else pausedDrawAt = now;
    } else {
      pausedDrawAt = null;
      acc += dt;
      let n = 0;
      while (acc >= STEP - 1e-9 && n < MAX_STEPS_PER_FRAME) {
        sim++;
        stepIds.push(sim);
        acc -= STEP;
        n++;
      }
      if (n === MAX_STEPS_PER_FRAME && acc >= STEP - 1e-9) dropped = true;
      if (n === MAX_STEPS_PER_FRAME) acc = Math.min(acc, STEP);
    }
    const alpha = Math.max(0, Math.min(1, acc / STEP));
    const prevX = ballAt(Math.max(0, sim - 1));
    const currX = ballAt(sim);
    out.push({
      now,
      dt: isPaused ? 0 : dt,
      rawDt,
      paused: isPaused,
      steps: stepIds.length,
      stepIds,
      accBefore,
      accAfter: acc,
      dropped,
      rendered,
      alpha,
      simSteps: sim,
      prevX,
      currX,
      drawnX: prevX + (currX - prevX) * alpha,
      rawX: currX,
    });
  }
  return out;
}

export type Scenario = { hz: 30 | 60 | 144; spike: boolean; pause: boolean };

/** How long the demo runs, ms (before any spike). */
export const DURATION_MS = 300;
export const SPIKE_AT_MS = 100;
export const SPIKE_MS = 320;
export const PAUSE_FROM_MS = 120;
export const PAUSE_TO_MS = 260;

/** Display-frame timestamps for a refresh rate, optionally with one frame that takes 320 ms (a stall). */
export function frameTimes({ hz, spike }: Pick<Scenario, "hz" | "spike">): number[] {
  const period = 1000 / hz;
  const out: number[] = [];
  for (let i = 0; i * period <= DURATION_MS + 1e-9; i++) {
    const t = i * period;
    out.push(spike && t >= SPIKE_AT_MS ? t + SPIKE_MS : t);
  }
  return out;
}

export function scenario(s: Scenario): Frame[] {
  const times = frameTimes(s);
  return simulate(times, (now) => s.pause && now >= PAUSE_FROM_MS && now < PAUSE_TO_MS);
}

/** Plain-words description of one frame, for the caption. */
export function describe(f: Frame, index: number): string {
  const ms = (x: number) => `${(x * 1000).toFixed(1)} ms`;
  if (index === 0) return "First frame: there is no previous frame, so dt is 0 and nothing steps yet. The ball is drawn at its start.";
  if (f.paused)
    return f.rendered
      ? `Paused: nothing is added to the accumulator, so the game stands still. This frame redraws the frozen picture (at most every 200 ms).`
      : `Paused: no steps and no redraw. The last redraw was under 200 ms ago, so this frame costs almost nothing.`;
  const capped = f.rawDt > MAX_DT ? ` The frame took ${ms(f.rawDt)}, capped to 250 ms.` : "";
  if (f.dropped)
    return `A stall.${capped} The loop runs the 5-step maximum and drops the rest of the backlog instead of spiralling: the game skips a little time rather than freezing.`;
  const steps = f.steps === 0 ? "No step this frame: the accumulator is still below one step (16.7 ms)." : `${f.steps} fixed step${f.steps > 1 ? "s" : ""} of 16.7 ms.`;
  return `${ms(f.dt)} since the last frame.${capped} ${steps} ${ms(Math.max(0, f.accAfter))} stays in the accumulator, so the ball is drawn ${Math.round(f.alpha * 100)}% of the way from the previous sim state to the latest.`;
}
