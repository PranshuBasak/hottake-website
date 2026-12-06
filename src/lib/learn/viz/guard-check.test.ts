import { describe, expect, it } from "vitest";
import { clientOrigin, decide, isGamesHost, isLocalHostname, PRESETS, safeRelative, type Request } from "./guard-check";

// Cases copied from crates/host-core/src/http.rs and manifest.rs unit tests and tests/integration.rs.
describe("ported from http.rs unit tests", () => {
  it("cloudflare client ip is trusted only from loopback", () => {
    expect(clientOrigin("127.0.0.1", "203.0.113.7")).toEqual({ ip: "203.0.113.7", online: true });
    expect(clientOrigin("192.168.1.9", "203.0.113.7")).toEqual({ ip: "192.168.1.9", online: false });
    expect(clientOrigin("127.0.0.1", null)).toEqual({ ip: "127.0.0.1", online: false });
  });

  it("games host must name this computer and the games port", () => {
    for (const ok of ["127.0.0.1:47802", "localhost:47802"]) expect(isGamesHost(ok, 47802), ok).toBe(true);
    for (const bad of [
      "evil.example:47802",
      "evil.example",
      "127.0.0.1",
      "127.0.0.1:47801",
      "127.0.0.1:47802:47802",
      "127.0.0.1.evil.example:47802",
      "192.168.1.3:47802",
      "",
    ])
      expect(isGamesHost(bad, 47802), bad).toBe(false);
  });

  it("local hostnames only", () => {
    for (const ok of ["127.0.0.1:47801", "localhost:47801", "[::1]:47801", "127.0.0.1"]) expect(isLocalHostname(ok), ok).toBe(true);
    for (const bad of ["evil.example:47801", "192.168.1.3:47801", "127.0.0.1.evil.example", ""]) expect(isLocalHostname(bad), bad).toBe(false);
  });
});

describe("ported from manifest.rs safe_relative tests", () => {
  it("accepts plain paths", () => {
    for (const ok of ["index.html", "a/b/c.js", "assets/sprite-1.png", "con-game/x", "console.js", "com10.txt", "lpt0", ".hidden", "a b/c d.txt", "café.svg"])
      expect(safeRelative(ok), ok).toBe(true);
  });
  it("refuses escapes and windows traps", () => {
    for (const bad of [
      "", "/abs", "../x", "a/../../b", "a/./b", "a//b", "./a", "C:/x", "C:\\x", "a\\..\\b", "x:stream",
      "nul\0byte", "tab\there", "bell\u0007", "a/b\u001fc", "dot.", "a/dot./b", "space ", "a/space /b",
      "con", "CON", "con.txt", "Nul.tar.gz", "nul .txt", "aux", "prn.html", "com1", "COM9.log", "lpt1", "lpt9.x", "com\u00b9",
      "a/con/b", "what?.js", "star*.js", "pipe|.js", "quote\".js", "lt<.js", "gt>.js",
    ])
      expect(safeRelative(bad), JSON.stringify(bad)).toBe(false);
  });
});

const req = (r: Partial<Request>): Request => ({ route: "host-ws", peer: "loopback", host: "127.0.0.1:47801", origin: null, cloudflare: false, ...r });

describe("integration: host_socket_rejects_foreign_origins_and_hosts", () => {
  it("refuses the games origin, a foreign origin and a rebinding host; allows the host screen", () => {
    expect(decide(req({ origin: "http://127.0.0.1:47802" })).status).toBe(403);
    expect(decide(req({ origin: "http://evil.example" })).status).toBe(403);
    expect(decide(req({ host: "evil.example:47801" })).status).toBe(403);
    expect(decide(req({ origin: "http://127.0.0.1:47801" })).status).toBe(101);
  });
  it("refuses LAN peers and the tunnel", () => {
    expect(decide(req({ peer: "lan", host: "192.168.1.20:47801" })).status).toBe(403);
    expect(decide(req({ route: "host-page", cloudflare: true })).status).toBe(403);
    expect(decide(req({ route: "host-page" })).status).toBe(200);
  });
});

describe("integration: games_origin_refuses_foreign_host_names", () => {
  const game = (host: string) => decide(req({ route: "game-file", host })).status;
  it("serves only 127.0.0.1 / localhost on the games port", () => {
    expect(game("127.0.0.1:47802")).toBe(200);
    expect(game("localhost:47802")).toBe(200);
    for (const host of ["evil.example:47802", "evil.example", "127.0.0.1.evil.example:47802", "127.0.0.1:1", ""]) expect(game(host), host).toBe(403);
  });
  it("can't even be reached from the LAN", () => {
    expect(decide(req({ route: "game-file", peer: "lan", host: "127.0.0.1:47802" })).status).toBe("refused");
  });
});

describe("phone routes", () => {
  it("/ws is open to phones, and a LAN peer can't fake the tunnel header", () => {
    expect(decide(req({ route: "phone-ws", peer: "lan" })).status).toBe(101);
    expect(decide(req({ route: "phone-ws", peer: "lan", cloudflare: true })).reason).toMatch(/ignored/);
    expect(decide(req({ route: "phone-ws", cloudflare: true })).reason).toMatch(/tunnel/);
  });
  it("phone-screen assets: LAN only, known game, phone/ paths, safe", () => {
    const pg = (r: Partial<Request>) => decide(req({ route: "phone-game", peer: "lan", ...r })).status;
    expect(pg({})).toBe(200);
    expect(pg({ cloudflare: true })).toBe(403);
    expect(pg({ game: "coin-clash" })).toBe(404);
    expect(pg({ path: "main.js" })).toBe(404);
    expect(pg({ path: "phone/../../secret" })).toBe(404);
  });
});

it("every preset gives the outcome its story describes", () => {
  const status = Object.fromEntries(PRESETS.map((p) => [p.id, decide(p.request).status]));
  expect(status).toEqual({ shell: 101, phone: 101, "phone-host": 403, "game-host": 403, rebind: 403, tunnel: 403, "game-file": 200, "lan-game": "refused" });
});
