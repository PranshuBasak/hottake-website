// How a phone's link goes from WebSocket to WebRTC and back, from web/controller/net.js and rtc-retry.js and
// crates/host-core/src/phone.rs and rtc.rs. A pure list of states; the component only draws them.

export const ICE_GATHER_TIMEOUT_MS = { lan: 1500, online: 3000 } as const;
export const HOST_GATHER_TIMEOUT_MS = 3000;
export const PING_INTERVAL_MS = 500;
export const RTC_RETRY_DELAYS_MS = [1000, 2000, 5000, 10000, 20000];
export const RTC_OPEN_TIMEOUT_MS = 10000;
export const STUN = "stun:stun.cloudflare.com:3478";

/** rtc-retry.js: the delay before retry number `attempt` (0-based); it stays at 20 s after the fifth. */
export const retryDelay = (attempt: number) => RTC_RETRY_DELAYS_MS[Math.min(attempt, RTC_RETRY_DELAYS_MS.length - 1)];

/** Which way phone input packets travel right now. */
export type InputPath = "none" | "ws" | "rtc";

export type RtcState = {
  t: number;
  from: "phone" | "host" | null;
  to: "phone" | "host" | null;
  /** What crosses the wire (or happens on one side). */
  label: string;
  /** Code-ish detail of the message or call. */
  detail: string;
  caption: string;
  /** The phone's `path` and the host's Path for this player. */
  phonePath: InputPath;
  hostPath: "-" | "WebSocket" | "WebRtc";
  /** Transport the message itself uses. */
  carrier: "ws" | "rtc" | "udp" | "local";
};

export type RtcOptions = { online: boolean; blockUdp: boolean };

export function rtcStates({ online, blockUdp }: RtcOptions): RtcState[] {
  const gather = online ? ICE_GATHER_TIMEOUT_MS.online : ICE_GATHER_TIMEOUT_MS.lan;
  const ws = online ? "wss://<your-hostname>/ws (through the Cloudflare tunnel)" : "ws://192.168.1.20:47801/ws";
  const s: RtcState[] = [];
  let t = 0;
  const add = (dt: number, st: Omit<RtcState, "t">) => {
    t += dt;
    s.push({ t, ...st });
  };

  add(0, {
    from: "phone",
    to: "host",
    label: "WebSocket opens",
    detail: `new WebSocket("${ws}")`,
    caption: "The phone opens its WebSocket. It is reliable and ordered, and it carries everything except input once WebRTC is up.",
    phonePath: "none",
    hostPath: "-",
    carrier: "ws",
  });
  add(online ? 60 : 4, {
    from: "phone",
    to: "host",
    label: "hello",
    detail: '{ t: "hello", name: "Ann", playerId: null, key: "…", code: null }',
    caption: "The phone introduces itself with the room key from the QR code (or the typed code). Until it is welcomed it sends no input.",
    phonePath: "none",
    hostPath: "-",
    carrier: "ws",
  });
  add(online ? 60 : 4, {
    from: "host",
    to: "phone",
    label: "welcome",
    detail: online
      ? `{ t: "welcome", playerId, seat: 2, color, name, code, iceServers: [{ urls: "${STUN}" }, …TURN] }`
      : '{ t: "welcome", playerId, seat: 2, color, name, code }',
    caption: online
      ? "Admitted. Over the internet the welcome also lists STUN (and TURN, if configured) servers. Input already flows, over the WebSocket."
      : "Admitted to seat 2. On the LAN there are no ICE servers: the laptop's own address is enough. Input already flows, over the WebSocket.",
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "ws",
  });
  add(gather, {
    from: "phone",
    to: null,
    label: "Phone makes an offer",
    detail: 'pc.createDataChannel("input", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 })',
    caption: `The phone creates its data channel (unordered, never retransmitted) and gathers its addresses: at most ${gather / 1000} s${
      online ? ", long enough to ask the STUN server for its public address" : ""
    }. Never trickled: one complete offer.`,
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "local",
  });
  add(2, {
    from: "phone",
    to: "host",
    label: "rtcOffer",
    detail: '{ t: "rtcOffer", sdp: "v=0 … a=candidate:… udp …" }  ·  rtcRetry.offered() arms a 10 s watchdog',
    caption: "The offer goes over the WebSocket. If the channel hasn't opened within 10 s, the phone treats the attempt as lost.",
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "ws",
  });
  add(online ? 200 : 20, {
    from: "host",
    to: "phone",
    label: "rtcAnswer",
    detail: "rtc::answer(): UDP 47810–47899, IPv4 only, LAN addresses only, same channel id 1; waits ≤ 3 s to gather",
    caption: `The Rust host answers with a complete description${online ? ", including its public address found through STUN" : ""}. It listens on one UDP port range so a single firewall rule covers it.`,
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "ws",
  });

  if (blockUdp) {
    add(RTC_OPEN_TIMEOUT_MS, {
      from: null,
      to: null,
      label: "No UDP path",
      detail: 'ICE checks time out  →  connectionState "failed"  →  lostRtc()',
      caption:
        "The network blocks UDP (or the NAT can't be crossed and there's no TURN relay). The connectivity checks fail and the phone gives up on this attempt. Nothing is lost: input never left the WebSocket.",
      phonePath: "ws",
      hostPath: "WebSocket",
      carrier: "udp",
    });
    let attempt = 0;
    for (let k = 0; k < 3; k++) {
      const d = retryDelay(attempt++);
      add(d, {
        from: "phone",
        to: "host",
        label: `Retry ${k + 1} after ${d / 1000} s`,
        detail: `rtcRetry.lost() waited ${d} ms  →  startRtc()  →  new rtcOffer  →  rtcAnswer  →  checks fail again`,
        caption: `The phone keeps trying in the background (1, 2, 5, 10, then every 20 s). Each try fails the same way; the player never notices.`,
        phonePath: "ws",
        hostPath: "WebSocket",
        carrier: "ws",
      });
    }
    add(0, {
      from: null,
      to: null,
      label: "WebSocket fallback",
      detail: "sendPacket(): dc not open  →  ws.send(bytes)",
      caption: online
        ? "Input stays on the WebSocket through the tunnel. It works, but on mobile data every lost TCP packet stalls the ones behind it: this is why HotTake supports a TURN relay."
        : "Input stays on the WebSocket. On a good Wi-Fi that is fine; on a lossy one, one lost TCP packet holds up the ones behind it.",
      phonePath: "ws",
      hostPath: "WebSocket",
      carrier: "ws",
    });
    return s;
  }

  add(online ? 150 : 15, {
    from: "phone",
    to: "host",
    label: "Channel open",
    detail: "ICE + DTLS + SCTP over UDP  →  dc.onopen: path = \"rtc\"  ·  host on_open: Path::WebRtc",
    caption: "Connectivity checks find a working UDP pair, encryption is set up, and the data channel opens. Both sides switch: the phone sends input here, the host shows the path as rtc.",
    phonePath: "rtc",
    hostPath: "WebRtc",
    carrier: "udp",
  });
  add(PING_INTERVAL_MS, {
    from: "phone",
    to: "host",
    label: "Input and pings",
    detail: "input every 16 ms while active · ping [1][seq][sentAtMs] every 500 ms, echoed unchanged",
    caption: "Input packets now take the data channel. A lost one costs 16 ms (the next one carries the whole pad state again), never a stall. Pings echo back the same way to measure round-trip time.",
    phonePath: "rtc",
    hostPath: "WebRtc",
    carrier: "rtc",
  });
  add(2500, {
    from: null,
    to: null,
    label: "Wi-Fi hiccup: ICE drops",
    detail: 'connectionstatechange "disconnected"  →  lostRtc()  ·  host: state Disconnected → on_closed → Path::WebSocket',
    caption: "The phone roams between access points. Its WebRTC link drops, but a channel can still claim to be open, so the phone watches the connection state and falls back at once.",
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "udp",
  });
  add(0, {
    from: "phone",
    to: "host",
    label: "Input over the WebSocket",
    detail: "sendPacket(): dc closed  →  ws.send(bytes)",
    caption: "No gap: the very next packet goes over the WebSocket. The host forwards it exactly the same way; the game can't tell.",
    phonePath: "ws",
    hostPath: "WebSocket",
    carrier: "ws",
  });
  add(retryDelay(0), {
    from: "phone",
    to: "host",
    label: "Retry after 1 s",
    detail: "rtcRetry.lost() → after 1000 ms → startRtc() → rtcOffer → rtcAnswer → open",
    caption: "One second later the phone tries again with a fresh offer. The link comes back and input returns to the data channel. A success resets the delay to 1 s for next time.",
    phonePath: "rtc",
    hostPath: "WebRtc",
    carrier: "udp",
  });
  return s;
}
