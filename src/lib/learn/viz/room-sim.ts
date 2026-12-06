// A port of crates/host-core/src/room.rs: seats, join by key or code, reconnect by player id, the 60-second
// hold and its sweep, full-room eviction, colours, the leader (VIP) and kicking with credential rotation.
// Pure: randomness comes from a seeded generator and time is passed in (seconds), like the Rust `now`.

export const MAX_PLAYERS = 8;
export const RECONNECT_HOLD = 60;
export const NAME_MAX_CHARS = 16;
export const COLORS = ["#ff5d73", "#3ec1ff", "#ffd23f", "#7ee081", "#b18cff", "#c6f35b", "#ff7ad9", "#5ef2d6"] as const;

export type Path = "ws" | "rtc" | "local";
export type Player = {
  id: string;
  seat: number;
  name: string;
  connected: boolean;
  disconnectedAt: number | null;
  path: Path;
  colorOverride: string | null;
};
export type JoinRequest = { name: string; playerId?: string | null; key?: string | null; code?: string | null };
export type Admitted = { playerId: string; seat: number; name: string; reconnected: boolean };
export type Reject = "bad-key" | "full";
export type Room = { code: string; key: string; players: Player[]; seed: number };

export const color = (p: Player) => p.colorOverride ?? COLORS[p.seat];

/** mulberry32 step: returns [value in 0..1, next seed]. */
function rand(seed: number): [number, number] {
  const a = (seed + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

function draw(room: Room, alphabet: string, n: number): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const [r, next] = rand(room.seed);
    room.seed = next;
    out += alphabet[Math.floor(r * alphabet.length)];
  }
  return out;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O: easy to read off a TV
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export const randomCode = (room: Room) => draw(room, CODE_ALPHABET, 4);
/** 128 random bits as unpadded base64url: 22 characters. */
export const randomKey = (room: Room) => draw(room, B64URL, 22);
const randomPlayerId = (room: Room) => `p${draw(room, B64URL, 12)}`;

export function newRoom(seed = 7): Room {
  const room: Room = { code: "", key: "", players: [], seed };
  room.code = randomCode(room);
  room.key = randomKey(room);
  return room;
}

/** A deep copy, so the functions below can mutate their own copy and stay pure for callers. */
export const clone = (r: Room): Room => ({ ...r, players: r.players.map((p) => ({ ...p })) });

export function cleanName(raw: string, seat: number): string {
  const name = [...raw.trim().replace(/[\u0000-\u001f\u007f-\u009f]/g, "")].slice(0, NAME_MAX_CHARS).join("");
  return name || `Player ${seat + 1}`;
}

const playerById = (r: Room, id: string) => r.players.find((p) => p.id === id);
const authorized = (r: Room, req: JoinRequest) => req.key === r.key || (req.code ?? "").trim().toUpperCase() === r.code && req.code != null;
const freeSeat = (r: Room) => [...Array(MAX_PLAYERS).keys()].find((s) => r.players.every((p) => p.seat !== s));

function resolveColorClash(r: Room, id: string) {
  const me = playerById(r, id);
  if (!me) return;
  const mine = color(me);
  if (r.players.every((p) => p.id === id || color(p) !== mine)) return;
  const free = COLORS.find((c) => r.players.every((p) => color(p) !== c));
  if (free) me.colorOverride = free;
}

/** Add a player without authentication (keyboard players). Mutates `r`. */
function addInPlace(r: Room, name: string, path: Path): Admitted | null {
  const seat = freeSeat(r);
  if (seat === undefined) return null;
  const p: Player = { id: randomPlayerId(r), seat, name: cleanName(name, seat), connected: true, disconnectedAt: null, path, colorOverride: null };
  r.players.push(p);
  r.players.sort((a, b) => a.seat - b.seat);
  resolveColorClash(r, p.id);
  return { playerId: p.id, seat, name: p.name, reconnected: false };
}

export function add(room: Room, name: string, path: Path): [Room, Admitted | null] {
  const r = clone(room);
  return [r, addInPlace(r, name, path)];
}

/** Room::admit. A known, still-held player id keeps its seat and needs no key. */
export function admit(room: Room, req: JoinRequest, path: Path): [Room, Admitted | Reject] {
  const r = clone(room);
  if (req.playerId) {
    const p = playerById(r, req.playerId);
    if (p) {
      p.connected = true;
      p.disconnectedAt = null;
      p.path = path;
      p.name = cleanName(req.name, p.seat);
      return [r, { playerId: p.id, seat: p.seat, name: p.name, reconnected: true }];
    }
  }
  if (!authorized(r, req)) return [room, "bad-key"];
  if (freeSeat(r) === undefined) {
    // Full, but a seat held for someone who disconnected goes to the newcomer: the hold is for reconnects.
    const oldest = r.players.filter((p) => p.disconnectedAt !== null).sort((a, b) => a.disconnectedAt! - b.disconnectedAt! || (a.id < b.id ? -1 : 1))[0];
    if (oldest) r.players = r.players.filter((p) => p.id !== oldest.id);
  }
  const a = addInPlace(r, req.name, path);
  return a ? [r, a] : [room, "full"];
}

export function disconnect(room: Room, id: string, now: number): Room {
  const r = clone(room);
  const p = playerById(r, id);
  if (p) {
    p.connected = false;
    p.disconnectedAt = now;
  }
  return r;
}

export function remove(room: Room, id: string): Room {
  return { ...clone(room), players: room.players.filter((p) => p.id !== id).map((p) => ({ ...p })) };
}

/** Drop players whose hold expired. Returns the new room and their ids. */
export function sweep(room: Room, now: number): [Room, string[]] {
  const expired = room.players.filter((p) => p.disconnectedAt !== null && now - p.disconnectedAt >= RECONNECT_HOLD).map((p) => p.id);
  if (!expired.length) return [room, []];
  const r = clone(room);
  r.players = r.players.filter((p) => !expired.includes(p.id));
  return [r, expired];
}

/** New key and code; the code always differs from the old one. */
export function rotateCredentials(room: Room): Room {
  const r = clone(room);
  r.key = randomKey(r);
  const old = r.code;
  do r.code = randomCode(r);
  while (r.code === old);
  return r;
}

/** Hub::kick: remove the player and rotate the credentials they know. */
export function kick(room: Room, id: string): Room {
  if (!playerById(room, id)) return room;
  return rotateCredentials(remove(room, id));
}

export function setColor(room: Room, id: string, c: string): [Room, boolean] {
  const pick = COLORS.find((x) => x === c);
  if (!pick || room.players.some((p) => p.id !== id && color(p) === pick) || !playerById(room, id)) return [room, false];
  const r = clone(room);
  playerById(r, id)!.colorOverride = pick;
  return [r, true];
}

export function moveSeat(room: Room, id: string, seat: number): [Room, boolean] {
  if (seat >= MAX_PLAYERS || room.players.some((p) => p.seat === seat) || !playerById(room, id)) return [room, false];
  const r = clone(room);
  playerById(r, id)!.seat = seat;
  r.players.sort((a, b) => a.seat - b.seat);
  resolveColorClash(r, id);
  return [r, true];
}

/** The leader: the connected phone player (not a keyboard player) in the lowest seat. */
export const vip = (room: Room): string | null => room.players.find((p) => p.connected && p.path !== "local")?.id ?? null;

export const isReject = (x: Admitted | Reject): x is Reject => typeof x === "string";
