"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { describe, scenario, STEP, type Scenario } from "@/lib/learn/viz/fixed-timestep";
import { StepControls, VizButton, VizFrame } from "./frame";

const W = 460;
const PAD = 14;
const TRACK_W = W - PAD * 2;

/** games/_kit/loop.js frame by frame: display frames vs fixed 60 Hz sim steps, the accumulator and interpolation. */
export function FixedTimestep() {
  const [hz, setHz] = useState<Scenario["hz"]>(60);
  const [spike, setSpike] = useState(false);
  const [pause, setPause] = useState(false);
  const [interp, setInterp] = useState(true);
  const [i, setI] = useState(1);
  const reduce = useReducedMotion();
  const frames = useMemo(() => scenario({ hz, spike, pause }), [hz, spike, pause]);
  const idx = Math.min(i, frames.length - 1);
  const f = frames[idx];
  const endMs = frames.at(-1)!.now;
  const x = (ms: number) => PAD + (ms / endMs) * TRACK_W;
  const reset = () => setI(1);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 200, damping: 24 };
  const ballX = PAD + (interp ? f.drawnX : f.rawX) * TRACK_W;

  // Each sim step is drawn under the display frame that ran it (several steps in one frame sit side by side).
  const stepTicks = frames.flatMap((fr, k) => fr.stepIds.map((id, j) => ({ id, frame: k, at: x(fr.now) + (j - (fr.stepIds.length - 1) / 2) * 5.5 })));
  const done = f.simSteps;

  return (
    <VizFrame
      title="Fixed timestep: frames vs sim steps"
      caption={describe(f, idx)}
      controls={
        <>
          <div className="flex w-full flex-wrap items-center gap-2">
            {([30, 60, 144] as const).map((h) => (
              <VizButton
                key={h}
                active={hz === h}
                aria-pressed={hz === h}
                onClick={() => {
                  setHz(h);
                  reset();
                }}
              >
                {h} Hz screen
              </VizButton>
            ))}
            <VizButton
              active={spike}
              aria-pressed={spike}
              onClick={() => {
                setSpike((s) => !s);
                reset();
              }}
            >
              Slow frame
            </VizButton>
            <VizButton
              active={pause}
              aria-pressed={pause}
              onClick={() => {
                setPause((p) => !p);
                reset();
              }}
            >
              Pause mid-way
            </VizButton>
            <VizButton active={interp} aria-pressed={interp} onClick={() => setInterp((v) => !v)}>
              Interpolation {interp ? "on" : "off"}
            </VizButton>
          </div>
          <StepControls index={idx} count={frames.length} onChange={(n) => setI(Math.max(0, Math.min(frames.length - 1, n)))} interval={hz === 144 ? 450 : 900} />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} 212`} className="w-full" role="img" aria-labelledby="ft-t ft-d">
        <title id="ft-t">Display frames and fixed simulation steps on one timeline</title>
        <desc id="ft-d">{`Frame ${idx + 1} of ${frames.length} at ${f.now.toFixed(0)} ms. ${f.steps} steps this frame, ${done} so far. Accumulator ${Math.round(Math.max(0, f.accAfter / STEP) * 100)}% of a step.`}</desc>

        <text x={PAD} y={14} fill="#b5a396" fontSize={10.5}>
          display frames ({hz} Hz){spike ? " · one 320 ms stall" : ""}
        </text>
        <line x1={PAD} y1={34} x2={W - PAD} y2={34} stroke="#3a2e29" />
        {frames.map((fr, k) => (
          <line
            key={k}
            x1={x(fr.now)}
            x2={x(fr.now)}
            y1={k === idx ? 20 : 25}
            y2={43}
            stroke={k === idx ? "#ff6b4f" : fr.paused ? "#5a4a42" : k < idx ? "#ffa94d" : "#3a2e29"}
            strokeWidth={k === idx ? 2.5 : 1.2}
            strokeDasharray={fr.paused ? "2 2" : undefined}
          />
        ))}

        <text x={PAD} y={62} fill="#b5a396" fontSize={10.5}>
          sim steps (16.7 ms of game time each), under the frame that ran them
        </text>
        <line x1={PAD} y1={82} x2={W - PAD} y2={82} stroke="#3a2e29" />
        {stepTicks.map((s) => {
          const now = s.frame === idx;
          const live = s.frame <= idx;
          return (
            <rect
              key={s.id}
              x={Math.max(PAD - 2, Math.min(s.at, W - PAD)) - 2}
              y={now ? 70 : 75}
              width={4}
              height={now ? 22 : 14}
              rx={1.5}
              fill={live ? "#5fd69a" : "#2e2420"}
              opacity={now ? 1 : live ? 0.45 : 1}
            />
          );
        })}

        <text x={PAD} y={112} fill="#b5a396" fontSize={10.5}>
          accumulator after this frame (the bar marks one step)
        </text>
        <rect x={PAD} y={120} width={TRACK_W} height={12} rx={6} fill="#221a17" />
        <motion.rect x={PAD} y={120} height={12} rx={6} fill="#ffa94d" initial={false} animate={{ width: Math.max(0, Math.min(1, f.accAfter / STEP)) * TRACK_W }} transition={spring} />
        <line x1={PAD + TRACK_W} y1={116} x2={PAD + TRACK_W} y2={136} stroke="#f6ece3" strokeDasharray="2 2" />

        <text x={PAD} y={160} fill="#b5a396" fontSize={10.5}>
          the ball: hollow = last two sim states, solid = what is drawn
        </text>
        <line x1={PAD} y1={188} x2={W - PAD} y2={188} stroke="#3a2e29" strokeWidth={2} />
        <circle cx={PAD + f.prevX * TRACK_W} cy={188} r={8} fill="none" stroke="#b5a396" strokeDasharray="2 2" />
        <circle cx={PAD + f.currX * TRACK_W} cy={188} r={8} fill="none" stroke="#b5a396" />
        <motion.circle r={8} cy={188} fill={interp ? "#5fd69a" : "#ff6b4f"} initial={false} animate={{ cx: ballX }} transition={spring} />
      </svg>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {[
          ["dt", f.paused ? "paused" : `${(f.dt * 1000).toFixed(1)} ms${f.rawDt > 0.25 ? " (capped)" : ""}`],
          ["steps this frame", `${f.steps}${f.dropped ? " · backlog dropped" : ""}`],
          ["accumulator", `${Math.max(0, f.accAfter * 1000).toFixed(1)} ms`],
          ["alpha", f.alpha.toFixed(2)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-bg-1 px-3 py-2">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-mono text-[0.82rem] text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </VizFrame>
  );
}
