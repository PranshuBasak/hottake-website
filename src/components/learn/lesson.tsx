"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, ListOrdered, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { getProgress, markDone, moduleOf, resetModule, visitStep } from "@/lib/learn/progress";
import type { LearnStep } from "@/lib/learn/course";
import { useProgress } from "./use-progress";

type Mode = "steps" | "page";
type LessonCtx = { slug: string; activeId: string; mode: Mode };
const Ctx = createContext<LessonCtx | null>(null);

/** Inside a lesson: which module, which step is on screen, and whether the whole page is shown. */
export function useLesson(): LessonCtx | null {
  return useContext(Ctx);
}

/** Arrow keys belong to text fields, sliders and visuals that handle them themselves. */
function keysTaken(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || Boolean(target.closest("input, textarea, select, [data-own-keys]"));
}

export function Lesson({
  slug,
  steps,
  next,
  children,
}: {
  slug: string;
  steps: LearnStep[];
  next?: { slug: string; title: string };
  children: React.ReactNode;
}) {
  const [progress, change] = useProgress();
  const saved = moduleOf(progress, slug);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("steps");
  const top = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  // First render in the browser: open the step named in the URL, else where this learner left off. Reads the
  // store directly (the hook still holds the server's empty progress during hydration).
  useEffect(() => {
    const m = moduleOf(getProgress(), slug);
    const fromHash = steps.findIndex((s) => `#${s.id}` === window.location.hash);
    const fromSaved = steps.findIndex((s) => s.id === m.step);
    const start = fromHash >= 0 ? fromHash : Math.max(0, fromSaved);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off restore from the URL / saved progress
    setIndex(start);
    setReady(true);
  }, [slug, steps]);

  const step = steps[index];
  useEffect(() => {
    if (!ready || !step) return;
    change((p) => visitStep(p, slug, step.id));
    if (mode === "steps") history.replaceState(null, "", `#${step.id}`);
  }, [change, slug, step, mode, ready]);

  const go = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(steps.length - 1, i));
      setIndex(n);
      if (mode === "steps") top.current?.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior });
      else document.getElementById(steps[n].id)?.scrollIntoView({ block: "start" });
    },
    [steps, mode],
  );

  // A link to "#some-step" on this page opens that step.
  useEffect(() => {
    const onHash = () => {
      const i = steps.findIndex((s) => `#${s.id}` === window.location.hash);
      if (i >= 0) go(i);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [steps, go]);

  useEffect(() => {
    if (mode !== "steps") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || keysTaken(e.target)) return;
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, mode]);

  const seen = useMemo(() => new Set(saved.seen), [saved.seen]);
  const last = index === steps.length - 1;
  const ctx = useMemo(() => ({ slug, activeId: step?.id ?? "", mode }), [slug, step, mode]);

  return (
    <Ctx.Provider value={ctx}>
      <div ref={top} className="scroll-mt-24" />
      <div className="sticky top-20 z-20 -mx-1 mb-8 rounded-2xl border border-border bg-bg-1/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-semibold tabular-nums" aria-live="polite">
            {mode === "steps" ? `Step ${index + 1} of ${steps.length}` : `${steps.length} steps`}
          </span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{mode === "steps" ? step?.title : "Whole module"}</span>
          <button
            type="button"
            onClick={() => setMode((m) => (m === "steps" ? "page" : "steps"))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:border-white/30"
            aria-pressed={mode === "page"}
            title={mode === "steps" ? "Show every step on one page (for reading or presenting)" : "Back to one step at a time"}
          >
            {mode === "steps" ? <BookOpen className="size-3.5" aria-hidden /> : <ListOrdered className="size-3.5" aria-hidden />}
            {mode === "steps" ? "One page" : "Step by step"}
          </button>
        </div>
        <ol className="mt-2.5 flex gap-1" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s.id} className="flex-1">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Step ${i + 1}: ${s.title}${seen.has(s.id) ? " (seen)" : ""}`}
                aria-current={i === index && mode === "steps" ? "step" : undefined}
                title={s.title}
                className={cn(
                  "block h-1.5 w-full rounded-full transition-colors",
                  i === index && mode === "steps" ? "bg-ember" : seen.has(s.id) ? "bg-amber/60" : "bg-white/10 hover:bg-white/25",
                )}
              />
            </li>
          ))}
        </ol>
      </div>

      <div className="docs-prose learn-prose" data-mode={mode}>
        {children}
      </div>

      {mode === "steps" && (
        <nav aria-label="Step navigation" className="mt-12 flex items-center justify-between gap-3 border-t border-border pt-6">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition-colors hover:border-white/30 disabled:opacity-40"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back
          </button>
          <span className="hidden text-xs text-muted-foreground sm:block">← → keys work too</span>
          {last ? (
            <FinishButton slug={slug} next={next} done={Boolean(saved.done)} onFinish={() => change((p) => markDone(p, slug))} />
          ) : (
            <button
              type="button"
              onClick={() => go(index + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-ember px-5 py-2.5 text-sm font-bold text-primary-foreground transition-transform hover:-translate-y-0.5"
            >
              Next <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
        </nav>
      )}

      <div className="mt-10 text-right">
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Forget your progress, answers and ticks for this module?")) {
              change((p) => resetModule(p, slug));
              go(0);
            }
          }}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="size-3" aria-hidden /> Reset this module
        </button>
      </div>
    </Ctx.Provider>
  );
}

function FinishButton({ slug, next, done, onFinish }: { slug: string; next?: { slug: string; title: string }; done: boolean; onFinish: () => void }) {
  if (!done)
    return (
      <button
        type="button"
        onClick={onFinish}
        className="inline-flex items-center gap-2 rounded-xl bg-ok px-5 py-2.5 text-sm font-bold text-primary-foreground transition-transform hover:-translate-y-0.5"
      >
        <Check className="size-4" aria-hidden /> Finish module
      </button>
    );
  return next ? (
    <Link
      href={`/learn/${next.slug}`}
      className="inline-flex items-center gap-2 rounded-xl bg-ember px-5 py-2.5 text-sm font-bold text-primary-foreground transition-transform hover:-translate-y-0.5"
    >
      Next: {next.title} <ArrowRight className="size-4" aria-hidden />
    </Link>
  ) : (
    <Link href="/learn" data-slug={slug} className="inline-flex items-center gap-2 rounded-xl bg-ok px-5 py-2.5 text-sm font-bold text-primary-foreground">
      <Check className="size-4" aria-hidden /> Course map
    </Link>
  );
}
