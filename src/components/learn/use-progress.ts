"use client";

import { useCallback, useSyncExternalStore } from "react";
import { getProgress, getServerProgress, setProgress, subscribe, type Progress } from "@/lib/learn/progress";

/**
 * The saved course progress. On the server and during hydration this is the empty progress, so the HTML never
 * mismatches; React then re-renders straight away with what this browser has saved.
 */
export function useProgress(): [Progress, (fn: (p: Progress) => Progress) => void] {
  const progress = useSyncExternalStore(subscribe, getProgress, getServerProgress);
  const change = useCallback((fn: (p: Progress) => Progress) => setProgress(fn(getProgress())), []);
  return [progress, change];
}
