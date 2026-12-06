"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { STORY, apply, initial, storyState, type Action, type PressState } from "@/lib/learn/viz/press-counters";
import { cn } from "@/lib/utils";
import { StepControls, VizButton, VizFrame } from "./frame";

function Card({ title, active, children }: { title: string; active?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border p-3 text-center", active ? "border-amber bg-bg-2" : "border-border bg-bg-1")}>
      <p className="text-[0.7rem] font-bold tracking-wide text-muted-foreground uppercase">{title}</p>
      {children}
    </div>
  );
}

function Picture({ s, reduce }: { s: PressState; reduce: boolean }) {
  const tick = s.lastTick;
  return (
    <div role="img" aria-label={`Phone counter ${s.counter}, button ${s.held ? "down" : "up"}. Newest packet carries counter ${s.wire.c}. Counter reader counted ${s.byCounter}, flag reader ${s.byFlag}, of ${s.taps} presses.`}>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1.3fr]">
        <Card title="Phone" active={s.held}>
          <p className="mt-1 font-mono text-4xl font-extrabold text-[#7ee081] tabular-nums">{s.counter}</p>
          <p className="text-[0.7rem] text-muted-foreground">press counter (wraps at 256)</p>
          <span className={cn("mt-2 inline-block rounded-full px-3 py-0.5 text-xs font-bold", s.held ? "bg-ember text-primary-foreground" : "bg-bg-2 text-muted-foreground")}>
            {s.held ? "HELD" : "up"}
          </span>
        </Card>
        <Card title="Newest packet">
          <motion.div
            key={`${s.wire.c}-${s.wire.held}`}
            initial={reduce ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="mx-auto mt-2 w-fit rounded-lg border border-amber bg-[#0d0a09] px-3 py-2 font-mono text-sm"
          >
            <p>counter {s.wire.c}</p>
            <p className="text-muted-foreground">button {s.wire.held ? "down" : "up"}</p>
          </motion.div>
          {s.loseNext && <p className="mt-2 text-xs font-bold text-danger">next packet will be lost</p>}
        </Card>
        <Card title="Game (one read per tick)">
          <div className="mt-1 space-y-2 text-left text-sm">
            <p>
              <span className="font-bold text-[#7ee081]">Counter reader</span>
              <span className="block font-mono text-xs text-muted-foreground">
                lastRead {s.lastRead}
                {tick ? ` · saw +${tick.delta}` : ""}
              </span>
            </p>
            <p>
              <span className="font-bold text-amber">Flag reader</span>
              <span className="block font-mono text-xs text-muted-foreground">
                was {s.prevHeld ? "down" : "up"}
                {tick ? ` · saw ${tick.flag ? "a press" : "nothing"}` : ""}
              </span>
            </p>
          </div>
        </Card>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "presses made", v: s.taps, c: "text-foreground" },
          { label: "counter reader counted", v: s.byCounter, c: "text-[#7ee081]" },
          { label: "flag reader counted", v: s.byFlag, c: s.byFlag < s.taps ? "text-danger" : "text-amber" },
        ].map((t) => (
          <div key={t.label}>
            <dd className={cn("text-2xl font-extrabold tabular-nums", t.c)}>{t.v}</dd>
            <dt className="text-[0.7rem] text-muted-foreground">{t.label}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

const FREE: { a: Action; label: string }[] = [
  { a: "tap", label: "Quick tap" },
  { a: "hold", label: "Hold" },
  { a: "release", label: "Release" },
  { a: "send", label: "Send packet" },
  { a: "lose", label: "Lose next packet" },
  { a: "tick", label: "Game tick" },
];

/** Counters vs flags: a guided story, then free play with the same buttons. */
export function PressCounters() {
  const reduce = useReducedMotion() ?? false;
  const [mode, setMode] = useState<"story" | "free">("story");
  const [i, setI] = useState(0);
  const [free, setFree] = useState<PressState>(() => initial());
  const s = mode === "story" ? storyState(i) : free;

  return (
    <VizFrame
      title="Press counters vs pressed flags"
      caption={mode === "story" ? STORY[i].say : s.event}
      controls={
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <VizButton active={mode === "story"} aria-pressed={mode === "story"} onClick={() => setMode("story")}>
              Story
            </VizButton>
            <VizButton active={mode === "free"} aria-pressed={mode === "free"} onClick={() => setMode("free")}>
              Try it yourself
            </VizButton>
          </div>
          {mode === "story" ? (
            <StepControls index={i} count={STORY.length} onChange={(n) => setI(Math.max(0, Math.min(STORY.length - 1, n)))} interval={2600} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {FREE.map((f) => (
                <VizButton key={f.a} active={f.a === "lose" && free.loseNext} aria-pressed={f.a === "lose" ? free.loseNext : undefined} onClick={() => setFree((p) => apply(p, f.a))}>
                  {f.label}
                </VizButton>
              ))}
              <VizButton onClick={() => setFree(initial())}>Reset</VizButton>
            </div>
          )}
        </div>
      }
    >
      <Picture s={s} reduce={reduce} />
    </VizFrame>
  );
}
