"use client";

import { useRef } from "react";
import { gsap, registerGsap, useGSAP } from "@/lib/motion";
import { frequency } from "@/lib/season/carols";
import type { Season } from "@/lib/season/season";
import { playBell } from "@/lib/sound";
import { cn } from "@/lib/utils";

registerGsap();

const BULBS: Record<Season, string[]> = {
  christmas: ["#ff5a4d", "#ffd07a", "#5fd69a", "#6fc3ff"],
  newyear: ["#ffd98a", "#7fd4ff", "#ffb13d", "#c79bff"],
};
/** Left to right the bulbs climb a C major scale, so you can pick out a tune on them. */
const SCALE = ["C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6", "D6", "E6", "F6", "G6", "A6", "B6", "C7", "D7", "E7", "F7", "G7", "A7"];
const SWAGS = 4;
const PER_SWAG = 5;
const SAG = 26;

/**
 * String lights hanging under the header. They scroll away with the page. Touching a bulb rings its note.
 * GSAP drops them in and swings them; the endless twinkle is a CSS opacity animation, which costs the page nothing.
 */
export function Lights({ season, moving }: { season: Season; moving: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!moving) return;
      gsap.from("[data-swag]", { yPercent: -170, duration: 1.8, ease: "elastic.out(1, 0.55)", stagger: 0.1 });
    },
    { scope: root, dependencies: [moving], revertOnUpdate: true },
  );

  const ring = (el: HTMLElement, note: string) => {
    playBell(frequency(note));
    if (!moving) return;
    gsap.fromTo(el, { rotation: gsap.utils.random([-26, 26]) }, { rotation: 0, duration: 1.6, ease: "elastic.out(1.2, 0.25)", overwrite: true });
  };

  return (
    <div ref={root} aria-hidden className="pointer-events-none absolute inset-x-0 top-[62px] z-40 flex h-14 overflow-x-clip">
      {Array.from({ length: SWAGS }, (_, s) => (
        <div key={s} data-swag className={cn("relative h-full flex-1", s > 1 && "hidden sm:block")}>
          <svg viewBox="0 0 100 56" preserveAspectRatio="none" className="absolute inset-0 size-full">
            <path d={`M0 1 Q50 ${SAG * 2 + 1} 100 1`} fill="none" stroke="#5b6f66" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          {Array.from({ length: PER_SWAG }, (_, i) => {
            const t = (i + 0.5) / PER_SWAG;
            const n = s * PER_SWAG + i;
            const color = BULBS[season][n % 4];
            return (
              <span
                key={i}
                data-bulb
                onPointerDown={(e) => ring(e.currentTarget, SCALE[n])}
                onPointerEnter={(e) => e.pointerType === "mouse" && e.buttons === 0 && ring(e.currentTarget, SCALE[n])}
                className="pointer-events-auto absolute -ml-2.5 flex w-5 origin-top cursor-pointer flex-col items-center"
                style={{ left: `${t * 100}%`, top: 4 * SAG * t * (1 - t) }}
              >
                <span className="h-1.5 w-1.5 rounded-[2px] bg-[#40524a]" />
                <span className="relative -mt-px h-3.5 w-2.5 rounded-[50%_50%_50%_50%/38%_38%_62%_62%]" style={{ background: `color-mix(in srgb, ${color} 55%, #10201a)` }}>
                  <span
                    className={cn("absolute inset-0 rounded-[inherit]", moving && "winter-twinkle")}
                    style={{ background: color, boxShadow: `0 0 12px 3px ${color}99`, animationDuration: `${1.8 + ((n * 7) % 10) / 6}s`, animationDelay: `${-((n * 13) % 20) / 6}s` }}
                  />
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
