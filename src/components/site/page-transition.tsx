"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import * as pixelFire from "../../../public/vendor/ascii-magic/pieces/pixel-fire.js";
import { CELL_W, GlyphAtlas, paint } from "../../../public/vendor/ascii-magic/runtime/canvas.js";
import { setCurtain } from "@/lib/curtain";
import { gsap, prefersReducedMotion, registerGsap, useGSAP } from "@/lib/motion";
import { FLAME_H, FLAME_W, flamePaths, transitionTarget } from "@/lib/page-transition";

registerGsap();

/** Back to front. The bright layers lead on the way in and trail on the way out. */
const LAYERS = [
  { fill: "#ffa94d", ...flamePaths(11) },
  { fill: "#ff6b4f", ...flamePaths(29) },
  { fill: "#120d0b", ...flamePaths(53) },
];

/** If a page hasn't arrived by now, show whatever is there instead of holding the curtain. */
const GIVE_UP_MS = 5000;

/**
 * GSAP slows down with the frame rate, so a starved tab (power saving, a covered window) could take many seconds over
 * half a second of animation. After this much real time a cover or reveal jumps to its end: it must never hold a link.
 */
const MOVE_LIMIT_MS = 1400;

// The fire is drawn once, ahead of time, as a film strip: FRAMES pictures side by side.
const FRAMES = 16;
const FRAME_W = 480;
const FRAME_H = 300;
const FRAME_MS = 60;

// Safari has no requestIdleCallback.
const hasIdle = () => typeof window.requestIdleCallback === "function";
const idle = (fn: () => void) => (hasIdle() ? window.requestIdleCallback(fn, { timeout: 4000 }) : window.setTimeout(fn, 200));
const cancelIdle = (id: number) => (hasIdle() ? window.cancelIdleCallback(id) : window.clearTimeout(id));

/** Draws the strip one frame per idle moment. Returns a cancel function. */
function drawFireStrip(canvas: HTMLCanvasElement, done: () => void) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  canvas.width = FRAME_W * FRAMES;
  canvas.height = FRAME_H;
  const draw = pixelFire.default();
  const atlas = new GlyphAtlas();
  const cw = FRAME_W / pixelFire.meta.cols;
  const ch = FRAME_H / pixelFire.meta.rows;
  let i = 0;
  let id = 0;
  const next = () => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * FRAME_W, 0, FRAME_W, FRAME_H);
    ctx.clip();
    paint(ctx, draw(2 + (i * FRAME_MS) / 1000), pixelFire.meta.palette, { x: i * FRAME_W, cw, ch, mode: "text", atlas, dpr: 1, size: cw / CELL_W });
    ctx.restore();
    i += 1;
    if (i < FRAMES) id = idle(next);
    else done();
  };
  id = idle(next);
  return () => cancelIdle(id);
}

/** Calls back once the new page has finished its first burst of work: two quick frames in a row, or one second. */
function whenSettled(fn: () => void) {
  let last = performance.now();
  let calm = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    window.clearTimeout(limit);
  };
  const done = () => {
    stop();
    fn();
  };
  const limit = window.setTimeout(done, 1000);
  let raf = requestAnimationFrame(function tick(now) {
    calm = now - last < 34 ? calm + 1 : 0;
    last = now;
    if (calm >= 2) done();
    else raf = requestAnimationFrame(tick);
  });
  return stop;
}

/**
 * The fire curtain between pages: cover, swap, reveal.
 *
 * Rendering a new page blocks the browser for a moment, and nothing animated from JavaScript moves while it does. So
 * GSAP raises three solid flame layers over the old page first (the next page is prefetched meanwhile), the router
 * swaps pages behind them, and GSAP lifts them off once the new page is calm. Only transforms and opacity change, and
 * the fire is a pre-drawn strip moved by a compositor animation, so it keeps burning while the page renders.
 */
export function PageTransition() {
  const pathname = usePathname();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLParagraphElement>(null);
  const strip = useRef<HTMLCanvasElement>(null);
  const phase = useRef<"idle" | "cover" | "swap" | "reveal">("idle");
  const burn = useRef<Animation | null>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const timer = useRef(0);
  const reveal = useRef<() => void>(() => {});

  // Draw the fire when the browser has nothing better to do.
  useEffect(() => {
    const canvas = strip.current;
    if (!canvas || prefersReducedMotion()) return;
    return drawFireStrip(canvas, () => {
      burn.current = canvas.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(-100%,0,0)" }], {
        duration: FRAMES * FRAME_MS,
        iterations: Infinity,
        easing: `steps(${FRAMES})`,
      });
      if (phase.current === "idle") burn.current.pause();
      canvas.style.opacity = "1";
    });
  }, []);

  useGSAP(
    (_, contextSafe) => {
      const el = root.current;
      const title = label.current;
      if (!el || !title || !contextSafe) return;
      const layers = gsap.utils.toArray<HTMLElement>(".fire-layer", el);
      const words = gsap.utils.toArray<HTMLElement>(".fire-word", el);

      const rest = contextSafe(() => {
        window.clearTimeout(timer.current);
        timeline.current?.kill();
        burn.current?.pause();
        gsap.set(el, { autoAlpha: 0, pointerEvents: "none" });
        gsap.set(layers, { clearProps: "willChange" });
        phase.current = "idle";
        setCurtain("open");
      });

      const finishInTime = () => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => timeline.current?.progress(1), MOVE_LIMIT_MS);
      };

      const cover = contextSafe((href: string, text: string) => {
        timeline.current?.kill(); // clicked again while the last one was still lifting
        phase.current = "cover";
        setCurtain("moving");
        title.textContent = text;
        burn.current?.play();
        router.prefetch(href);
        gsap.set(el, { autoAlpha: 1, pointerEvents: "auto" });
        gsap.set(layers, { yPercent: 100, willChange: "transform" });
        gsap.set(words, { yPercent: 110 });
        timeline.current = gsap
          .timeline({
            onComplete: () => {
              phase.current = "swap";
              setCurtain("closed");
              router.push(href);
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => reveal.current(), GIVE_UP_MS);
            },
          })
          .to(layers, { yPercent: 0, duration: 0.46, ease: "power3.inOut", stagger: 0.06 })
          .to(words, { yPercent: 0, duration: 0.3, ease: "back.out(1.6)", stagger: 0.04 }, 0.26);
        finishInTime();
      });

      reveal.current = contextSafe(() => {
        if (phase.current !== "swap") return;
        phase.current = "reveal";
        setCurtain("moving");
        gsap.set(el, { pointerEvents: "none" });
        timeline.current = gsap
          .timeline({ onComplete: rest })
          .to(words, { yPercent: -110, duration: 0.24, ease: "power2.in", stagger: 0.03 })
          .to(layers, { yPercent: -100, duration: 0.56, ease: "power3.inOut", stagger: { each: 0.07, from: "end" } }, 0.04);
        finishInTime();
      });

      // Runs before Next's own link handler, which skips clicks that are already handled.
      const onClick = (e: MouseEvent) => {
        const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
        if (!a || document.hidden || prefersReducedMotion()) return;
        const to = transitionTarget(e, { href: a.href, target: a.target, download: a.hasAttribute("download") }, location.href);
        if (!to) return;
        e.preventDefault();
        if (phase.current === "idle" || phase.current === "reveal") cover(to.href, to.label);
      };
      // Coming back from another site can restore this page exactly as it was left, curtain included.
      const onShow = (e: PageTransitionEvent) => e.persisted && rest();
      window.addEventListener("click", onClick, { capture: true });
      window.addEventListener("pageshow", onShow);
      return () => {
        window.removeEventListener("click", onClick, { capture: true });
        window.removeEventListener("pageshow", onShow);
        window.clearTimeout(timer.current);
      };
    },
    { scope: root, dependencies: [router] },
  );

  // The new page is in place: lift the curtain when it has stopped working.
  useEffect(() => {
    if (phase.current !== "swap") return;
    return whenSettled(() => reveal.current());
  }, [pathname]);

  return (
    <div ref={root} aria-hidden className="fire-curtain">
      {LAYERS.map((l, i) => (
        <div key={l.fill} className="fire-layer" style={{ color: l.fill }}>
          <svg className="fire-edge" viewBox={`0 0 ${FLAME_W} ${FLAME_H}`} preserveAspectRatio="xMidYMax slice">
            <path d={l.top} fill="currentColor" />
          </svg>
          <div className="fire-body">
            {i === LAYERS.length - 1 && (
              <>
                <div className="fire-film">
                  <canvas ref={strip} style={{ width: `${FRAMES * 100}%` }} />
                </div>
                <div className="fire-label">
                  <span className="block overflow-hidden">
                    <span className="fire-word eyebrow block">Now entering</span>
                  </span>
                  <span className="block overflow-hidden pb-[0.12em]">
                    <span ref={label} className="fire-word block font-heading text-5xl font-extrabold text-foreground first-letter:uppercase sm:text-7xl" />
                  </span>
                </div>
              </>
            )}
          </div>
          <svg className="fire-edge" viewBox={`0 0 ${FLAME_W} ${FLAME_H}`} preserveAspectRatio="xMidYMin slice">
            <path d={l.bottom} fill="currentColor" />
          </svg>
        </div>
      ))}
    </div>
  );
}
