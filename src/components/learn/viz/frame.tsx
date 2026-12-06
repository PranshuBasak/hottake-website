"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The card every interactive visual sits in: a title, the drawing, a caption that says in words what the
 * drawing shows (read out by screen readers when it changes), and optional controls underneath.
 */
export function VizFrame({
  title,
  caption,
  controls,
  children,
  className,
}: {
  title: string;
  caption?: React.ReactNode;
  controls?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("not-prose learn-viz my-8 overflow-hidden rounded-2xl border border-border bg-[#0d0a09]", className)} data-own-keys="">
      <figcaption className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <span className="size-1.5 rounded-full bg-ember" aria-hidden /> {title}
      </figcaption>
      <div className="px-3 py-4 sm:px-5">{children}</div>
      {caption !== undefined && (
        <p aria-live="polite" className="min-h-[3.2em] border-t border-border bg-bg-1 px-4 py-3 text-sm leading-relaxed text-foreground">
          {caption}
        </p>
      )}
      {controls && <div className="flex flex-wrap items-center gap-2 border-t border-border bg-bg-1 px-4 py-3">{controls}</div>}
    </figure>
  );
}

export function VizButton({ active, className, ...props }: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40",
        active ? "border-amber bg-amber/15 text-foreground" : "border-border text-muted-foreground hover:border-white/30 hover:text-foreground",
        className,
      )}
    />
  );
}

/**
 * Back / next / play / reset over a list of states. Arrow keys work while focus is inside the visual. Autoplay
 * stops at the last state and never starts by itself when the visitor asked for reduced motion.
 */
export function StepControls({ index, count, onChange, interval = 1600 }: { index: number; count: number; onChange: (i: number) => void; interval?: number }) {
  const [playing, setPlaying] = useState(false);
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    if (index >= count - 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- autoplay ends at the last state
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => onChange(index + 1), reduce ? interval * 1.5 : interval);
    return () => clearTimeout(t);
  }, [playing, index, count, onChange, interval, reduce]);

  useEffect(() => {
    const root = ref.current?.closest(".learn-viz");
    if (!root) return;
    const onKey = (e: Event) => {
      const k = (e as KeyboardEvent).key;
      if (k === "ArrowRight") onChange(Math.min(count - 1, index + 1));
      else if (k === "ArrowLeft") onChange(Math.max(0, index - 1));
      else return;
      e.preventDefault();
    };
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [index, count, onChange]);

  return (
    <div ref={ref} className="flex w-full flex-wrap items-center gap-2">
      <VizButton onClick={() => onChange(index - 1)} disabled={index === 0} aria-label="Previous state">
        <ChevronLeft className="size-3.5" aria-hidden /> Back
      </VizButton>
      <VizButton onClick={() => onChange(index + 1)} disabled={index >= count - 1} aria-label="Next state">
        Next <ChevronRight className="size-3.5" aria-hidden />
      </VizButton>
      <VizButton onClick={() => (index >= count - 1 ? (onChange(0), setPlaying(true)) : setPlaying((p) => !p))} aria-pressed={playing}>
        {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />} {playing ? "Pause" : "Play"}
      </VizButton>
      <VizButton onClick={() => (setPlaying(false), onChange(0))} aria-label="Back to the start">
        <RotateCcw className="size-3.5" aria-hidden />
      </VizButton>
      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
        {index + 1} / {count}
      </span>
    </div>
  );
}
