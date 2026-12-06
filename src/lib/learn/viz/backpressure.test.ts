import { describe, expect, it } from "vitest";
import { CAPACITY, PHONE_QUEUE, SHELL_QUEUE, simulate } from "./backpressure";

describe("backpressure (hub.rs)", () => {
  it("uses the real constants in its explanation", () => {
    expect([PHONE_QUEUE, SHELL_QUEUE]).toEqual([512, 16384]);
  });

  it("a reader as fast as the producer keeps both queues empty, nobody is cut off", () => {
    const run = simulate({ read: 3 });
    expect(run.every((t) => t.phone.len === 0 && t.shell.len === 0 && t.shell.dropped === 0 && t.phone.cancelledAt === null)).toBe(true);
  });

  it("a phone that stops reading fills its queue and is cancelled, never growing past capacity", () => {
    const run = simulate({ read: 0 });
    const cut = run.find((t) => t.phone.cancelledAt !== null)!;
    expect(cut).toBeDefined();
    expect(run.every((t) => t.phone.len <= CAPACITY)).toBe(true);
    // 3 frames a tick: the 17th frame finds 16 queued, in tick 6.
    expect(cut.phone.cancelledAt).toBe(6);
    expect(run.at(-1)!.phone.len).toBe(0);
  });

  it("the shell queue drops frames instead and keeps its connection", () => {
    const run = simulate({ read: 0 });
    const last = run.at(-1)!;
    expect(last.shell.len).toBe(CAPACITY);
    expect(last.shell.dropped).toBe(3 * (run.length - 1) - CAPACITY);
  });

  it("a slow reader only falls behind gradually", () => {
    const run = simulate({ read: 2, ticks: 10 });
    expect(run.map((t) => t.phone.len)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(simulate({ read: 2, ticks: 40 }).some((t) => t.phone.cancelledAt !== null)).toBe(true);
  });
});
