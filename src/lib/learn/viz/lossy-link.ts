// The same stream of input packets over the same lossy Wi-Fi, delivered two ways:
// - "TCP" (what a WebSocket gives you): every packet arrives, in order. A lost packet is retransmitted after a
//   timeout, and every later packet that already arrived waits behind it: head-of-line blocking.
// - "Unreliable, unordered" (HotTake's WebRTC input channel: ordered:false, maxRetransmits:0): a lost packet is
//   simply gone and each packet is used the moment it lands. Input is state, so the next packet replaces it.
// One tick = one 16 ms send interval. Loss is decided per (packet, attempt) by a seeded hash, so both modes see the
// same first-attempt losses and the result never changes between renders.

export const TICK_MS = 16;

export type Options = { loss: number; seed: number; packets?: number; latency?: number; rto?: number };

export type Packet = {
  seq: number;
  sent: number;
  /** Ticks at which each TCP (re)transmission left, and whether it was lost. */
  attempts: { tick: number; lost: boolean }[];
  /** TCP: when the first successful copy arrived, and when the app got it (no earlier than the packet before). */
  tcpArrive: number;
  tcpDeliver: number;
  /** Unreliable: when it arrived, or null if lost. */
  udpArrive: number | null;
};

export type Sim = { packets: Packet[]; ticks: number; latency: number; rto: number };

/** Deterministic loss for one transmission attempt. */
export function lost(seed: number, seq: number, attempt: number, loss: number): boolean {
  let h = (seed ^ Math.imul(seq + 1, 0x9e3779b1) ^ Math.imul(attempt + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296 < loss;
}

export function simulate({ loss, seed, packets = 24, latency = 2, rto = 8 }: Options): Sim {
  const out: Packet[] = [];
  let prevDeliver = -Infinity;
  for (let seq = 0; seq < packets; seq++) {
    const attempts: Packet["attempts"] = [];
    let tick = seq;
    for (let a = 0; ; a++) {
      const isLost = a < 20 && lost(seed, seq, a, loss);
      attempts.push({ tick, lost: isLost });
      if (!isLost) break;
      tick += rto;
    }
    const tcpArrive = attempts[attempts.length - 1].tick + latency;
    const tcpDeliver = Math.max(tcpArrive, prevDeliver);
    prevDeliver = tcpDeliver;
    out.push({ seq, sent: seq, attempts, tcpArrive, tcpDeliver, udpArrive: attempts[0].lost ? null : seq + latency });
  }
  const ticks = Math.max(packets + latency, ...out.map((p) => p.tcpDeliver)) + 2;
  return { packets: out, ticks, latency, rto };
}

export type Status = "unsent" | "flight" | "lost" | "waiting" | "used";

/** What each packet is doing at tick `t`, in each mode. "waiting" = arrived but blocked behind a lost packet. */
export function statusAt(p: Packet, t: number, mode: "tcp" | "udp"): Status {
  if (t < p.sent) return "unsent";
  if (mode === "udp") {
    if (p.udpArrive === null) return "lost";
    return t >= p.udpArrive ? "used" : "flight";
  }
  if (t >= p.tcpDeliver) return "used";
  if (t >= p.tcpArrive) return "waiting";
  // Lost and not yet resent, or a copy in the air.
  const current = [...p.attempts].reverse().find((a) => a.tick <= t);
  return current?.lost && t >= current.tick + 1 ? "lost" : "flight";
}

/** The newest packet the game can use at tick `t` (null = nothing yet). */
export function newestAt(sim: Sim, t: number, mode: "tcp" | "udp"): number | null {
  let best: number | null = null;
  for (const p of sim.packets) if (statusAt(p, t, mode) === "used") best = p.seq;
  return best;
}

/** How old (ms) the input the game is using at tick `t` is. */
export function ageAt(sim: Sim, t: number, mode: "tcp" | "udp"): number | null {
  const n = newestAt(sim, t, mode);
  return n === null ? null : (t - sim.packets[n].sent) * TICK_MS;
}

/** Worst and average input age while packets are flowing. Nothing usable yet counts as old as the stream. */
export function stats(sim: Sim, mode: "tcp" | "udp") {
  const ages: number[] = [];
  for (let t = sim.latency; t < sim.packets.length + sim.latency; t++) ages.push(ageAt(sim, t, mode) ?? t * TICK_MS);
  const max = ages.length ? Math.max(...ages) : 0;
  const avg = ages.length ? ages.reduce((x, y) => x + y, 0) / ages.length : 0;
  return { max, avg: Math.round(avg) };
}
