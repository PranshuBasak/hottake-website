"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useSeason } from "@/lib/season/store";

const Effects = dynamic(() => import("./season-effects"), { ssr: false });

/** Outside the holidays this renders nothing and downloads nothing. In season it waits for the page to settle first. */
export function SeasonLayer() {
  const season = useSeason();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!season) return;
    let idle = 0;
    const go = () => setReady(true);
    const start = () => {
      idle = "requestIdleCallback" in window ? window.requestIdleCallback(go, { timeout: 2500 }) : (setTimeout(go, 600) as unknown as number);
    };
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
    return () => {
      removeEventListener("load", start);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, [season]);

  return season && ready ? <Effects season={season} /> : null;
}
