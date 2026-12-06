// Which of the host core's HTTP guards answers a request, and why. Ported from crates/host-core/src/http.rs
// (host_guard, is_local_hostname, is_games_host, client_origin, phone_screen_asset) and
// crates/host-core/src/manifest.rs (safe_relative). Pure; tested in guard-check.test.ts.

export const HTTP_PORT = 47801;
export const GAMES_PORT = 47802;
/** Built-in games whose manifest says "phoneScreen": "lan" (served under /phone-games/). */
export const PHONE_SCREEN_GAMES = ["bolt-brawl", "gravel-rush"];

/** `is_local_hostname`: the Host header names this computer (any port). */
export function isLocalHostname(hostHeader: string): boolean {
  const name = hostHeader.startsWith("[") ? (hostHeader.slice(1).split("]")[0] ?? "") : (hostHeader.split(":")[0] ?? "");
  return name === "127.0.0.1" || name === "localhost" || name === "::1";
}

/** `is_games_host`: exactly `127.0.0.1:<games port>` or `localhost:<games port>`. */
export function isGamesHost(hostHeader: string, port: number): boolean {
  const at = hostHeader.lastIndexOf(":");
  if (at < 0) return false;
  const name = hostHeader.slice(0, at);
  const p = hostHeader.slice(at + 1);
  return (name === "127.0.0.1" || name === "localhost") && /^\d+$/.test(p) && Number(p) <= 65535 && Number(p) === port;
}

/**
 * `client_origin`: the phone's real address, and whether it came over the internet. Cloudflare's
 * `cf-connecting-ip` is trusted only when the peer is loopback (cloudflared runs on this computer).
 */
export function clientOrigin(peer: string, cfConnectingIp: string | null): { ip: string; online: boolean } {
  if (isLoopback(peer) && cfConnectingIp && cfConnectingIp.trim()) return { ip: cfConnectingIp.trim(), online: true };
  return { ip: peer, online: false };
}

export const isLoopback = (ip: string) => ip === "::1" || /^127\./.test(ip);

const DEVICE = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i;
/** `safe_relative`: no absolute paths, `..`, Windows separators, reserved characters or device names. */
export function safeRelative(rel: string): boolean {
  if (!rel || rel.startsWith("/")) return false;
  if (/[\u0000-\u001f\u007f-\u009f\\:<>"|?*]/.test(rel)) return false;
  return rel.split("/").every((seg) => {
    if (!seg || seg === "." || seg === ".." || seg.endsWith(".") || seg.endsWith(" ")) return false;
    const stem = seg.split(".")[0].trimEnd();
    return !DEVICE.test(stem);
  });
}

export type Route = "host-ws" | "host-page" | "phone-ws" | "game-file" | "phone-game";
export type Peer = "loopback" | "lan";

export const ROUTES: { id: Route; path: string; port: number; label: string }[] = [
  { id: "host-page", path: "/host/", port: HTTP_PORT, label: "Host screen page" },
  { id: "host-ws", path: "/host/ws", port: HTTP_PORT, label: "Host screen socket" },
  { id: "phone-ws", path: "/ws", port: HTTP_PORT, label: "Phone socket" },
  { id: "game-file", path: "/games/coin-clash/index.html", port: GAMES_PORT, label: "Game file (games origin)" },
  { id: "phone-game", path: "/phone-games/gravel-rush/phone/index.js", port: HTTP_PORT, label: "Phone-screen game file" },
];

export type Request = {
  route: Route;
  peer: Peer;
  /** The Host header ("" when absent). */
  host: string;
  /** The Origin header, or null when the browser didn't send one. */
  origin: string | null;
  /** cf-connecting-ip / cf-ray present: the request came through the Cloudflare tunnel. */
  cloudflare: boolean;
  /** For phone-game: the game id and the path inside it. */
  game?: string;
  path?: string;
};

export type CheckRow = { name: string; pass: boolean; detail: string };
export type Verdict = { status: 200 | 101 | 403 | 404 | "refused"; checks: CheckRow[]; reason: string };

const PEER_IP: Record<Peer, string> = { loopback: "127.0.0.1", lan: "192.168.1.9" };

/** Runs the request through the same checks, in the same order, as the host core. */
export function decide(req: Request): Verdict {
  const route = ROUTES.find((r) => r.id === req.route)!;
  const peerIp = PEER_IP[req.peer];
  const checks: CheckRow[] = [];

  if (route.port === GAMES_PORT) {
    const bound = req.peer === "loopback";
    checks.push({ name: "Games port listens on 127.0.0.1 only", pass: bound, detail: bound ? "the peer is this computer" : "a LAN device can't even connect" });
    if (!bound) return { status: "refused", checks, reason: "Port 47802 is bound to the loopback address, so nothing on the Wi-Fi can reach it." };
    const ok = isGamesHost(req.host, GAMES_PORT);
    checks.push({ name: "games_host_guard: Host is 127.0.0.1 or localhost on the games port", pass: ok, detail: `Host: ${req.host || "(none)"}` });
    if (!ok) return { status: 403, checks, reason: "“games are only served to the host screen on this computer”: any other Host name is a DNS-rebinding page trying to read game files as same-origin." };
    return { status: 200, checks, reason: "Served, with the strict games CSP, nosniff and Origin-Agent-Cluster headers." };
  }

  if (req.route === "phone-ws") {
    const { ip, online } = clientOrigin(peerIp, req.cloudflare ? "203.0.113.7" : null);
    checks.push({ name: "No guard on /ws: phones must reach it", pass: true, detail: `client ${ip}, ${online ? "online (tunnel)" : "LAN"}` });
    return {
      status: 101,
      checks,
      reason: online
        ? "Upgraded. The phone came through the tunnel, so its welcome carries STUN/TURN servers. Joining still needs the room key or code."
        : req.cloudflare
          ? "Upgraded as a LAN phone: a cf-connecting-ip header from a LAN peer is ignored, so it can't pretend to be someone else."
          : "Upgraded. Joining still needs the room key (from the QR code) or the 4-letter code.",
    };
  }

  if (req.route === "phone-game") {
    checks.push({ name: "Not through the tunnel (phone screens are LAN-only)", pass: !req.cloudflare, detail: req.cloudflare ? "Cloudflare headers present" : "no Cloudflare headers" });
    if (req.cloudflare) return { status: 403, checks, reason: "Phone-screen games draw on each phone and only work on the host's own network." };
    const game = req.game ?? "gravel-rush";
    const path = req.path ?? "phone/index.js";
    const known = PHONE_SCREEN_GAMES.includes(game);
    const safe = safeRelative(path);
    const inside = path.startsWith("phone/") || path.startsWith("phone-assets/");
    checks.push({ name: "A phone-screen game", pass: known, detail: game });
    checks.push({ name: "safe_relative(path)", pass: safe, detail: path });
    checks.push({ name: "Only phone/ and phone-assets/", pass: inside, detail: path });
    if (!known || !safe || !inside) return { status: 404, checks, reason: "Only the compiled phone modules and their assets are on this origin; anything else is not found." };
    return { status: 200, checks, reason: "Served with nosniff." };
  }

  // host_guard: every /host/* route.
  const loop = isLoopback(peerIp);
  const local = isLocalHostname(req.host);
  checks.push({ name: "Peer is this computer", pass: loop, detail: peerIp });
  checks.push({ name: "Host header names this computer", pass: local, detail: `Host: ${req.host || "(none)"}` });
  checks.push({ name: "Not through the Cloudflare tunnel", pass: !req.cloudflare, detail: req.cloudflare ? "cf-connecting-ip / cf-ray present" : "no Cloudflare headers" });
  if (!loop || !local || req.cloudflare) {
    const why = !loop
      ? "The host screen and its socket are for this computer only; a phone on the Wi-Fi is refused."
      : !local
        ? "The Host header names some other site. That is what a DNS-rebinding page looks like: its own domain, pointed at 127.0.0.1."
        : "Requests through the online tunnel come from cloudflared on this computer, so the peer looks local; Cloudflare's headers give them away.";
    return { status: 403, checks, reason: why };
  }
  if (req.origin !== null) {
    const own = `http://${req.host}`;
    const ok = req.origin === own;
    checks.push({ name: "Origin is the host screen itself", pass: ok, detail: `Origin: ${req.origin} (needs ${own})` });
    if (!ok)
      return {
        status: 403,
        checks,
        reason: "“cross-origin access to the host screen is not allowed”: neither another web page nor a game on the games origin may open the host socket.",
      };
  } else checks.push({ name: "Origin is the host screen itself", pass: true, detail: "no Origin header (not a cross-site request)" });
  return {
    status: req.route === "host-ws" ? 101 : 200,
    checks,
    reason: "Allowed. The response also gets X-Frame-Options: DENY, the shell CSP (frame-src only the games port) and nosniff.",
  };
}

export type Preset = { id: string; label: string; request: Request; story: string };

export const PRESETS: Preset[] = [
  {
    id: "shell",
    label: "Host screen connects",
    request: { route: "host-ws", peer: "loopback", host: "127.0.0.1:47801", origin: "http://127.0.0.1:47801", cloudflare: false },
    story: "The host screen in the desktop window opens its socket. Everything matches.",
  },
  {
    id: "phone",
    label: "Phone joins",
    request: { route: "phone-ws", peer: "lan", host: "192.168.1.20:47801", origin: "http://192.168.1.20:47801", cloudflare: false },
    story: "A phone on the Wi-Fi opens /ws. No guard: the room key decides who gets in.",
  },
  {
    id: "phone-host",
    label: "Phone tries /host/ws",
    request: { route: "host-ws", peer: "lan", host: "192.168.1.20:47801", origin: "http://192.168.1.20:47801", cloudflare: false },
    story: "A curious phone tries to open the host screen's socket.",
  },
  {
    id: "game-host",
    label: "Game opens /host/ws",
    request: { route: "host-ws", peer: "loopback", host: "127.0.0.1:47801", origin: "http://127.0.0.1:47802", cloudflare: false },
    story: "A game (on the games origin) tries to drive the host screen's socket directly.",
  },
  {
    id: "rebind",
    label: "DNS rebinding",
    request: { route: "host-page", peer: "loopback", host: "evil.example:47801", origin: null, cloudflare: false },
    story:
      "You visit evil.example. Its DNS answer is then switched to 127.0.0.1, so the page's own scripts now reach your laptop — but the browser still sends Host: evil.example. Checking the Host header defeats it.",
  },
  {
    id: "tunnel",
    label: "Tunnel to /host/",
    request: { route: "host-page", peer: "loopback", host: "127.0.0.1:47801", origin: null, cloudflare: true },
    story: "Someone on the internet asks for /host/ through the online tunnel. cloudflared forwards it from this computer, so only the Cloudflare headers tell it apart.",
  },
  {
    id: "game-file",
    label: "Game frame loads",
    request: { route: "game-file", peer: "loopback", host: "127.0.0.1:47802", origin: null, cloudflare: false },
    story: "The host screen's game iframe loads a game file from the games origin.",
  },
  {
    id: "lan-game",
    label: "LAN device reads a game",
    request: { route: "game-file", peer: "lan", host: "192.168.1.20:47802", origin: null, cloudflare: false },
    story: "A device on the Wi-Fi tries to read game files (or dev-folder files) from the games port.",
  },
];
