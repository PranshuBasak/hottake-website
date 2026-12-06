import { describe, expect, it } from "vitest";
import { HEARTBEAT_MS, HUNG_AFTER_MS, meters, READY_TIMEOUT_MS, timeline } from "./sandbox-handshake";

describe("sandbox handshake (web/shell/game-frame.js)", () => {
  it("normal run: connect, hello, ready, heartbeats, input, end — in time order", () => {
    const ev = timeline();
    const titles = ev.map((e) => e.title);
    expect(titles[0]).toMatch(/creates the iframe/);
    expect(ev.findIndex((e) => e.message?.includes("hottake:connect"))).toBeLessThan(ev.findIndex((e) => e.message?.includes('t: "hello"')));
    expect(ev.some((e) => e.message?.includes('t: "in"'))).toBe(true);
    expect(ev.at(-1)!.state).toBe("ended");
    for (let i = 1; i < ev.length; i++) expect(ev[i].t).toBeGreaterThanOrEqual(ev[i - 1].t);
    const beats = ev.filter((e) => e.title.startsWith("Heartbeat"));
    beats.forEach((b, i) => expect(b.t).toBe((i + 1) * HEARTBEAT_MS));
    expect(ev.some((e) => e.state === "crashed")).toBe(false);
  });

  it("a game that hangs is unloaded at the first heartbeat more than 5 s after its last pong", () => {
    const hangAt = 3000;
    const ev = timeline({ hangAt });
    const crash = ev.find((e) => e.state === "crashed")!;
    const lastPong = Math.max(...ev.filter((e) => e.title.endsWith("ping, pong")).map((e) => e.t));
    expect(lastPong).toBe(2000);
    expect(crash.t).toBe(8000);
    expect(crash.t - lastPong).toBeGreaterThan(HUNG_AFTER_MS);
    expect(crash.t - HEARTBEAT_MS - lastPong).toBeLessThanOrEqual(HUNG_AFTER_MS);
    expect(ev.at(-1)).toBe(crash);
  });

  it("a game that never calls ready() is unloaded at 30 s and is never pinged", () => {
    const ev = timeline({ neverReady: true });
    expect(ev.at(-1)!.t).toBe(READY_TIMEOUT_MS);
    expect(ev.at(-1)!.state).toBe("crashed");
    expect(ev.some((e) => e.title.startsWith("Heartbeat"))).toBe(false);
    expect(ev.some((e) => e.message === '{ t: "ready" }')).toBe(false);
  });

  it("the watchdog meter passes its limit exactly at the crash", () => {
    const hang = timeline({ hangAt: 3000 });
    const crash = hang.length - 1;
    expect(meters(hang, crash)).toEqual({ kind: "pong", ms: 6000, limit: HUNG_AFTER_MS });
    expect(meters(hang, crash - 1).ms).toBeLessThanOrEqual(HUNG_AFTER_MS);
    const never = timeline({ neverReady: true });
    expect(meters(never, never.length - 1)).toEqual({ kind: "ready", ms: READY_TIMEOUT_MS, limit: READY_TIMEOUT_MS });
  });
});
