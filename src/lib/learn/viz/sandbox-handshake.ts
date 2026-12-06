// The shell ↔ game handshake and watchdog from web/shell/game-frame.js and web/sdk/screen-sdk.js, as a list of
// events on a simulated clock. Pure: the heartbeat and both timeouts are computed from the real constants.

export const READY_TIMEOUT_MS = 30000;
export const HEARTBEAT_MS = 2000;
export const HUNG_AFTER_MS = 5000;

export type Side = "shell" | "game" | "both";
export type Event = {
  /** Simulated time since the iframe was created, ms. */
  t: number;
  from: Side;
  /** Arrow direction for messages; null for something that happens on one side. */
  to: Side | null;
  title: string;
  /** The message on the MessagePort (or postMessage), as code. */
  message?: string;
  what: string;
  /** How the game frame looks to the platform after this event. */
  state: "loading" | "connected" | "ready" | "ended" | "crashed";
};

export type Options = {
  /** The game's main thread freezes at this time (ms) and never answers again. */
  hangAt?: number;
  /** The game never calls party.ready(). */
  neverReady?: boolean;
};

const LOAD_AT = 300;
const READY_AT = 1200;
const INPUT_AT = 2500;
const END_AT = 9000;

/** Builds the timeline. Heartbeats tick every 2 s from creation and only ping once the game is ready. */
export function timeline({ hangAt, neverReady = false }: Options = {}): Event[] {
  const ev: Event[] = [
    {
      t: 0,
      from: "shell",
      to: null,
      title: "Shell creates the iframe",
      message: '<iframe sandbox="allow-scripts allow-same-origin" src="http://127.0.0.1:47802/games/coin-clash/index.html">',
      what: "The game loads from the games origin, a different origin from the host screen. The 30 s ready timer and the 2 s heartbeat start now.",
      state: "loading",
    },
    {
      t: LOAD_AT,
      from: "shell",
      to: "game",
      title: "Load: the shell offers a private port",
      message: 'iframe.contentWindow.postMessage({ type: "hottake:connect" }, gamesOrigin, [channel.port2])',
      what: "On the iframe's load event the shell makes a MessageChannel, keeps port1 and transfers port2 to the game, addressed to the games origin only.",
      state: "loading",
    },
    {
      t: LOAD_AT + 5,
      from: "game",
      to: "shell",
      title: "The SDK checks who is calling, then says hello back",
      message: 'if (ev.source !== window.parent || ev.data?.type !== "hottake:connect" || !ev.ports?.[0]) return;\nport.postMessage({ t: "connect", sdk: 1 })',
      what: "Party.connect() accepts the port only from its parent window. From here on everything travels over that private port.",
      state: "loading",
    },
    {
      t: LOAD_AT + 10,
      from: "shell",
      to: "game",
      title: "Shell sends hello, then anything that was waiting",
      message: '{ t: "hello", sdk: 1, players: [...], settings: {}, layout, debug, leader, tournament }',
      what: "The players as of now, the default controller layout, the leader and the tournament flag. A player who joined while the iframe was loading was queued; that event is sent right after.",
      state: "connected",
    },
    {
      t: LOAD_AT + 20,
      from: "game",
      to: "shell",
      title: "Party.connect() resolves; the game loads",
      message: 'party.loading(0.5)  →  { t: "loading", p: 0.5 }',
      what: "The game sets itself up and may report loading progress, which moves the host screen's loader bar.",
      state: "connected",
    },
  ];

  let readyAt: number | null = null;
  if (!neverReady) {
    readyAt = READY_AT;
    ev.push({
      t: READY_AT,
      from: "game",
      to: "shell",
      title: "Game is ready",
      message: '{ t: "ready" }',
      what: "Well within 30 s. The shell clears the ready timer, hides the loader and sends the volume. Heartbeats now count.",
      state: "ready",
    });
  }

  const hung = (t: number) => hangAt !== undefined && t >= hangAt;
  let lastPong = readyAt ?? 0;
  let n = 0;
  let inputDone = false;
  const limit = neverReady ? READY_TIMEOUT_MS : END_AT;
  for (let t = HEARTBEAT_MS; t <= limit; t += HEARTBEAT_MS) {
    if (!inputDone && readyAt !== null && INPUT_AT < t && !hung(INPUT_AT)) {
      inputDone = true;
      ev.push({
        t: INPUT_AT,
        from: "shell",
        to: "game",
        title: "Input arrives",
        message: '{ t: "in", id: "pX7…", b: 1, x: 0, y: 0, x2: 0, y2: 0, c: [7, 0, 0, 0], s: 300 }',
        what: "Phone input becomes a message on the port. The SDK's InputTracker stores it; the game reads it on its next fixed step.",
        state: "ready",
      });
    }
    if (hangAt !== undefined && hangAt < t && !ev.some((e) => e.title.startsWith("The game freezes"))) {
      ev.push({
        t: hangAt,
        from: "game",
        to: null,
        title: "The game freezes",
        message: "while (true) { /* a bug */ }",
        what: "The game's main thread is stuck. Nothing it does reaches the shell any more, including its automatic pongs.",
        state: "ready",
      });
    }
    if (readyAt === null) continue; // heartbeat() returns early until the game is ready
    if (t - lastPong > HUNG_AFTER_MS) {
      ev.push({
        t,
        from: "shell",
        to: null,
        title: "Watchdog: stopped responding",
        message: 'crash("stopped responding")  →  toast, endGame(null)',
        what: `No pong for ${((t - lastPong) / 1000).toFixed(0)} s (more than 5). The shell destroys the iframe and everyone is back in the lobby. A broken game can never freeze the party.`,
        state: "crashed",
      });
      return ev.sort((a, b) => a.t - b.t);
    }
    n++;
    const answered = !hung(t);
    if (answered) lastPong = t;
    ev.push({
      t,
      from: "shell",
      to: "game",
      title: answered ? `Heartbeat ${n}: ping, pong` : `Heartbeat ${n}: ping, no answer`,
      message: answered ? `{ t: "ping", n: ${n} }  →  { t: "pong", n: ${n} }` : `{ t: "ping", n: ${n} }  →  (silence)`,
      what: answered
        ? "The SDK answers pings by itself, so a game that is running never has to think about it."
        : `Last pong ${((t - lastPong) / 1000).toFixed(0)} s ago. The shell keeps pinging until the gap passes 5 s.`,
      state: "ready",
    });
  }

  if (neverReady) {
    ev.push({
      t: READY_TIMEOUT_MS,
      from: "shell",
      to: null,
      title: "Watchdog: never became ready",
      message: 'crash("did not become ready in time")  →  toast, endGame(null)',
      what: "30 s without ready(): perhaps a script error at start-up. No pings were ever sent, because heartbeats only start once a game is ready.",
      state: "crashed",
    });
  } else {
    ev.push({
      t: END_AT,
      from: "game",
      to: "shell",
      title: "Round over",
      message: 'party.end({ scores: { pA: 12, pB: 9 } })  →  { t: "end", scores }',
      what: "The shell destroys the frame (timers cleared, port closed, iframe removed) and shows the results in the lobby.",
      state: "ended",
    });
  }
  return ev.sort((a, b) => a.t - b.t);
}

/** The watchdog clock at event `i`: the ready timer before ready(), the time since the last pong after it. */
export function meters(ev: Event[], i: number): { kind: "ready" | "pong"; ms: number; limit: number } {
  const now = ev[i].t;
  const ready = ev.slice(0, i + 1).find((e) => e.message === '{ t: "ready" }');
  if (!ready) return { kind: "ready", ms: now, limit: READY_TIMEOUT_MS };
  const pongs = ev.slice(0, i + 1).filter((e) => e.title.endsWith("ping, pong"));
  const last = pongs.length ? pongs[pongs.length - 1].t : ready.t;
  return { kind: "pong", ms: now - last, limit: HUNG_AFTER_MS };
}
