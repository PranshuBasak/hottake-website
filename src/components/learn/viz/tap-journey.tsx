"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { HOPS, LANES } from "@/lib/learn/viz/tap-journey";
import { ghUrl } from "@/lib/learn/course";
import { StepControls, VizFrame } from "./frame";

const W = 720;
const LANE_W = 160;
const GAP = (W - LANES.length * LANE_W) / (LANES.length - 1);
const laneX = (i: number) => i * (LANE_W + GAP);
const LANE_COLOURS = ["#3ec1ff", "#ff6b4f", "#ffa94d", "#7ee081"];

/** Steps one Jump tap through every hop from the phone to the game, naming the file and function at each. */
export function TapJourney() {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  const hop = HOPS[i];
  // Hops within one lane spread across it, so the dot visibly moves at every step.
  const inLane = HOPS.filter((h) => h.lane === hop.lane);
  const k = inLane.indexOf(hop);
  const dotX = laneX(hop.lane) + 24 + (inLane.length === 1 ? (LANE_W - 48) / 2 : (k * (LANE_W - 48)) / (inLane.length - 1));

  return (
    <VizFrame
      title="One tap's journey"
      caption={
        <>
          <strong>{hop.title}.</strong> {hop.what}
        </>
      }
      controls={<StepControls index={i} count={HOPS.length} onChange={(n) => setI(Math.max(0, Math.min(HOPS.length - 1, n)))} />}
    >
      <svg viewBox={`0 0 ${W} 132`} className="w-full" role="img" aria-labelledby="tj-title tj-desc">
        <title id="tj-title">One tap&apos;s journey</title>
        <desc id="tj-desc">
          Four boxes from left to right: phone, Rust host core, host screen, game iframe. A dot shows where the tap is: step {i + 1} of {HOPS.length},
          in the {LANES[hop.lane]}.
        </desc>
        <defs>
          <marker id="tj-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="#5a4a42" />
          </marker>
        </defs>
        {LANES.map((name, l) => (
          <g key={name}>
            <rect
              x={laneX(l)}
              y={18}
              width={LANE_W}
              height={86}
              rx={14}
              fill={l === hop.lane ? "#221a17" : "#17110f"}
              stroke={l === hop.lane ? LANE_COLOURS[l] : "#3a2e29"}
              strokeWidth={l === hop.lane ? 2 : 1}
            />
            <text x={laneX(l) + LANE_W / 2} y={44} textAnchor="middle" fill="#f6ece3" fontSize={13} fontWeight={700}>
              {name}
            </text>
            {l < LANES.length - 1 && (
              <line x1={laneX(l) + LANE_W + 4} y1={61} x2={laneX(l + 1) - 4} y2={61} stroke="#5a4a42" strokeWidth={2} markerEnd="url(#tj-arrow)" />
            )}
          </g>
        ))}
        <text x={laneX(0) + 2} y={124} fill="#b5a396" fontSize={10.5}>
          WebRTC / WebSocket
        </text>
        <text x={laneX(1) + LANE_W + 2} y={124} fill="#b5a396" fontSize={10.5}>
          loopback WebSocket
        </text>
        <text x={laneX(2) + LANE_W + 6} y={124} fill="#b5a396" fontSize={10.5}>
          MessagePort
        </text>
        <motion.circle
          r={9}
          cy={78}
          fill={LANE_COLOURS[hop.lane]}
          initial={false}
          animate={{ cx: dotX }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 20 }}
        />
      </svg>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 text-sm">
          <p className="text-xs text-muted-foreground">File · function</p>
          <a href={ghUrl(hop.file)} target="_blank" rel="noopener noreferrer" className="mt-0.5 block font-mono text-[0.8rem] break-all text-amber underline-offset-4 hover:underline">
            {hop.file}
          </a>
          <p className="mt-0.5 font-mono text-[0.8rem] text-foreground">{hop.fn}</p>
        </div>
        <div className="rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 text-sm">
          <p className="text-xs text-muted-foreground">{hop.data.label}</p>
          <p className="mt-0.5 font-mono text-[0.8rem] break-words text-foreground">{hop.data.value}</p>
        </div>
      </div>
    </VizFrame>
  );
}
