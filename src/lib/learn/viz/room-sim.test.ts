// The tests from crates/host-core/src/room.rs, ported one for one.
import { describe, expect, it } from "vitest";
import {
  COLORS,
  MAX_PLAYERS,
  RECONNECT_HOLD,
  add,
  admit,
  cleanName,
  color,
  disconnect,
  isReject,
  kick,
  moveSeat,
  newRoom,
  randomCode,
  randomKey,
  setColor,
  sweep,
  vip,
  type Admitted,
  type JoinRequest,
  type Path,
  type Reject,
  type Room,
} from "./room-sim";

const req = (name: string): JoinRequest => ({ name, key: "secretkey" });

/** A mutable wrapper so the tests read like the Rust ones (`r.admit(…)` changes `r`). */
class R {
  room: Room = { ...newRoom(1), code: "KXQB", key: "secretkey" };
  try(q: JoinRequest, path: Path = "ws"): Admitted | Reject {
    const [next, a] = admit(this.room, q, path);
    this.room = next;
    return a;
  }
  join(q: JoinRequest, path: Path = "ws"): Admitted {
    const a = this.try(q, path);
    if (isReject(a)) throw new Error(a);
    return a;
  }
  local(name: string) {
    const [next, a] = add(this.room, name, "local");
    this.room = next;
    return a;
  }
  drop(id: string, now: number) {
    this.room = disconnect(this.room, id, now);
  }
  sweep(now: number) {
    const [next, gone] = sweep(this.room, now);
    this.room = next;
    return gone;
  }
  color(id: string, c: string) {
    const [next, ok] = setColor(this.room, id, c);
    this.room = next;
    return ok;
  }
  move(id: string, seat: number) {
    const [next, ok] = moveSeat(this.room, id, seat);
    this.room = next;
    return ok;
  }
  player(id: string) {
    return this.room.players.find((p) => p.id === id);
  }
  distinct() {
    return new Set(this.room.players.map(color)).size === this.room.players.length;
  }
}

describe("room.rs, ported", () => {
  it("admits with key or code and rejects otherwise", () => {
    const r = new R();
    r.join(req("A"));
    expect(r.join({ name: "B", code: " kxqb " }).seat).toBe(1);
    expect(r.try({ name: "C", key: "nope", code: "ZZZZ" })).toBe("bad-key");
    expect(r.try({ name: "D" })).toBe("bad-key");
  });

  it("ninth player is rejected full", () => {
    const r = new R();
    for (let i = 0; i < MAX_PLAYERS; i++) expect(r.join(req("x")).seat).toBe(i);
    expect(r.try(req("x"))).toBe("full");
  });

  it("full room gives the longest-disconnected seat to a newcomer", () => {
    const r = new R();
    const ids = [...Array(MAX_PLAYERS)].map(() => r.join(req("x")).playerId);
    r.drop(ids[5], 1);
    r.drop(ids[2], 0);
    expect(r.join(req("New")).seat).toBe(2);
    expect(r.player(ids[2])).toBeUndefined();
    expect(r.player(ids[5])).toBeDefined();
    expect(r.join(req("New2")).seat).toBe(5);
    expect(r.try(req("New3"))).toBe("full");
  });

  it("reconnect within the hold keeps the seat without a key", () => {
    const r = new R();
    const a = r.join(req("A"));
    const b = r.join(req("B"));
    r.drop(a.playerId, 0);
    expect(r.sweep(59)).toEqual([]);
    const again = r.join({ name: "A2", playerId: a.playerId }, "rtc");
    expect([again.seat, again.reconnected, again.name]).toEqual([0, true, "A2"]);
    expect(r.player(a.playerId)?.connected).toBe(true);
    expect(r.player(b.playerId)?.seat).toBe(1);
  });

  it("hold expiry frees the seat", () => {
    const r = new R();
    const a = r.join(req("A"));
    r.drop(a.playerId, 0);
    expect(r.sweep(RECONNECT_HOLD)).toEqual([a.playerId]);
    expect(r.try({ name: "A", playerId: a.playerId })).toBe("bad-key");
    expect(r.join(req("New")).seat).toBe(0);
  });

  it("names are trimmed, capped and defaulted", () => {
    expect(cleanName("   ", 2)).toBe("Player 3");
    expect(cleanName("  Zed\n ", 0)).toBe("Zed");
    expect([...cleanName("abcdefghijklmnopqrstuvwxyz", 0)]).toHaveLength(16);
  });

  it("set_color only accepts free palette colours", () => {
    const r = new R();
    const a = r.join(req("A"));
    r.join(req("B"));
    expect(r.color(a.playerId, COLORS[1])).toBe(false);
    expect(r.color(a.playerId, "#000000")).toBe(false);
    expect(r.color(a.playerId, COLORS[4])).toBe(true);
    expect(color(r.player(a.playerId)!)).toBe(COLORS[4]);
    expect(r.color(a.playerId, COLORS[4])).toBe(true);
  });

  it("move_seat only to a free seat", () => {
    const r = new R();
    const a = r.join(req("A"));
    const b = r.join(req("B"));
    expect(r.move(a.playerId, 1)).toBe(false);
    expect(r.move(a.playerId, 8)).toBe(false);
    expect(r.move(a.playerId, 5)).toBe(true);
    expect(r.room.players.map((p) => p.seat)).toEqual([1, 5]);
    expect(r.room.players[0].id).toBe(b.playerId);
  });

  it("a newcomer never shares a colour with an override", () => {
    const r = new R();
    const a = r.join(req("A"));
    r.join(req("B"));
    r.color(a.playerId, COLORS[2]);
    expect(r.join(req("C")).seat).toBe(2);
    expect(r.distinct()).toBe(true);
    for (let i = 0; i < 5; i++) {
      r.join(req("x"));
      expect(r.distinct()).toBe(true);
    }
  });

  it("a mover never shares a colour with an override", () => {
    const r = new R();
    const a = r.join(req("A"));
    const b = r.join(req("B"));
    r.color(a.playerId, COLORS[4]);
    expect(r.move(b.playerId, 4)).toBe(true);
    expect(r.distinct()).toBe(true);
    expect(color(r.player(a.playerId)!)).toBe(COLORS[4]);
  });

  it("vip is the lowest connected phone player", () => {
    const r = new R();
    const local = r.local("Keys");
    expect(vip(r.room)).toBeNull();
    const a = r.join(req("A"));
    const b = r.join(req("B"));
    expect([local?.seat, a.seat, b.seat]).toEqual([0, 1, 2]);
    expect(vip(r.room)).toBe(a.playerId);
    r.drop(a.playerId, 0);
    expect(vip(r.room)).toBe(b.playerId);
  });

  it("code and key shapes", () => {
    const room = newRoom(3);
    expect(randomCode(room)).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(randomKey(room)).toHaveLength(22);
  });
});

describe("kick (hub.rs) and purity", () => {
  it("kick frees the seat and rotates both secrets, but others reconnect by id", () => {
    const r = new R();
    const a = r.join(req("A"));
    const b = r.join(req("B"));
    const before = { code: r.room.code, key: r.room.key };
    r.room = kick(r.room, a.playerId);
    expect(r.room.players.map((p) => p.id)).toEqual([b.playerId]);
    expect(r.room.code).not.toBe(before.code);
    expect(r.room.key).not.toBe(before.key);
    expect(r.try({ name: "A", key: before.key })).toBe("bad-key");
    expect(r.try({ name: "A", code: before.code })).toBe("bad-key");
    expect(r.join({ name: "B", playerId: b.playerId }).reconnected).toBe(true);
  });

  it("never changes the room it is given", () => {
    const room: Room = { ...newRoom(1), code: "KXQB", key: "secretkey" };
    const copy = JSON.stringify(room);
    admit(room, req("A"), "ws");
    kick(room, "nobody");
    sweep(room, 100);
    expect(JSON.stringify(room)).toBe(copy);
  });
});
