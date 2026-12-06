// Why HotTake sends press COUNTERS and not "is it pressed?" flags. One button, two readers side by side:
// - counter reader: the SDK's InputTracker.read maths (web/sdk/screen-sdk.js): delta = (now − lastRead) & 0xff,
//   and a delta above 128 means the counter went backwards (reset), so it counts 0;
// - flag reader: a naive game that sees a press when the button is held now but wasn't at its last tick.
// The phone sends its state in packets; packets can be lost; the game reads once per tick.

export type Action = "tap" | "hold" | "release" | "send" | "lose" | "tick";

export type PressState = {
  /** The phone's wrapping press counter (0..255) and whether the button is down right now. */
  counter: number;
  held: boolean;
  /** The newest packet that reached the host/SDK. */
  wire: { c: number; held: boolean };
  /** The next packet sent will be lost. */
  loseNext: boolean;
  /** Counter reader: counter value at its last read. */
  lastRead: number;
  /** Flag reader: held state at its last tick. */
  prevHeld: boolean;
  taps: number;
  byCounter: number;
  byFlag: number;
  /** What the last tick saw, for the drawing. */
  lastTick: { delta: number; flag: boolean } | null;
  event: string;
};

export function initial(start = 254): PressState {
  const c = start & 0xff;
  return { counter: c, held: false, wire: { c, held: false }, loseNext: false, lastRead: c, prevHeld: false, taps: 0, byCounter: 0, byFlag: 0, lastTick: null, event: "Nothing pressed yet." };
}

/** InputTracker.read: presses since the last read, from two wrapping 8-bit counters. */
export function pressDelta(now: number, last: number): number {
  const d = (now - last) & 0xff;
  return d > 128 ? 0 : d;
}

export function apply(s: PressState, a: Action): PressState {
  switch (a) {
    case "tap": // down and up again before the next packet leaves: only the counter remembers it
      return { ...s, counter: (s.counter + 1) & 0xff, taps: s.taps + 1, event: `Quick tap: the counter steps to ${(s.counter + 1) & 0xff}, but the button is already up again.` };
    case "hold":
      if (s.held) return s;
      return { ...s, held: true, counter: (s.counter + 1) & 0xff, taps: s.taps + 1, event: `Button held down: counter ${(s.counter + 1) & 0xff}.` };
    case "release":
      return s.held ? { ...s, held: false, event: "Button released." } : s;
    case "lose":
      return { ...s, loseNext: !s.loseNext, event: s.loseNext ? "The next packet will arrive." : "The next packet will be lost on the Wi-Fi." };
    case "send":
      if (s.loseNext) return { ...s, loseNext: false, event: `A packet (counter ${s.counter}) was lost. Nobody retransmits it.` };
      return { ...s, wire: { c: s.counter, held: s.held }, event: `Packet arrived: counter ${s.counter}, button ${s.held ? "down" : "up"}.` };
    case "tick": {
      const delta = pressDelta(s.wire.c, s.lastRead);
      const flag = s.wire.held && !s.prevHeld;
      return {
        ...s,
        lastRead: s.wire.c,
        prevHeld: s.wire.held,
        byCounter: s.byCounter + delta,
        byFlag: s.byFlag + (flag ? 1 : 0),
        lastTick: { delta, flag },
        event: `Game tick: counter reader sees ${delta} press${delta === 1 ? "" : "es"} (${s.wire.c} − ${s.lastRead}); flag reader sees ${flag ? "a press" : "nothing"}.`,
      };
    }
  }
}

export const run = (actions: Action[], s = initial()) => actions.reduce(apply, s);

export type StoryStep = { actions: Action[]; say: string };

/** The guided story: wraps past 255, a lost packet, and a long hold that must count once. */
export const STORY: StoryStep[] = [
  { actions: [], say: "The counter starts at 254 on the phone and in the game. Watch what happens at 255." },
  { actions: ["tap"], say: "A quick tap, shorter than one packet interval: down and up before the next send." },
  { actions: ["send"], say: "The next packet carries counter 255 and 'button up'." },
  { actions: ["tick"], say: "The game's tick: the counter reader sees 255 − 254 = 1 press. The flag reader sees the button up and misses the tap." },
  { actions: ["tap", "tap"], say: "Two more quick taps. The counter wraps: 255 → 0 → 1." },
  { actions: ["lose", "send"], say: "That packet is lost on the Wi-Fi. Input travels unreliable, so nobody resends it." },
  { actions: ["send"], say: "16 ms later the next packet arrives with counter 1. The lost packet doesn't matter: the counter carries the history." },
  { actions: ["tick"], say: "(1 − 255) & 0xff = 2: both taps counted. The flag reader saw nothing again." },
  { actions: ["hold", "send", "tick"], say: "Now a long press: held down across a packet and a tick. Both readers see 1 press." },
  { actions: ["send", "tick"], say: "Still held at the next tick: the counter didn't move, so 0 presses. A held button isn't a new press." },
  { actions: ["release", "send", "tick"], say: "Released. Totals: 4 presses made, the counter reader counted 4, the flag reader only 1." },
];

/** State after story step `i` (all actions of steps 0..i applied). */
export function storyState(i: number): PressState {
  return STORY.slice(0, i + 1).reduce((s, step) => run(step.actions, s), initial());
}
