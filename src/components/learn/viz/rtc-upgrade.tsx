"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { rtcStates, type InputPath, type RtcState } from "@/lib/learn/viz/rtc-upgrade";
import { StepControls, VizButton, VizFrame } from "./frame";

const W = 440;
const ROW = 30;
const TOP = 46;
const PHONE_X = 70;
const HOST_X = W - 70;
const CARRIER: Record<RtcState["carrier"], string> = { ws: "#ffa94d", rtc: "#5fd69a", udp: "#5fd69a", local: "#b5a396" };
const PATH_TEXT: Record<InputPath, string> = { none: "not sending yet", ws: "WebSocket (TCP)", rtc: "WebRTC data channel (UDP)" };

/** Steps a phone's link from WebSocket up to WebRTC, through a drop and back, with online / blocked-UDP toggles. */
export function RtcUpgrade() {
  const [online, setOnline] = useState(false);
  const [blockUdp, setBlockUdp] = useState(false);
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  const states = useMemo(() => rtcStates({ online, blockUdp }), [online, blockUdp]);
  const idx = Math.min(i, states.length - 1);
  const st = states[idx];
  const H = TOP + states.length * ROW + 10;

  const toggle = (set: (f: (v: boolean) => boolean) => void) => {
    set((v) => !v);
    setI(0);
  };

  return (
    <VizFrame
      title="WebSocket to WebRTC and back"
      caption={
        <>
          <strong>{st.label}.</strong> {st.caption}
        </>
      }
      controls={
        <>
          <div className="flex w-full flex-wrap gap-2">
            <VizButton active={online} aria-pressed={online} onClick={() => toggle(setOnline)}>
              Online (via tunnel)
            </VizButton>
            <VizButton active={blockUdp} aria-pressed={blockUdp} onClick={() => toggle(setBlockUdp)}>
              Network blocks UDP
            </VizButton>
          </div>
          <StepControls index={idx} count={states.length} onChange={(n) => setI(Math.max(0, Math.min(states.length - 1, n)))} />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-labelledby="rtc-t rtc-d">
        <title id="rtc-t">Sequence diagram: phone and host</title>
        <desc id="rtc-d">{`Step ${idx + 1} of ${states.length}: ${st.label}. Phone input goes over: ${PATH_TEXT[st.phonePath]}.`}</desc>
        <defs>
          {Object.entries(CARRIER).map(([k, c]) => (
            <marker key={k} id={`rtc-a-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {[
          ["Phone", PHONE_X],
          ["Host core", HOST_X],
        ].map(([name, x]) => (
          <g key={name as string}>
            <rect x={(x as number) - 52} y={6} width={104} height={26} rx={9} fill="#221a17" stroke="#3a2e29" />
            <text x={x as number} y={23.5} textAnchor="middle" fill="#f6ece3" fontSize={12.5} fontWeight={700}>
              {name}
            </text>
            <line x1={x as number} y1={32} x2={x as number} y2={H - 4} stroke="#3a2e29" strokeDasharray="3 4" />
          </g>
        ))}
        {states.map((s, k) => {
          const y = TOP + k * ROW + 12;
          const past = k <= idx;
          const cur = k === idx;
          const colour = CARRIER[s.carrier];
          const opacity = cur ? 1 : past ? 0.55 : 0.12;
          if (!s.from || !s.to)
            return (
              <g key={k} opacity={opacity}>
                <rect x={PHONE_X - 52} y={y - 11} width={HOST_X - PHONE_X + 104} height={20} rx={6} fill={cur ? "#2e2420" : "transparent"} stroke={colour} strokeDasharray="4 3" />
                <text x={W / 2} y={y + 3} textAnchor="middle" fill="#f6ece3" fontSize={11}>
                  {s.label}
                </text>
              </g>
            );
          const x1 = s.from === "phone" ? PHONE_X : HOST_X;
          const x2 = s.to === "phone" ? PHONE_X : HOST_X;
          return (
            <g key={k} opacity={opacity}>
              <line x1={x1} y1={y + 6} x2={x2} y2={y + 6} stroke={colour} strokeWidth={cur ? 2.5 : 1.5} strokeDasharray={s.carrier === "ws" ? undefined : "6 3"} markerEnd={`url(#rtc-a-${s.carrier})`} />
              <text x={W / 2} y={y} textAnchor="middle" fill="#f6ece3" fontSize={11} fontWeight={cur ? 700 : 400}>
                {s.label}
              </text>
            </g>
          );
        })}
        <motion.rect
          x={4}
          width={W - 8}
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

      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p className="rounded-xl border border-border bg-bg-1 px-3.5 py-2.5">
          <span className="block text-xs text-muted-foreground">Phone input goes over</span>
          <span className={st.phonePath === "rtc" ? "font-semibold text-ok" : st.phonePath === "ws" ? "font-semibold text-amber" : "text-muted-foreground"}>
            {PATH_TEXT[st.phonePath]}
          </span>
        </p>
        <p className="rounded-xl border border-border bg-bg-1 px-3.5 py-2.5">
          <span className="block text-xs text-muted-foreground">Host shows this player as · at {(st.t / 1000).toFixed(st.t < 10000 ? 2 : 1)} s</span>
          <span className="font-mono text-[0.8rem]">{st.hostPath === "-" ? "not joined" : `Path::${st.hostPath}`}</span>
        </p>
      </div>
      <p className="mt-2 rounded-xl border border-border bg-bg-1 px-3.5 py-2.5 font-mono text-[0.78rem] break-words text-foreground">{st.detail}</p>
    </VizFrame>
  );
}
