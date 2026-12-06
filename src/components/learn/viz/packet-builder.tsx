"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { asI8, describe, hex, type Field } from "@/lib/learn/viz/packet-builder";
import { VizButton, VizFrame } from "./frame";

const GROUP_COLOUR: Record<Field["group"], string> = {
  type: "#ff6b4f",
  seat: "#b18cff",
  seq: "#ffa94d",
  buttons: "#ffd23f",
  stick: "#3ec1ff",
  stick2: "#5ef2d6",
  press: "#7ee081",
};
const LABELS = ["Jump", "Dash", "Fire", "Use"];

type Stick = { x: number; y: number };

/** A stick you can drag (or nudge with the arrow keys). Values are -1..1, y down, like the phone pad. */
function StickPad({ value, onChange, label, colour }: { value: Stick; onChange: (s: Stick) => void; label: string; colour: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const R = 40;
  const fromEvent = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1;
    let y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const len = Math.hypot(x, y);
    if (len > 1) [x, y] = [x / len, y / len];
    onChange({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  };
  const nudge = (dx: number, dy: number) => onChange({ x: Math.max(-1, Math.min(1, Math.round((value.x + dx) * 100) / 100)), y: Math.max(-1, Math.min(1, Math.round((value.y + dy) * 100) / 100)) });
  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        ref={ref}
        viewBox="-50 -50 100 100"
        className="size-24 cursor-grab touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-amber"
        role="slider"
        tabIndex={0}
        aria-label={`${label}: x ${value.x}, y ${value.y}. Drag, or use the arrow keys.`}
        aria-valuetext={`x ${value.x}, y ${value.y}`}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          fromEvent(e);
        }}
        onPointerMove={(e) => e.buttons && fromEvent(e)}
        onDoubleClick={() => onChange({ x: 0, y: 0 })}
        onKeyDown={(e) => {
          const step = 0.25;
          const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
          if (d[e.key]) {
            e.preventDefault();
            e.stopPropagation();
            nudge(...d[e.key]);
          } else if (e.key === "Home" || e.key === "0") onChange({ x: 0, y: 0 });
        }}
      >
        <circle r={R + 6} fill="#17110f" stroke="#3a2e29" />
        <line x1={-R} x2={R} y1={0} y2={0} stroke="#3a2e29" />
        <line y1={-R} y2={R} x1={0} x2={0} stroke="#3a2e29" />
        <circle cx={value.x * R} cy={value.y * R} r={12} fill={colour} />
      </svg>
      <span className="text-[0.7rem] text-muted-foreground">{label}</span>
    </div>
  );
}

/** Build an input packet by pressing buttons and moving the stick; every byte updates live. */
export function PacketBuilder() {
  const reduce = useReducedMotion();
  const [seq, setSeq] = useState(300);
  const [held, setHeld] = useState(0);
  const [presses, setPresses] = useState([6, 0, 0, 0]);
  const [stick, setStick] = useState<Stick>({ x: 0, y: 0 });
  const [twin, setTwin] = useState(false);
  const [aim, setAim] = useState<Stick>({ x: 0, y: 0 });
  const [shell, setShell] = useState(false);
  const [seat, setSeat] = useState(2);
  const [focus, setFocus] = useState<string>("type");

  // Every change is a new packet, so the sequence number steps (wrapping at 65536) like the phone's sendState.
  const bump = () => setSeq((s) => (s + 1) & 0xffff);
  const toggle = (i: number) => {
    bump();
    if (held & (1 << i)) setHeld(held & ~(1 << i));
    else {
      setHeld(held | (1 << i));
      setPresses((p) => p.map((n, k) => (k === i ? (n + 1) & 0xff : n)));
    }
  };

  const fields = describe(
    { seq, buttons: held, x: stick.x, y: stick.y, ...(twin ? { x2: aim.x, y2: aim.y } : {}), presses },
    { shell, seat },
  );
  const total = fields.reduce((n, f) => n + f.bytes.length, 0);
  const current = fields.find((f) => f.name === focus) ?? fields[0];

  return (
    <VizFrame
      title="Packet builder"
      caption={
        <>
          <strong>
            {total} bytes, type {fields[0].bytes[0]}
            {shell ? ` (host → screen, seat ${seat})` : " (phone → host)"}.
          </strong>{" "}
          <span className="font-mono">{current.name}</span> at offset {current.offset}: {current.meaning}.
        </>
      }
      controls={
        <>
          {LABELS.map((l, i) => (
            <VizButton key={l} active={Boolean(held & (1 << i))} aria-pressed={Boolean(held & (1 << i))} onClick={() => toggle(i)}>
              {i}: {l}
            </VizButton>
          ))}
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <VizButton active={twin} aria-pressed={twin} onClick={() => (bump(), setTwin((t) => !t))}>
            Twin stick
          </VizButton>
          <VizButton active={shell} aria-pressed={shell} onClick={() => setShell((s) => !s)}>
            Shell frame
          </VizButton>
          {shell && (
            <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              seat
              <select value={seat} onChange={(e) => setSeat(Number(e.target.value))} className="rounded-md border border-border bg-bg-0 px-1.5 py-1 text-foreground">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-start justify-center gap-5">
        <StickPad value={stick} onChange={(s) => (bump(), setStick(s))} label="Stick (drag me)" colour="#3ec1ff" />
        {twin && <StickPad value={aim} onChange={(s) => (bump(), setAim(s))} label="Aim stick" colour="#5ef2d6" />}
      </div>

      <ol className="mt-5 flex flex-wrap justify-center gap-1.5" aria-label="Packet bytes">
        <AnimatePresence initial={false}>
          {fields.flatMap((f) =>
            f.bytes.map((b, k) => (
              <motion.li
                layout={!reduce}
                key={`${f.name}-${k}`}
                initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.2 }}
              >
                <button
                  type="button"
                  onClick={() => setFocus(f.name)}
                  aria-label={`byte ${f.offset + k}, ${f.name}: ${b}`}
                  className={cn(
                    "flex w-12 flex-col items-center rounded-lg border px-1 py-1.5 font-mono transition-colors sm:w-14",
                    focus === f.name ? "bg-white/10" : "bg-[#17110f] hover:bg-white/5",
                  )}
                  style={{ borderColor: focus === f.name ? GROUP_COLOUR[f.group] : `${GROUP_COLOUR[f.group]}66` }}
                >
                  <span className="text-[0.6rem] text-muted-foreground">{f.offset + k}</span>
                  <span className="text-base font-bold" style={{ color: GROUP_COLOUR[f.group] }}>
                    {hex(b)}
                  </span>
                  <span className="text-[0.65rem] text-muted-foreground">{f.group === "stick" || f.group === "stick2" ? asI8(b) : b}</span>
                </button>
              </motion.li>
            )),
          )}
        </AnimatePresence>
      </ol>

      <ul className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[0.7rem] text-muted-foreground">
        {fields.map((f) => (
          <li key={f.name}>
            <button type="button" onClick={() => setFocus(f.name)} className={cn("inline-flex items-center gap-1", focus === f.name && "text-foreground")}>
              <span className="size-2 rounded-sm" style={{ background: GROUP_COLOUR[f.group] }} aria-hidden />
              {f.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">Top: byte offset · middle: hex · bottom: decimal (signed for stick bytes). Click a byte to explain it.</p>
    </VizFrame>
  );
}
