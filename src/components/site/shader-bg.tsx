"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { getCurtain, subscribeCurtain } from "@/lib/curtain";
import { cn } from "@/lib/utils";

const Canvas = dynamic(() => import("./shader-canvas"), { ssr: false });

export type ShaderVariant = "hero" | "ember" | "dusk";

/**
 * Becomes true on the visitor's first interaction (pointer move, scroll, touch or key), so the WebGL scene
 * and its three.js bundle never compete with first paint. One shared flag for every ShaderBg on the page.
 */
let idle = false;
let waitingForIdle = false;
let removeInputListeners: (() => void) | undefined;
const idleListeners = new Set<() => void>();
function subscribeIdle(fn: () => void) {
  idleListeners.add(fn);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(min-width: 768px) and (pointer: fine)");
  motion.addEventListener("change", fn);
  desktop.addEventListener("change", fn);
  if (!idle && !waitingForIdle && !removeInputListeners) {
    const go = () => {
      idle = true;
      idleListeners.forEach((l) => l());
    };
    const events = ["pointermove", "scroll", "touchstart", "keydown"] as const;
    const first = () => {
      removeInputListeners?.();
      waitingForIdle = true;
      if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 1500 });
      else setTimeout(go, 0);
    };
    events.forEach((e) => addEventListener(e, first, { once: true, passive: true }));
    removeInputListeners = () => {
      events.forEach((e) => removeEventListener(e, first));
      removeInputListeners = undefined;
    };
  }
  return () => {
    idleListeners.delete(fn);
    motion.removeEventListener("change", fn);
    desktop.removeEventListener("change", fn);
    if (!idleListeners.size) removeInputListeners?.();
  };
}

/** Probe WebGL only after the device and preference checks pass. */
let hasWebGL: boolean | undefined;
function canAnimate(): boolean {
  if (!idle) return false;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktop = window.matchMedia("(min-width: 768px) and (pointer: fine)").matches && (navigator.hardwareConcurrency ?? 4) >= 4;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (!desktop || reduce || conn?.saveData) return false;
  if (hasWebGL === undefined) {
    try {
      hasWebGL = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      hasWebGL = false;
    }
  }
  return hasWebGL;
}

/**
 * Animated ShaderGradient background. A static CSS gradient is always painted underneath,
 * so the section never looks empty: before WebGL loads, without WebGL, under reduced motion,
 * or on data-saver connections the static layer is all you see.
 *
 * Only `animated` ones (the home page) ever start WebGL: compiling the scene can freeze a page for up to a second,
 * right as a visitor arrives, and behind an inner page's heading the two look the same.
 */
export function ShaderBg({ variant = "hero", className, animated = false }: { variant?: ShaderVariant; className?: string; animated?: boolean }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className={cn("absolute inset-0", STATIC[variant])} />
      {animated && <LiveShader variant={variant} />}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg-0)_0%,color-mix(in_oklab,var(--bg-0)_55%,transparent)_45%,transparent_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,var(--bg-0)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg-0" />
    </div>
  );
}

function LiveShader({ variant }: { variant: ShaderVariant }) {
  const live = useSyncExternalStore(subscribeIdle, canAnimate, () => false);
  // Starting WebGL blocks the page for a moment and running it competes with loading the next one. So a new page's
  // canvas waits until the page transition is over, and the old page's goes as soon as it is hidden.
  const curtain = useSyncExternalStore(subscribeCurtain, getCurtain, () => "open" as const);
  const [started, setStarted] = useState(false);
  if (live && !started && curtain === "open") setStarted(true);
  return live && started && curtain !== "closed" ? <Canvas variant={variant} /> : null;
}

const STATIC: Record<ShaderVariant, string> = {
  hero: "bg-[radial-gradient(60%_60%_at_70%_30%,#ff6b4f55,transparent),radial-gradient(50%_50%_at_20%_70%,#ffa94d40,transparent),radial-gradient(40%_40%_at_80%_80%,#ff7ad930,transparent)]",
  ember: "bg-[radial-gradient(70%_60%_at_50%_100%,#ff6b4f50,transparent),radial-gradient(40%_40%_at_10%_20%,#ffa94d30,transparent)]",
  dusk: "bg-[radial-gradient(60%_60%_at_30%_30%,#b18cff30,transparent),radial-gradient(60%_60%_at_80%_70%,#ff6b4f40,transparent)]",
};
