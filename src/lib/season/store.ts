"use client";

import { useSyncExternalStore } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { currentSeason, type Season } from "./season";

const never = () => () => {};

/** The active season. Null while hydrating, so server and browser markup always match. */
export function useSeason(): Season | null {
  return useSyncExternalStore(never, currentSeason, () => null);
}

const KEY = "ht_snow";
const listeners = new Set<() => void>();

/** Whether the moving effects run: on by default, off when paused by the visitor or under reduced motion. */
export function effectsOn(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setEffects(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((l) => l());
}

function subscribeEffects(fn: () => void) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  listeners.add(fn);
  motion.addEventListener("change", fn);
  return () => {
    listeners.delete(fn);
    motion.removeEventListener("change", fn);
  };
}

export const useEffectsOn = () => useSyncExternalStore(subscribeEffects, effectsOn, () => false);
export const useReducedMotion = () => useSyncExternalStore(subscribeEffects, prefersReducedMotion, () => true);

/** Fired by the hero greeting (and by midnight on 31 December, with `detail: "midnight"`). */
export const CELEBRATE = "ht:celebrate";
export const celebrate = (why: "greeting" | "midnight" = "greeting") => window.dispatchEvent(new CustomEvent(CELEBRATE, { detail: why }));
