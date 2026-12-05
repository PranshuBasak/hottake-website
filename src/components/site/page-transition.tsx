"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as pixelFire from "../../../public/vendor/ascii-magic/pieces/pixel-fire.js";
import { play } from "../../../public/vendor/ascii-magic/runtime/player.js";

const DURATION = 1100;
const LABELS: Record<string, string> = {
  "/": "Lobby",
  "/games": "Game shelf",
  "/how-to-play": "How to play",
  "/download": "Download",
  "/creator": "The creator",
  "/docs": "Docs",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/cookies": "Cookies",
};

function pageLabel(pathname: string) {
  if (LABELS[pathname]) return LABELS[pathname];
  if (pathname.startsWith("/games/")) return pathname.slice(7).replaceAll("-", " ");
  if (pathname.startsWith("/docs/")) return `Docs · ${pathname.slice(6).replaceAll("-", " ")}`;
}

function TransitionFire() {
  const art = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!art.current) return;
    try {
      return play(art.current, pixelFire, { speed: 1.6, maxFps: 24 });
    } catch {
      // The background still works if a browser disables canvas rendering.
    }
  }, []);

  return (
    <div className="page-fire-art absolute inset-0 opacity-75">
      <pre ref={art} className="text-[14px]" />
    </div>
  );
}

export function PageTransition() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  const [activePath, setActivePath] = useState<string | null>(null);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (from === pathname || !from || !pathname || !pageLabel(from) || !pageLabel(pathname)) return;
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // The router has committed the destination. The wipe never holds a click or starts navigation.
    const frame = requestAnimationFrame(() => setActivePath(pathname));
    // Also clean up when the animation is cancelled, for example if the motion preference changes.
    const timeout = window.setTimeout(() => setActivePath(null), DURATION + 150);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    };
  }, [pathname]);

  if (!activePath || pathname !== activePath) return null;

  return (
    <div
      key={activePath}
      aria-hidden
      className="page-fire-transition pointer-events-none fixed inset-0 z-[70] isolate grid place-items-center overflow-hidden"
      style={{ animationDuration: `${DURATION}ms` }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setActivePath(null);
      }}
    >
      <TransitionFire />
      <div
        className="page-fire-card relative mx-4 rounded-3xl border border-white/15 bg-bg-0/85 px-7 py-4 text-center shadow-2xl sm:px-12 sm:py-6"
        style={{ animationDuration: `${DURATION}ms` }}
      >
        <p className="eyebrow mb-1">Now entering</p>
        <p className="font-mono text-2xl font-bold tracking-[0.16em] text-foreground uppercase sm:text-4xl">
          {pageLabel(activePath)}
        </p>
      </div>
    </div>
  );
}
