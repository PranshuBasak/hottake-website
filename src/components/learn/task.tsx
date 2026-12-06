"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { moduleOf, toggleTask } from "@/lib/learn/progress";
import { useLesson } from "./lesson";
import { useProgress } from "./use-progress";

/** A hands-on exercise with a "done" tick that is saved in this browser. */
export function Task({ id, title, children }: { id: string; title?: string; children: React.ReactNode }) {
  const lesson = useLesson();
  const slug = lesson?.slug ?? "_";
  const [progress, change] = useProgress();
  const done = moduleOf(progress, slug).tasks.includes(id);
  return (
    <div className={cn("learn-task my-6 rounded-2xl border p-5", done ? "border-ok/50 bg-ok/5" : "border-border bg-bg-1")}>
      <div className="not-prose mb-2 flex items-center justify-between gap-3">
        <p className="eyebrow">{title ?? "Try it"}</p>
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          onClick={() => change((p) => toggleTask(p, slug, id))}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
            done ? "border-ok/60 text-ok" : "border-border text-muted-foreground hover:border-white/30 hover:text-foreground",
          )}
        >
          <span className={cn("grid size-4 place-items-center rounded border", done ? "border-ok bg-ok text-primary-foreground" : "border-white/30")}>
            {done && <Check className="size-3" aria-hidden />}
          </span>
          {done ? "Done" : "Mark done"}
        </button>
      </div>
      <div className="learn-task-body">{children}</div>
    </div>
  );
}
