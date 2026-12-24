"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/motion";
import { stopMusic } from "@/lib/season/music";
import type { Season } from "@/lib/season/season";
import { CELEBRATE, useEffectsOn } from "@/lib/season/store";
import { playSound } from "@/lib/sound";
import { SeasonDock } from "./dock";
import { Lights } from "./lights";
import { Sky } from "./sky";
import { Sleigh } from "./sleigh";

/** Everything that moves or sounds this winter. Loaded after the page is idle, and only in season. */
export default function SeasonEffects({ season }: { season: Season }) {
  const moving = useEffectsOn();
  const home = usePathname() === "/";
  useEffect(() => stopMusic, []);
  return (
    <>
      <Lights season={season} moving={moving} />
      {moving && <SkyCanvas season={season} home={home} />}
      {moving && home && season === "christmas" && <Sleigh />}
      <SeasonDock season={season} />
    </>
  );
}

function SkyCanvas({ season, home }: { season: Season; home: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el?.getContext("2d")) return;
    const sky = new Sky(el);
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 2, ease: "none" });
    const calls: gsap.core.Tween[] = [];

    /** Rockets half a second or more apart: festive, and well under the three-flashes-a-second safety limit. */
    const show = (rockets: number, loud: boolean) => {
      for (let i = 0; i < rockets; i++) {
        calls.push(
          gsap.delayedCall(i * gsap.utils.random(0.5, 0.7), () => {
            sky.launch();
            if (loud && i % 2 === 0) playSound("firework");
          }),
        );
      }
    };
    const onCelebrate = (e: Event) => {
      if ((e as CustomEvent).detail === "midnight") show(24, true);
      else if (season === "newyear") show(5, true);
      else {
        sky.blizzard();
        playSound("gift");
      }
    };
    addEventListener(CELEBRATE, onCelebrate);

    if (season === "newyear" && home) {
      const next = () => {
        if (scrollY < innerHeight * 0.6 && !document.hidden) sky.launch();
        calls.push(gsap.delayedCall(gsap.utils.random(2.2, 5), next));
      };
      calls.push(gsap.delayedCall(1.5, next));
    }
    return () => {
      removeEventListener(CELEBRATE, onCelebrate);
      calls.forEach((c) => c.kill());
      gsap.killTweensOf(el);
      sky.destroy();
    };
  }, [season, home]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-30 size-full" />;
}
