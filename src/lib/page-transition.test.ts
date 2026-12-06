import { describe, expect, it } from "vitest";
import { FLAME_H, FLAME_W, flamePaths, pageLabel, transitionTarget } from "./page-transition";

const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
const link = (href: string, extra: { target?: string; download?: boolean } = {}) => ({ href, target: "", download: false, ...extra });
const home = "https://hottake.test/";

describe("transitionTarget", () => {
  it("plays between named pages and keeps the query and hash", () => {
    expect(transitionTarget(click, link("/games"), home)).toEqual({ href: "/games", label: "Game shelf" });
    expect(transitionTarget(click, link("/how-to-play?x=1#faq"), home)).toEqual({ href: "/how-to-play?x=1#faq", label: "How to play" });
    expect(transitionTarget(click, link("/games/coin-clash"), `${home}games`)?.label).toBe("coin clash");
  });

  it("leaves new tabs, modified clicks and handled clicks alone", () => {
    expect(transitionTarget({ ...click, ctrlKey: true }, link("/games"), home)).toBeNull();
    expect(transitionTarget({ ...click, metaKey: true }, link("/games"), home)).toBeNull();
    expect(transitionTarget({ ...click, button: 1 }, link("/games"), home)).toBeNull();
    expect(transitionTarget({ ...click, defaultPrevented: true }, link("/games"), home)).toBeNull();
    expect(transitionTarget(click, link("/games", { target: "_blank" }), home)).toBeNull();
    expect(transitionTarget(click, link("/games", { download: true }), home)).toBeNull();
  });

  it("leaves other sites, anchors, files and unnamed pages alone", () => {
    expect(transitionTarget(click, link("https://github.com/games"), home)).toBeNull();
    expect(transitionTarget(click, link("mailto:a@b.c"), home)).toBeNull();
    expect(transitionTarget(click, link("/#faq"), home)).toBeNull();
    expect(transitionTarget(click, link("/api/download"), home)).toBeNull();
    expect(transitionTarget(click, link("/learn"), home)).toBeNull();
    expect(transitionTarget(click, link("/games"), `${home}admin`)).toBeNull();
  });

  it("doesn't interrupt reading from one doc to the next", () => {
    expect(transitionTarget(click, link("/docs/manifest"), `${home}docs`)).toBeNull();
    expect(transitionTarget(click, link("/docs/manifest"), home)?.label).toBe("Docs");
  });
});

it("names only public pages", () => {
  expect(pageLabel("/")).toBe("Lobby");
  expect(pageLabel("/admin")).toBeUndefined();
});

it("draws the same closed flame outline every time, inside its box", () => {
  const a = flamePaths(7);
  expect(a).toEqual(flamePaths(7));
  expect(a).not.toEqual(flamePaths(8));
  expect(a.top.endsWith(`V${FLAME_H}H0Z`)).toBe(true);
  expect(a.bottom.endsWith("V0H0Z")).toBe(true);
  const nums = a.bottom.replace(/[A-Z]/g, " ").trim().split(/\s+/).map(Number).slice(0, -2);
  const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
  expect(Math.max(...xs)).toBeCloseTo(FLAME_W, 0);
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...ys)).toBeLessThanOrEqual(FLAME_H);
});
