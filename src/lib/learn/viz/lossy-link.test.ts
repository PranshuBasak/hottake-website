import { describe, expect, it } from "vitest";
import { TICK_MS, ageAt, lost, newestAt, simulate, stats, statusAt } from "./lossy-link";

describe("lossy link", () => {
  it("with no loss both modes deliver everything after the latency", () => {
    const sim = simulate({ loss: 0, seed: 1 });
    for (const p of sim.packets) {
      expect(p.attempts).toHaveLength(1);
      expect(p.tcpDeliver).toBe(p.sent + 2);
      expect(p.udpArrive).toBe(p.sent + 2);
    }
    expect(stats(sim, "tcp")).toEqual(stats(sim, "udp"));
    expect(ageAt(sim, 10, "udp")).toBe(2 * TICK_MS);
  });

  it("is deterministic and loss rises with the slider", () => {
    expect(simulate({ loss: 0.2, seed: 9 })).toEqual(simulate({ loss: 0.2, seed: 9 }));
    const count = (loss: number) => [...Array(2000).keys()].filter((i) => lost(5, i, 0, loss)).length;
    expect(count(0)).toBe(0);
    expect(count(0.1)).toBeGreaterThan(120);
    expect(count(0.1)).toBeLessThan(280);
    expect(count(0.3)).toBeGreaterThan(count(0.1));
  });

  it("TCP delivers in order: a lost packet holds back everything behind it", () => {
    const sim = simulate({ loss: 0.25, seed: 3 });
    const first = sim.packets.find((p) => p.attempts[0].lost)!;
    expect(first).toBeDefined();
    expect(first.tcpArrive).toBe(first.sent + sim.rto + sim.latency);
    const next = sim.packets[first.seq + 1];
    if (!next.attempts[0].lost) {
      expect(next.tcpArrive).toBeLessThan(first.tcpArrive);
      expect(next.tcpDeliver).toBe(first.tcpDeliver);
      expect(statusAt(next, next.tcpArrive, "tcp")).toBe("waiting");
    }
    for (let i = 1; i < sim.packets.length; i++) expect(sim.packets[i].tcpDeliver).toBeGreaterThanOrEqual(sim.packets[i - 1].tcpDeliver);
  });

  it("unreliable delivery drops the lost packet and moves on", () => {
    const sim = simulate({ loss: 0.25, seed: 3 });
    const gone = sim.packets.find((p) => p.udpArrive === null)!;
    expect(statusAt(gone, gone.sent + 5, "udp")).toBe("lost");
    // A moment after the next packet lands, the game is on fresh input again.
    const after = sim.packets[gone.seq + 1];
    if (after.udpArrive !== null) expect(newestAt(sim, after.udpArrive, "udp")).toBe(after.seq);
  });

  it("under loss, input on the unreliable channel is never older, and its worst case is far better", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const sim = simulate({ loss: 0.2, seed });
      // While the phone keeps sending (after the stream ends, a lost last packet is never superseded).
      for (let t = 0; t < sim.packets.length + sim.latency; t++) {
        const u = ageAt(sim, t, "udp");
        const c = ageAt(sim, t, "tcp");
        if (u !== null && c !== null) expect(u).toBeLessThanOrEqual(c);
      }
      expect(stats(sim, "udp").max).toBeLessThan(stats(sim, "tcp").max);
    }
  });
});
