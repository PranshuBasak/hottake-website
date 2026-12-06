// Course progress, kept only in this browser's localStorage. The pure functions below are tested in
// progress.test.ts; the store at the bottom wires them to localStorage and useSyncExternalStore.

import { z } from "zod";

export const STORAGE_KEY = "hottake-learn-v1";

const answerSchema = z.object({ correct: z.boolean(), value: z.unknown() });
const moduleSchema = z.object({
  step: z.string().optional(),
  seen: z.array(z.string()).default([]),
  answers: z.record(z.string(), answerSchema).default({}),
  best: z.number().min(0).max(1).optional(),
  tasks: z.array(z.string()).default([]),
  done: z.boolean().optional(),
  at: z.number().default(0),
});
const progressSchema = z.object({ v: z.literal(1), modules: z.record(z.string(), moduleSchema) });

export type ModuleProgress = z.infer<typeof moduleSchema>;
export type Progress = z.infer<typeof progressSchema>;

export const EMPTY: Progress = Object.freeze({ v: 1, modules: Object.freeze({}) }) as Progress;
const EMPTY_MODULE: ModuleProgress = { seen: [], answers: {}, tasks: [], at: 0 };

/** Parse stored or imported JSON. Anything invalid gives `null` (the caller decides what to do). */
export function parseProgress(raw: string | null | undefined): Progress | null {
  if (!raw) return null;
  try {
    const r = progressSchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export const moduleOf = (p: Progress, slug: string): ModuleProgress => p.modules[slug] ?? EMPTY_MODULE;

function update(p: Progress, slug: string, fn: (m: ModuleProgress) => ModuleProgress, now: number): Progress {
  return { v: 1, modules: { ...p.modules, [slug]: { ...fn(moduleOf(p, slug)), at: now } } };
}

export function visitStep(p: Progress, slug: string, stepId: string, now = Date.now()): Progress {
  const m = moduleOf(p, slug);
  if (m.step === stepId && m.seen.includes(stepId)) return p;
  return update(p, slug, (m) => ({ ...m, step: stepId, seen: m.seen.includes(stepId) ? m.seen : [...m.seen, stepId] }), now);
}

export function recordAnswer(p: Progress, slug: string, id: string, value: unknown, correct: boolean, now = Date.now()): Progress {
  return update(p, slug, (m) => ({ ...m, answers: { ...m.answers, [id]: { value, correct } } }), now);
}

/** Keeps the best quiz score seen so far. */
export function recordScore(p: Progress, slug: string, fraction: number, now = Date.now()): Progress {
  const best = moduleOf(p, slug).best;
  if (best !== undefined && best >= fraction) return p;
  return update(p, slug, (m) => ({ ...m, best: Math.max(0, Math.min(1, fraction)) }), now);
}

export function toggleTask(p: Progress, slug: string, id: string, now = Date.now()): Progress {
  return update(p, slug, (m) => ({ ...m, tasks: m.tasks.includes(id) ? m.tasks.filter((t) => t !== id) : [...m.tasks, id] }), now);
}

export function markDone(p: Progress, slug: string, now = Date.now()): Progress {
  if (moduleOf(p, slug).done) return p;
  return update(p, slug, (m) => ({ ...m, done: true }), now);
}

export function resetModule(p: Progress, slug: string): Progress {
  const modules = { ...p.modules };
  delete modules[slug];
  return { v: 1, modules };
}

/** Share of a module's steps seen, 0..1. */
export function stepShare(p: Progress, slug: string, stepIds: string[]): number {
  if (!stepIds.length) return 0;
  const seen = new Set(moduleOf(p, slug).seen);
  return stepIds.filter((id) => seen.has(id)).length / stepIds.length;
}

/** The module to continue: the most recently touched one that isn't done, else the first not started. */
export function resumeSlug(p: Progress, order: string[]): string {
  const open = order.filter((s) => p.modules[s] && !p.modules[s].done).sort((a, b) => p.modules[b].at - p.modules[a].at);
  return open[0] ?? order.find((s) => !p.modules[s]?.done) ?? order[0];
}

// ---------- browser store ----------

type Listener = () => void;
const listeners = new Set<Listener>();
let cacheRaw: string | null | undefined;
let cacheValue: Progress = EMPTY;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked: progress lives only until the tab closes
  }
}

let memoryOnly: Progress | null = null;

export function getProgress(): Progress {
  if (typeof window === "undefined") return EMPTY;
  if (memoryOnly) return memoryOnly;
  const raw = readRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheValue = parseProgress(raw) ?? EMPTY;
  }
  return cacheValue;
}

export const getServerProgress = () => EMPTY;

export function setProgress(next: Progress) {
  if (next === getProgress()) return;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cacheRaw = raw;
    cacheValue = next;
  } catch {
    memoryOnly = next;
  }
  for (const l of listeners) l();
}

export function subscribe(l: Listener) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
