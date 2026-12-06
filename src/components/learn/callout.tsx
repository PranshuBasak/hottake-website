import { AlertTriangle, Lightbulb, Scale } from "lucide-react";
import { cn } from "@/lib/utils";

const KINDS = {
  decision: { icon: Scale, label: "Decision", cls: "border-amber/50 bg-amber/5" },
  tip: { icon: Lightbulb, label: "Tip", cls: "border-ok/40 bg-ok/5" },
  warn: { icon: AlertTriangle, label: "Watch out", cls: "border-danger/50 bg-danger/5" },
} as const;

/** A highlighted aside: a design decision, a tip, or a warning. */
export function Callout({ kind = "tip", title, children }: { kind?: keyof typeof KINDS; title?: string; children: React.ReactNode }) {
  const k = KINDS[kind] ?? KINDS.tip;
  const Icon = k.icon;
  return (
    <aside className={cn("learn-callout my-6 rounded-2xl border px-5 py-4", k.cls)}>
      <p className="not-prose mb-1.5 flex items-center gap-2 text-sm font-bold text-foreground">
        <Icon className="size-4 text-amber" aria-hidden /> {title ?? k.label}
      </p>
      <div className="learn-callout-body">{children}</div>
    </aside>
  );
}
