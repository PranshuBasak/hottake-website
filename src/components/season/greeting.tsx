"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Music, PartyPopper, Pause, TreePine } from "lucide-react";
import { isMusicPlaying, nowPlaying, startMusic, stopMusic, subscribeMusic } from "@/lib/season/music";
import { msToNewYear, partyYear, splitCountdown } from "@/lib/season/season";
import { celebrate, useSeason } from "@/lib/season/store";

const pill =
  "min-h-9 items-center gap-2.5 rounded-full border px-4 py-1.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-amber";

const two = (n: number) => String(n).padStart(2, "0");

/** The hero's holiday line, with a live countdown to midnight on 31 December. Pressing it sets off the effects; the note next to it plays the music. */
export function SeasonGreeting() {
  const season = useSeason();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (!season) return;
    let left = msToNewYear(new Date());
    const tick = () => {
      const date = new Date();
      const ms = msToNewYear(date);
      if (left > 0 && ms === 0) celebrate("midnight");
      left = ms;
      setNow(date);
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [season]);

  const playing = useSyncExternalStore(subscribeMusic, isMusicPlaying, () => false);
  const song = useSyncExternalStore(subscribeMusic, nowPlaying, () => null);
  const ms = now ? msToNewYear(now) : 0;
  const t = splitCountdown(ms);
  return (
    <div className="season-only mb-4 flex flex-wrap gap-2">
      <button type="button" data-sound="custom" onClick={() => celebrate()} className={`${pill} inline-flex border-amber/40 bg-[color-mix(in_srgb,var(--amber)_12%,var(--bg-0))] text-amber hover:bg-[color-mix(in_srgb,var(--amber)_22%,var(--bg-0))]`}>
      <TreePine className="season-christmas size-4" aria-hidden />
      <PartyPopper className="season-newyear size-4" aria-hidden />
      <span className="season-christmas">Merry Christmas!</span>
      <span className="season-newyear">Happy New Year{now && ms === 0 ? ` ${partyYear(now)}` : ""}!</span>
      {/* Holds the countdown's place until the browser knows the time, so nothing jumps. */}
      {!now && <span aria-hidden className="invisible font-mono text-xs font-semibold whitespace-nowrap">0000 in 0d 00:00:00</span>}
      {now && ms > 0 && (
        <span role="timer" aria-label={`${t.days} days until ${partyYear(now)}`} className="font-mono text-xs font-semibold whitespace-nowrap text-foreground tabular-nums">
          {partyYear(now)} in {t.days > 0 && `${t.days}d `}
          {two(t.hours)}:{two(t.minutes)}:{two(t.seconds)}
        </span>
      )}
    </button>
    <button
      type="button"
      data-sound="custom"
      aria-pressed={playing}
      onClick={() => (playing ? stopMusic() : season && startMusic(season))}
      className={`${pill} inline-flex border-border bg-bg-0 hover:border-amber/50`}
    >
      {playing ? <Pause className="size-4" aria-hidden /> : <Music className="size-4" aria-hidden />}
      {playing ? song : <><span className="season-christmas">Play carols</span><span className="season-newyear">Play music</span></>}
    </button>
    </div>
  );
}
