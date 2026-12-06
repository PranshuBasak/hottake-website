"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { TICK_MS, ageAt, newestAt, simulate, stats, statusAt, type Status } from "@/lib/learn/viz/lossy-link";
import { StepControls, VizButton, VizFrame } from "./frame";

const FILL: Record<Status, string> = { unsent: "#17110f", flight: "#ffa94d", lost: "#ff5c70", waiting: "#ffd35c", used: "#5fd69a" };
const LABEL: Record<Status, string> = { unsent: "not sent yet", flight: "in the air", lost: "lost", waiting: "arrived, stuck behind a lost one", used: "delivered to the game" };
const LOSSES = [0, 0.05, 0.1, 0.2, 0.3];
const W = 480;
const LEFT = 78;

/** TCP vs unreliable delivery of the same input stream over the same lossy Wi-Fi. */
export function LossyLink() {
  const reduce = useReducedMotion();
  const [loss, setLoss] = useState(0.1);
  const [seed, setSeed] = useState(4);
  const [t, setT] = useState(0);
  const sim = useMemo(() => simulate({ loss, seed }), [loss, seed]);
  const tick = Math.min(t, sim.ticks - 1);
  const size = (W - LEFT - 8) / sim.packets.length;

  const rows = (["tcp", "udp"] as const).map((mode) => ({
    mode,
    name: mode === "tcp" ? "TCP (WebSocket)" : "Unreliable (WebRTC)",
    newest: newestAt(sim, tick, mode),
    age: ageAt(sim, tick, mode),
    stat: stats(sim, mode),
    waiting: sim.packets.filter((p) => statusAt(p, tick, mode) === "waiting").length,
  }));
  const [tcp, udp] = rows;

  const caption =
    tick === 0
      ? `Packet loss ${Math.round(loss * 100)}%. The phone sends one input packet every ${TICK_MS} ms; both lines get exactly the same packets lost on the first try. Press Play.`
      : `${tick * TICK_MS} ms: TCP's game is using ${tcp.newest === null ? "nothing yet" : `packet ${tcp.newest} (${tcp.age} ms old)`}${tcp.waiting ? `, with ${tcp.waiting} arrived packet${tcp.waiting > 1 ? "s" : ""} stuck behind a lost one` : ""}. ` +
        `The unreliable channel's game is using ${udp.newest === null ? "nothing yet" : `packet ${udp.newest} (${udp.age} ms old)`}. Worst input age: TCP ${tcp.stat.max} ms, unreliable ${udp.stat.max} ms.`;

  return (
    <VizFrame
      title="Lost packets: TCP vs unreliable"
      caption={caption}
      controls={
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Packet loss</span>
            {LOSSES.map((l) => (
              <VizButton key={l} active={loss === l} aria-pressed={loss === l} onClick={() => (setLoss(l), setT(0))}>
                {Math.round(l * 100)}%
              </VizButton>
            ))}
            <VizButton onClick={() => (setSeed((s) => s + 1), setT(0))}>New luck</VizButton>
          </div>
          <StepControls index={tick} count={sim.ticks} onChange={(n) => setT(Math.max(0, Math.min(sim.ticks - 1, n)))} interval={260} />
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} 100`} className="w-full" role="img" aria-label={`Two rows of ${sim.packets.length} packets at ${tick * TICK_MS} ms. Green delivered, amber in the air, red lost, yellow stuck.`}>
        <text x={LEFT} y={12} fill="#b5a396" fontSize={11}>
          packets 0 → {sim.packets.length - 1}, one every {TICK_MS} ms
        </text>
        <motion.line
          x1={0}
          x2={0}
          y1={18}
          y2={98}
          stroke="#f6ece3"
          strokeOpacity={0.35}
          strokeDasharray="3 3"
          initial={false}
          animate={{ x1: LEFT + Math.min(tick, sim.packets.length) * size, x2: LEFT + Math.min(tick, sim.packets.length) * size }}
          transition={reduce ? { duration: 0 } : { duration: 0.2 }}
        />
        {rows.map((row, r) => {
          const y = 22 + r * 50;
          return (
            <g key={row.mode}>
              <text x={0} y={y + 14} fill="#f6ece3" fontSize={14} fontWeight={700}>
                {row.mode === "tcp" ? "TCP" : "Unreliable"}
              </text>
              <text x={0} y={y + 30} fill="#b5a396" fontSize={11}>
                {row.mode === "tcp" ? "WebSocket" : "WebRTC"}
              </text>
              {sim.packets.map((p) => {
                const st = statusAt(p, tick, row.mode);
                const newest = row.newest === p.seq;
                return (
                  <rect
                    key={p.seq}
                    x={LEFT + p.seq * size + 1.5}
                    y={y + 4}
                    width={size - 3}
                    height={size - 3}
                    rx={4}
                    fill={FILL[st]}
                    fillOpacity={st === "used" && !newest ? 0.45 : 1}
                    stroke={newest ? "#f6ece3" : "#3a2e29"}
                    strokeWidth={newest ? 2 : 1}
                  >
                    <title>{`packet ${p.seq}: ${LABEL[st]}`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
      </svg>
      <dl className="mt-2 grid gap-1 font-mono text-xs sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.mode} className="rounded-lg border border-border bg-bg-1 px-3 py-2">
            <dt className={row.mode === "tcp" ? "font-bold text-warn" : "font-bold text-ok"}>{row.name}</dt>
            <dd className="text-muted-foreground">
              game uses {row.newest === null ? "nothing yet" : `#${row.newest}, ${row.age} ms old`}
              <br />
              worst {row.stat.max} ms · average {row.stat.avg} ms
            </dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[0.7rem] text-muted-foreground">
        {(Object.keys(FILL) as Status[]).map((s) => (
          <li key={s} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-border" style={{ background: FILL[s] }} aria-hidden />
            {LABEL[s]}
          </li>
        ))}
        <li className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border-2 border-foreground" aria-hidden /> what the game uses now
        </li>
      </ul>
    </VizFrame>
  );
}
