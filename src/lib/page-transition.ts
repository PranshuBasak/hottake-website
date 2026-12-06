// Pure parts of the page transition (components/site/page-transition.tsx): which clicks get it, and its flame outline.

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

/** The name shown while a page opens. Pages without one (admin, /learn, files) change without the transition. */
export function pageLabel(pathname: string): string | undefined {
  if (LABELS[pathname]) return LABELS[pathname];
  if (pathname.startsWith("/games/")) return pathname.slice(7).replaceAll("-", " ");
  if (pathname.startsWith("/docs/")) return "Docs";
}

type Click = Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented">;
type Anchor = Pick<HTMLAnchorElement, "href" | "target"> & { download: boolean };

/**
 * Where a click on a link goes, if it should play the transition; otherwise null and the browser or Next handles the
 * click as usual (new tabs, downloads, other sites, #anchors, pages without a name, reading from doc to doc).
 */
export function transitionTarget(click: Click, anchor: Anchor, from: string): { href: string; label: string } | null {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (anchor.download || (anchor.target && anchor.target !== "_self")) return null;
  const here = new URL(from);
  const to = new URL(anchor.href, here);
  if (to.origin !== here.origin || to.pathname === here.pathname) return null;
  if (to.pathname.startsWith("/docs") && here.pathname.startsWith("/docs")) return null;
  const label = pageLabel(to.pathname);
  if (!label || !pageLabel(here.pathname)) return null;
  return { href: to.pathname + to.search + to.hash, label };
}

export const FLAME_W = 2400;
export const FLAME_H = 120;

/**
 * One row of flame tongues across FLAME_W × FLAME_H, the same for the same seed. `top` is filled below the outline (the
 * leading edge of a rising layer); `bottom` is filled above it, so the layer behind shows through as flames.
 */
export function flamePaths(seed: number): { top: string; bottom: string } {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const n = (v: number) => v.toFixed(1);
  let x = 0;
  let valley = FLAME_H * 0.85;
  let line = `M0 ${n(valley)}`;
  while (FLAME_W - x > 1) {
    const left = FLAME_W - x;
    const w = left < 150 ? left : 70 + rand() * 80;
    const tipY = 4 + rand() * FLAME_H * 0.5;
    const tipX = x + w * (0.52 + rand() * 0.3);
    const next = FLAME_H * (0.72 + rand() * 0.22);
    const rise = valley - tipY;
    line += `C${n(x + w * 0.34)} ${n(valley)} ${n(tipX - w * 0.3)} ${n(tipY + rise * 0.5)} ${n(tipX)} ${n(tipY)}`;
    line += `C${n(tipX - w * 0.04)} ${n(tipY + rise * 0.45)} ${n(x + w * 0.78)} ${n(next)} ${n(x + w)} ${n(next)}`;
    x += w;
    valley = next;
  }
  return { top: `${line}V${FLAME_H}H0Z`, bottom: `${line}V0H0Z` };
}
