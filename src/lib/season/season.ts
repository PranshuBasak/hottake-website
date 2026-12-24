/**
 * The winter theme turns itself on and off by the visitor's own calendar:
 * Christmas from 1 to 26 December, New Year from 27 December to 6 January.
 * `?season=christmas`, `?season=newyear` or `?season=off` previews any of them until the next full page load.
 */
export type Season = "christmas" | "newyear";

export function seasonFor(date: Date): Season | null {
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 11) return day <= 26 ? "christmas" : "newyear";
  if (month === 0 && day <= 6) return "newyear";
  return null;
}

/**
 * Runs before first paint (see layout.tsx) and puts `data-season` on <html>, so static pages can be built once
 * and never flash the wrong colours. Must give the same answer as seasonFor; season.test.ts checks every day of a year.
 */
export const SEASON_SCRIPT = `try{var q=/[?&]season=(christmas|newyear|off)(&|$)/.exec(location.search),d=new Date(),m=d.getMonth(),n=d.getDate(),s=q?q[1]:m===11?(n<=26?"christmas":"newyear"):m===0&&n<=6?"newyear":"off";if(s!=="off")document.documentElement.setAttribute("data-season",s)}catch(e){}`;

/** The season this page load settled on, or null outside the holidays (and on the server). */
export function currentSeason(): Season | null {
  if (typeof document === "undefined") return null;
  const s = document.documentElement.dataset.season;
  return s === "christmas" || s === "newyear" ? s : null;
}

/** The year being counted down to in December, or being celebrated in January. */
export function partyYear(now: Date): number {
  return now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
}

/** Milliseconds until midnight on 1 January, local time. 0 once the new year has arrived. */
export function msToNewYear(now: Date): number {
  if (now.getMonth() === 0) return 0;
  return Math.max(0, new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime());
}

export type Countdown = { days: number; hours: number; minutes: number; seconds: number };

export function splitCountdown(ms: number): Countdown {
  const s = Math.ceil(ms / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}
