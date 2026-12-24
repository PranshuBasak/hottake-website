"use client";

import { useSyncExternalStore } from "react";
import { Music, Pause, Snowflake } from "lucide-react";
import { isMusicPlaying, nowPlaying, startMusic, stopMusic, subscribeMusic } from "@/lib/season/music";
import type { Season } from "@/lib/season/season";
import { setEffects, useEffectsOn, useReducedMotion } from "@/lib/season/store";
import { cn } from "@/lib/utils";

const button =
  "grid size-11 place-items-center rounded-full border border-border bg-bg-1/90 shadow-xl backdrop-blur transition-colors hover:border-amber/50 focus-visible:outline-2 focus-visible:outline-amber";

/** Music starts only from here or from the hero's button. The snowflake pauses everything that moves, for anyone it bothers. */
export function SeasonDock({ season }: { season: Season }) {
  const playing = useSyncExternalStore(subscribeMusic, isMusicPlaying, () => false);
  const song = useSyncExternalStore(subscribeMusic, nowPlaying, () => null);
  const effects = useEffectsOn();
  const reduced = useReducedMotion();
  return (
    <div role="group" aria-label="Holiday music and effects" className="fixed right-3 bottom-3 z-40 grid gap-2">
      <button type="button" data-sound="custom" aria-pressed={playing} aria-label="Holiday music" title={playing ? `Pause ${song}` : "Play holiday music"} onClick={() => (playing ? stopMusic() : startMusic(season))} className={cn(button, playing && "text-amber")}>
        {playing ? <Pause className="size-4" aria-hidden /> : <Music className="size-4" aria-hidden />}
      </button>
      {!reduced && (
        <button type="button" aria-pressed={effects} aria-label="Snow and moving effects" title={effects ? "Pause the snow" : "Let it snow"} onClick={() => setEffects(!effects)} className={cn(button, !effects && "opacity-60")}>
          <Snowflake className={cn("size-4", effects && "text-[#9fd8ff]")} aria-hidden />
        </button>
      )}
    </div>
  );
}
