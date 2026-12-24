"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { gsap, registerGsap, useGSAP } from "@/lib/motion";
import { CELEBRATE } from "@/lib/season/store";

registerGsap();

const GIFTS = ["#ff5a4d", "#5fd69a", "#ffd07a"];

/** One reindeer, drawn facing right with its feet at y=52. */
function Reindeer({ x, nose }: { x: number; nose?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g data-legs stroke="#d9b48a" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M8 38 L2 50" />
        <path d="M12 39 L10 51" />
        <path d="M26 38 L34 48" />
        <path d="M23 39 L27 51" />
      </g>
      <ellipse cx="17" cy="33" rx="13" ry="7" fill="#c99b6b" />
      <path d="M25 31 L33 17 L39 21 L31 35 Z" fill="#c99b6b" />
      <ellipse cx="38" cy="18" rx="7" ry="4.2" transform="rotate(14 38 18)" fill="#d9b48a" />
      <path d="M33 14 C30 8 33 4 31 1 M32 8 L27 5 M36 14 C36 8 40 6 39 2 M37 8 L42 6" stroke="#f0dcbf" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <circle cx="39" cy="16.6" r="0.9" fill="#1a120d" />
      <circle cx="44.6" cy="19.8" r={nose ? 2.6 : 1.5} fill={nose ? "#ff4a3d" : "#3a2a20"} />
      {nose && <circle cx="44.6" cy="19.8" r="6" fill="#ff4a3d" opacity="0.35" />}
      <path d="M4 30 C1 28 2 26 1 25" stroke="#f0dcbf" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

/** Santa crosses the hero every half minute or so and drops a few presents. The hero greeting calls him back. */
export function Sleigh() {
  // Behind the hero's words and laptop, so he never covers anything you want to read.
  const sky = document.getElementById("winter-sky");
  return sky && createPortal(<Flight />, sky);
}

function Flight() {
  const root = useRef<HTMLDivElement>(null);
  const sleigh = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = sleigh.current!;
      // Two poses, six changes a second: a smooth trot would repaint the whole drawing on every frame.
      const legs = gsap.utils.toArray("[data-legs]");
      const trot = gsap
        .timeline({ paused: true, repeat: -1 })
        .set(legs, { rotation: 8, svgOrigin: "17 38" }, 0)
        .set(legs, { rotation: -5, svgOrigin: "17 38" }, 0.16)
        .set({}, {}, 0.32);

      const fly = gsap.timeline({ paused: true, onStart: () => void trot.play(), onComplete: () => void trot.pause() });
      const width = () => innerWidth;
      fly
        .set(el, { autoAlpha: 1 })
        .fromTo(el, { x: -320 }, { x: () => width() + 60, duration: 13, ease: "none" }, 0)
        .fromTo(el, { y: 90, rotation: -7 }, { y: 10, rotation: 0, duration: 6.5, ease: "sine.out" }, 0)
        .to(el, { y: 70, rotation: 6, duration: 6.5, ease: "sine.in" }, 6.5)
        .set(el, { autoAlpha: 0 });
      for (const at of [3.4, 6.2, 9]) fly.call(() => dropGift(root.current!, el), undefined, at);

      const pass = () => {
        // Only over the top of the page, and never twice at once.
        if (scrollY < innerHeight * 0.6 && !fly.isActive()) fly.invalidate().restart();
      };
      const onCelebrate = () => {
        if (!fly.isActive()) return pass();
        for (let i = 0; i < 6; i++) gsap.delayedCall(i * 0.14, () => root.current && dropGift(root.current, el));
      };
      const timer = gsap.to({}, { duration: 34, repeat: -1, onRepeat: pass });
      gsap.delayedCall(2.5, pass);
      addEventListener(CELEBRATE, onCelebrate);
      return () => {
        timer.kill();
        removeEventListener(CELEBRATE, onCelebrate);
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} aria-hidden className="absolute inset-x-0 top-24 h-[calc(100svh-6rem)] overflow-hidden">
      <div ref={sleigh} className="invisible absolute top-0 left-0 w-[190px] will-change-transform sm:w-[270px]">
        <svg viewBox="0 0 270 62" className="w-full overflow-visible">
          <path d="M82 34 C120 24 180 40 232 30" stroke="#ffd07a" strokeWidth="1.2" fill="none" />
          <Reindeer x={104} />
          <Reindeer x={158} />
          <Reindeer x={212} nose />
          {/* sack, Santa, sleigh */}
          <path d="M14 34 C8 20 18 9 30 12 C42 10 46 24 42 34 Z" fill="#8a5a34" />
          <path d="M24 13 L36 13" stroke="#ffd07a" strokeWidth="2" strokeLinecap="round" />
          <path d="M44 38 C44 24 50 18 58 18 C67 18 71 27 71 38 Z" fill="#e23b32" />
          <path d="M55 27 L73 32" stroke="#e23b32" strokeWidth="5" strokeLinecap="round" />
          <circle cx="74" cy="32.5" r="2.6" fill="#fff" />
          <circle cx="60" cy="13" r="6" fill="#f3c9a5" />
          <path d="M55 15 C55 24 66 26 67 15 C64 18 58 18 55 15 Z" fill="#fff" />
          <path d="M53 10 C54 1 63 0 66 6 L49 3 Z" fill="#e23b32" />
          <path d="M53 10.5 L67 8.5" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="48.5" cy="3.5" r="2.8" fill="#fff" />
          <path d="M4 24 C4 44 14 48 28 48 L72 48 C82 48 88 40 87 28 C84 34 80 36 74 36 L20 36 C12 36 9 31 4 24 Z" fill="#b8241d" />
          <path d="M6 57 L76 57 C90 57 94 48 90 42 M24 48 L22 57 M64 48 L66 57" stroke="#ffd07a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      </div>
    </div>
  );
}

function dropGift(root: HTMLElement, from: HTMLElement) {
  const area = root.getBoundingClientRect();
  const s = from.getBoundingClientRect();
  if (s.right < 0 || s.left > area.width) return;
  const gift = document.createElement("div");
  const color = gsap.utils.random(GIFTS);
  gift.className = "absolute top-0 left-0 size-5 rounded-[3px] shadow-lg";
  gift.style.background = `linear-gradient(90deg, transparent 40%, #fff 40% 60%, transparent 60%), linear-gradient(transparent 40%, #fff 40% 60%, transparent 60%), ${color}`;
  root.appendChild(gift);
  const x = s.left - area.left + 30;
  const y = s.top - area.top + 40;
  gsap
    .timeline({ onComplete: () => gift.remove() })
    .set(gift, { x, y, rotation: gsap.utils.random(-30, 30) })
    .to(gift, { x: x + gsap.utils.random(20, 130), rotation: `+=${gsap.utils.random(120, 320)}`, duration: 2.2, ease: "power1.out" }, 0)
    .to(gift, { y: area.height - 26, duration: 2.2, ease: "bounce.out" }, 0)
    .to(gift, { autoAlpha: 0, scale: 0.4, duration: 0.6, ease: "power2.in" }, 3.6);
}
