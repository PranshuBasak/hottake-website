"use client";

/**
 * Tiny synthesized interface sounds (Web Audio, no files). They only play after a user gesture,
 * never on load. Muted state is remembered; people who ask for reduced motion start muted.
 */
export type SoundKind = "click" | "hover" | "vote-up" | "vote-down" | "post" | "error" | "gift" | "firework";

const KEY = "ht_sound";
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;
let lastHover = 0;

export function isMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = localStorage.getItem(KEY);
    if (v === "on") return false;
    if (v === "off") return true;
  } catch {}
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(KEY, muted ? "off" : "on");
  } catch {}
  listeners.forEach((l) => l());
  if (!muted) playSound("click");
}

export function subscribeSound(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

type Note = { f: number; t: number; d: number; type?: OscillatorType; g?: number; slide?: number };

const RECIPES: Record<SoundKind, Note[]> = {
  click: [{ f: 880, t: 0, d: 0.05, type: "triangle", g: 0.12 }],
  hover: [{ f: 1320, t: 0, d: 0.03, type: "sine", g: 0.04 }],
  "vote-up": [
    { f: 660, t: 0, d: 0.08, type: "triangle", g: 0.14 },
    { f: 990, t: 0.07, d: 0.12, type: "triangle", g: 0.12 },
  ],
  "vote-down": [{ f: 440, t: 0, d: 0.14, type: "triangle", g: 0.12, slide: 300 }],
  post: [
    { f: 523, t: 0, d: 0.08, type: "square", g: 0.06 },
    { f: 659, t: 0.08, d: 0.08, type: "square", g: 0.06 },
    { f: 784, t: 0.16, d: 0.16, type: "square", g: 0.06 },
  ],
  error: [{ f: 220, t: 0, d: 0.18, type: "sawtooth", g: 0.06, slide: 160 }],
  gift: [784, 988, 1175, 1568].map((f, i) => ({ f, t: i * 0.07, d: 0.3, type: "sine" as const, g: 0.09 })),
  firework: [
    { f: 420, t: 0, d: 0.28, type: "sine", g: 0.03, slide: 1500 },
    { f: 130, t: 0.3, d: 0.4, type: "triangle", g: 0.16, slide: 45 },
    ...[2100, 2637, 3136].map((f, i) => ({ f, t: 0.36 + i * 0.06, d: 0.22, type: "sine" as const, g: 0.025 })),
  ],
};

/** While the winter theme is on, everyday sounds ring like small bells. */
const WINTER: Partial<Record<SoundKind, Note[]>> = {
  click: [
    { f: 1568, t: 0, d: 0.16, type: "sine", g: 0.1 },
    { f: 3136, t: 0, d: 0.07, type: "sine", g: 0.03 },
  ],
  hover: [{ f: 2093, t: 0, d: 0.07, type: "sine", g: 0.025 }],
  "vote-up": [784, 1047, 1319].map((f, i) => ({ f, t: i * 0.07, d: 0.22, type: "sine" as const, g: 0.11 })),
  post: [784, 988, 1175, 1568].map((f, i) => ({ f, t: i * 0.08, d: 0.3, type: "sine" as const, g: 0.1 })),
};

/** The page's one audio engine, shared with the winter music. Call it from a click or key press. */
export function audioContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** One bell note, for things that play a tune when touched. */
export function playBell(f: number) {
  playNotes([
    { f, t: 0, d: 0.9, type: "sine", g: 0.13 },
    { f: f * 2, t: 0, d: 0.4, type: "sine", g: 0.04 },
  ]);
}

export function playSound(kind: SoundKind) {
  if (typeof window === "undefined" || isMuted()) return;
  if (kind === "hover") {
    const now = performance.now();
    if (now - lastHover < 90) return;
    lastHover = now;
  }
  playNotes((document.documentElement.dataset.season && WINTER[kind]) || RECIPES[kind]);
}

function playNotes(notes: Note[]) {
  if (typeof window === "undefined" || isMuted()) return;
  const audio = audioContext();
  if (!audio) return;
  try {
    const t0 = audio.currentTime + 0.005;
    for (const n of notes) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = n.type ?? "sine";
      osc.frequency.setValueAtTime(n.f, t0 + n.t);
      if (n.slide) osc.frequency.exponentialRampToValueAtTime(n.slide, t0 + n.t + n.d);
      gain.gain.setValueAtTime(0.0001, t0 + n.t);
      gain.gain.exponentialRampToValueAtTime(n.g ?? 0.1, t0 + n.t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
      osc.connect(gain).connect(audio.destination);
      osc.start(t0 + n.t);
      osc.stop(t0 + n.t + n.d + 0.02);
    }
  } catch {
    // Audio is decoration; never let it break an interaction.
  }
}
