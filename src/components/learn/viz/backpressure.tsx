"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CAPACITY, PHONE_QUEUE, SHELL_QUEUE, simulate } from "@/lib/learn/viz/backpressure";
import { StepControls, VizButton, VizFrame } from "./frame";

const W = 480;
const LEFT = 0;
const CELL = W / CAPACITY;
const SPEEDS = [
  { read: 0, label: "Stopped (screen locked)" },
  { read: 1, label: "Slow" },
  { read: 2, label: "A bit slow" },
  { read: 3, label: "Keeps up" },
];

function Queue({ y, len, colour, gone, reduce }: { y: number; len: number; colour: string; gone?: boolean; reduce: boolean }) {
  return (
    <g>
      {[...Array(CAPACITY).keys()].map((i) => (
        <rect key={i} x={LEFT + i * CELL + 1} y={y} width={CELL - 2} height={30} rx={4} fill="#17110f" stroke={gone ? "#ff5c70" : "#3a2e29"} strokeDasharray={gone ? "3 3" : undefined} />
      ))}
      {[...Array(len).keys()].map((i) => (
        <motion.rect
          key={i}
          x={LEFT + i * CELL + 3}
          y={y + 2}
          width={CELL - 6}
          height={26}
          rx={3}
          fill={len >= CAPACITY ? "#ff5c70" : colour}
          initial={reduce ? false : { opacity: 0, scaleX: 0.3 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.15 }}
        />
      ))}
    </g>
  );
}

/** Bounded per-connection queues: a phone that stops reading is cut off; the host screen's queue drops frames. */
export function Backpressure() {
  const reduce = useReducedMotion() ?? false;
  const [read, setRead] = useState(0);
  const [t, setT] = useState(0);
  const run = useMemo(() => simulate({ read }), [read]);
  const now = run[Math.min(t, run.length - 1)];
  const cut = now.phone.cancelledAt;

  const caption =
    t === 0
      ? `The host queues about 3 frames a tick for this phone and for the host screen; each reader takes ${read} a tick. Real sizes: ${PHONE_QUEUE} frames per phone, ${SHELL_QUEUE.toLocaleString("en")} for the host screen (drawn as ${CAPACITY}).`
      : cut !== null
        ? `Tick ${t}: the phone's queue was full at tick ${cut}, so try_send failed and the host cancelled it — disconnected, seat held, memory freed. The host screen's queue is ${now.shell.len >= CAPACITY ? "full and" : ""} still connected; ${now.shell.dropped} frame${now.shell.dropped === 1 ? "" : "s"} dropped instead.`
        : `Tick ${t}: phone queue ${now.phone.len} of ${CAPACITY}, host-screen queue ${now.shell.len} of ${CAPACITY}${now.shell.dropped ? `, ${now.shell.dropped} dropped` : ""}. ${read >= 3 ? "The readers keep up, so nothing piles up." : "The reader is slower than the host, so the queues grow."}`;

  return (
    <VizFrame
      title="Backpressure: bounded queues"
      caption={caption}
      controls={
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Reader speed</span>
            {SPEEDS.map((s) => (
              <VizButton key={s.read} active={read === s.read} aria-pressed={read === s.read} onClick={() => (setRead(s.read), setT(0))}>
                {s.label}
              </VizButton>
            ))}
          </div>
          <StepControls index={t} count={run.length} onChange={(n) => setT(Math.max(0, Math.min(run.length - 1, n)))} interval={450} />
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} 156`} className="w-full" role="img" aria-label={`Tick ${t}. Phone queue ${cut !== null ? "cancelled" : `${now.phone.len} of ${CAPACITY}`}. Host screen queue ${now.shell.len} of ${CAPACITY}, ${now.shell.dropped} dropped.`}>
        <text x={0} y={14} fill="#f6ece3" fontSize={15} fontWeight={700}>
          Phone queue <tspan fill="#b5a396" fontSize={12} fontWeight={400}>· full → disconnect</tspan>
        </text>
        <text x={W} y={14} textAnchor="end" fill={cut !== null ? "#ff5c70" : "#b5a396"} fontSize={13} fontWeight={700}>
          {cut !== null ? "✕ cancelled" : `${now.phone.len} / ${CAPACITY}`}
        </text>
        <Queue y={22} len={cut !== null ? 0 : now.phone.len} colour="#3ec1ff" gone={cut !== null} reduce={reduce} />

        <text x={0} y={86} fill="#f6ece3" fontSize={15} fontWeight={700}>
          Host-screen queue <tspan fill="#b5a396" fontSize={12} fontWeight={400}>· full → drop</tspan>
        </text>
        <text x={W} y={86} textAnchor="end" fill={now.shell.dropped ? "#ff5c70" : "#b5a396"} fontSize={13} fontWeight={700}>
          {now.shell.len} / {CAPACITY} · dropped {now.shell.dropped}
        </text>
        <Queue y={94} len={now.shell.len} colour="#ffa94d" reduce={reduce} />
        <text x={0} y={150} fill="#b5a396" fontSize={11}>
          ← oldest frame, next to be written to the socket
        </text>
      </svg>
    </VizFrame>
  );
}
