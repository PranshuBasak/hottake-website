"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { meters, timeline, type Event } from "@/lib/learn/viz/sandbox-handshake";
import { StepControls, VizButton, VizFrame } from "./frame";

type Mode = "normal" | "hang" | "never";
const MODES: { id: Mode; label: string }[] = [
  { id: "normal", label: "Normal game" },
  { id: "hang", label: "Game hangs" },
  { id: "never", label: "Never ready" },
];

const W = 440;
const ROW = 28;
const TOP = 44;
const SHELL_X = 110;
const GAME_X = W - 80;
const STATE_COLOUR: Record<Event["state"], string> = { loading: "#b5a396", connected: "#ffa94d", ready: "#5fd69a", ended: "#5fd69a", crashed: "#ff5c70" };

/** The shell ↔ game handshake over a MessagePort, the heartbeat, and the watchdog that unloads broken games. */
export function SandboxHandshake() {
  const [mode, setMode] = useState<Mode>("normal");
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  const ev = useMemo(() => timeline(mode === "hang" ? { hangAt: 3000 } : mode === "never" ? { neverReady: true } : {}), [mode]);
  const idx = Math.min(i, ev.length - 1);
  const e = ev[idx];
  const m = meters(ev, idx);
  const H = TOP + ev.length * ROW + 8;

  return (
    <VizFrame
      title="The sandbox handshake and the watchdog"
      caption={
        <>
          <strong>{e.title}.</strong> {e.what}
        </>
      }
      controls={
        <>
          <div className="flex w-full flex-wrap gap-2">
            {MODES.map((x) => (
              <VizButton
                key={x.id}
                active={mode === x.id}
                aria-pressed={mode === x.id}
                onClick={() => {
                  setMode(x.id);
                  setI(0);
                }}
              >
                {x.label}
              </VizButton>
            ))}
          </div>
          <StepControls index={idx} count={ev.length} onChange={(n) => setI(Math.max(0, Math.min(ev.length - 1, n)))} />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-labelledby="sb-t sb-d">
        <title id="sb-t">Messages between the host screen and the game iframe</title>
        <desc id="sb-d">{`At ${(e.t / 1000).toFixed(1)} seconds: ${e.title}. The game is ${e.state}.`}</desc>
        <defs>
          <marker id="sb-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#ffa94d" />
          </marker>
        </defs>
        {[
          ["Host screen", SHELL_X, ":47801"],
          ["Game iframe", GAME_X, ":47802"],
        ].map(([name, x, port]) => (
          <g key={name as string}>
            <rect x={(x as number) - 58} y={4} width={116} height={30} rx={9} fill="#221a17" stroke={name === "Game iframe" ? STATE_COLOUR[e.state] : "#3a2e29"} strokeWidth={name === "Game iframe" ? 2 : 1} />
            <text x={x as number} y={18} textAnchor="middle" fill="#f6ece3" fontSize={11.5} fontWeight={700}>
              {name}
            </text>
            <text x={x as number} y={29} textAnchor="middle" fill="#b5a396" fontSize={9}>
              {port}
            </text>
            <line x1={x as number} y1={34} x2={x as number} y2={H - 4} stroke="#3a2e29" strokeDasharray="3 4" />
          </g>
        ))}
        {ev.map((x, k) => {
          const y = TOP + k * ROW + 12;
          const opacity = k === idx ? 1 : k < idx ? 0.5 : 0.12;
          const time = (
            <text x={6} y={y + 4} fill="#b5a396" fontSize={10} fontFamily="ui-monospace, monospace">
              {(x.t / 1000).toFixed(x.t < 10000 ? 2 : 1)}s
            </text>
          );
          if (!x.to)
            return (
              <g key={k} opacity={opacity}>
                {time}
                <circle cx={x.from === "game" ? GAME_X : SHELL_X} cy={y} r={5} fill={x.state === "crashed" ? "#ff5c70" : "#b5a396"} />
                <text x={(SHELL_X + GAME_X) / 2} y={y + 4} textAnchor="middle" fill={x.state === "crashed" ? "#ff5c70" : "#f6ece3"} fontSize={10.5} fontWeight={k === idx ? 700 : 400}>
                  {x.title.length > 34 ? x.title.slice(0, 33) + "…" : x.title}
                </text>
              </g>
            );
          const x1 = x.from === "shell" ? SHELL_X : GAME_X;
          const x2 = x.to === "shell" ? SHELL_X : GAME_X;
          const silent = x.title.endsWith("no answer");
          return (
            <g key={k} opacity={opacity}>
              {time}
              <line x1={x1} y1={y + 5} x2={x2} y2={y + 5} stroke="#ffa94d" strokeWidth={k === idx ? 2.2 : 1.3} strokeDasharray={silent ? "4 4" : undefined} markerEnd="url(#sb-a)" />
              <text x={(SHELL_X + GAME_X) / 2} y={y} textAnchor="middle" fill="#f6ece3" fontSize={10.5} fontWeight={k === idx ? 700 : 400}>
                {x.title.length > 34 ? x.title.slice(0, 33) + "…" : x.title}
              </text>
            </g>
          );
        })}
        <motion.rect
          x={2}
          width={W - 4}
          height={ROW - 2}
          rx={8}
          fill="none"
          stroke="#ff6b4f"
          strokeWidth={1.5}
          initial={false}
          animate={{ y: TOP + idx * ROW - 3 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 26 }}
        />
      </svg>

      <div className="mt-3 rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 text-sm">
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>{m.kind === "ready" ? "Ready timer (unloads at 30 s)" : "Since the last pong (unloads past 5 s)"}</span>
          <span className="tabular-nums">
            {(m.ms / 1000).toFixed(1)} s / {m.limit / 1000} s
          </span>
        </p>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full"
            initial={false}
            animate={{ width: `${Math.min(100, (m.ms / m.limit) * 100)}%`, backgroundColor: m.ms > m.limit ? "#ff5c70" : m.ms > m.limit * 0.6 ? "#ffa94d" : "#5fd69a" }}
            transition={reduce ? { duration: 0 } : { duration: 0.35 }}
          />
        </div>
      </div>
      {e.message && <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 font-mono text-[0.76rem] leading-relaxed whitespace-pre-wrap text-foreground">{e.message}</pre>}
    </VizFrame>
  );
}
