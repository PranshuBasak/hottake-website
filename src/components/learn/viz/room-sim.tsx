"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  MAX_PLAYERS,
  RECONNECT_HOLD,
  add,
  admit,
  color,
  disconnect,
  isReject,
  kick,
  newRoom,
  sweep,
  vip,
  type Room,
} from "@/lib/learn/viz/room-sim";
import { VizButton, VizFrame } from "./frame";

const NAMES = ["Ann", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jo", "Kim", "Lou"];

/** A phone that left the room still remembers its player id and the key it joined with. */
type Gone = { id: string; name: string; key: string; why: "kicked" | "hold expired" };
type Sim = { room: Room; now: number; names: number; selected: string | null; gone: Gone[]; say: string };

const start = (): Sim => ({ room: newRoom(42), now: 0, names: 0, selected: null, gone: [], say: "An empty room. The TV shows the 4-letter code; the QR code carries the secret key." });

function nextName(s: Sim) {
  return NAMES[s.names % NAMES.length];
}

export function RoomSim() {
  const reduce = useReducedMotion();
  const [s, setS] = useState<Sim>(start);
  const r = s.room;
  const leader = vip(r);
  const sel = r.players.find((p) => p.id === s.selected) ?? null;
  const goneSel = s.gone.find((g) => g.id === s.selected) ?? null;

  const join = (how: "key" | "code" | "wrong" | "local") =>
    setS((cur) => {
      const name = nextName(cur);
      if (how === "local") {
        const [room, a] = add(cur.room, `Keys ${name}`, "local");
        return a
          ? { ...cur, room, names: cur.names + 1, say: `A keyboard player takes seat ${a.seat}. Local players need no key and can never be the leader.` }
          : { ...cur, say: "No free seat for a keyboard player." };
      }
      const req = how === "key" ? { name, key: cur.room.key } : how === "code" ? { name, code: cur.room.code.toLowerCase() } : { name, code: "ZZZZ" };
      const before = cur.room.players.length;
      const [room, res] = admit(cur.room, req, "ws");
      if (isReject(res)) return { ...cur, say: res === "full" ? "Rejected: full. Eight seats, all taken by connected players." : `Rejected: ${res}. Neither the key nor the code matched.` };
      const evicted = before === MAX_PLAYERS && room.players.length === MAX_PLAYERS;
      return {
        ...cur,
        room,
        names: cur.names + 1,
        selected: res.playerId,
        say: `${res.name} joins ${how === "code" ? "by typing the code (any case works)" : "with the QR key"} and gets seat ${res.seat}${evicted ? ", taking the seat held longest for someone who left" : ""}.`,
      };
    });

  const act = (what: "drop" | "back" | "kick") =>
    setS((cur) => {
      const p = cur.room.players.find((x) => x.id === cur.selected);
      const g = cur.gone.find((x) => x.id === cur.selected);
      if (what === "drop" && p?.connected) return { ...cur, room: disconnect(cur.room, p.id, cur.now), say: `${p.name}'s phone drops (screen locked). Seat ${p.seat} is held for ${RECONNECT_HOLD} s.` };
      if (what === "back" && p && !p.connected) {
        const [room] = admit(cur.room, { name: p.name, playerId: p.id }, "ws");
        return { ...cur, room, say: `${p.name} comes back with their player id: same seat ${p.seat}, no key needed.` };
      }
      if (what === "back" && g) {
        const [room, res] = admit(cur.room, { name: g.name, playerId: g.id, key: g.key }, "ws");
        if (isReject(res)) return { ...cur, say: `${g.name}'s old phone tries again: ${res}. ${g.why === "kicked" ? "The kick rotated the key and code, so what it knows is useless." : ""}` };
        return { ...cur, room, selected: res.playerId, gone: cur.gone.filter((x) => x.id !== g.id), say: `${g.name}'s id is unknown now (the hold expired), but the old key still works: a brand-new player in seat ${res.seat}.` };
      }
      if (what === "kick" && p) {
        return {
          ...cur,
          room: kick(cur.room, p.id),
          gone: [...cur.gone, { id: p.id, name: p.name, key: cur.room.key, why: "kicked" }],
          say: `${p.name} is kicked. The room gets a new key and code, so their phone can't rejoin; everyone else reconnects by player id.`,
        };
      }
      return cur;
    });

  const wait = (secs: number) =>
    setS((cur) => {
      const now = cur.now + secs;
      const [room, expired] = sweep(cur.room, now);
      const gone = cur.room.players.filter((p) => expired.includes(p.id)).map((p): Gone => ({ id: p.id, name: p.name, key: cur.room.key, why: "hold expired" }));
      return {
        ...cur,
        now,
        room,
        gone: [...cur.gone, ...gone],
        say: expired.length ? `${secs} s later the sweeper frees ${gone.map((g) => g.name).join(", ")}'s seat: the 60 s hold ran out.` : `${secs} s pass (clock ${now} s). Held seats count down.`,
      };
    });

  return (
    <VizFrame
      title="Room simulator"
      caption={s.say}
      controls={
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <VizButton onClick={() => join("key")}>Phone scans QR</VizButton>
            <VizButton onClick={() => join("code")}>Types the code</VizButton>
            <VizButton onClick={() => join("wrong")}>Wrong code</VizButton>
            <VizButton onClick={() => join("local")}>Keyboard player</VizButton>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{sel ? `${sel.name}:` : goneSel ? `${goneSel.name}'s old phone:` : "Pick a seat:"}</span>
            <VizButton disabled={!sel?.connected || sel.path === "local"} onClick={() => act("drop")}>
              Drop connection
            </VizButton>
            <VizButton disabled={!(sel && !sel.connected) && !goneSel} onClick={() => act("back")}>
              Reconnect
            </VizButton>
            <VizButton disabled={!sel} onClick={() => act("kick")}>
              Kick
            </VizButton>
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            <VizButton onClick={() => wait(15)}>+15 s</VizButton>
            <VizButton onClick={() => wait(60)}>+60 s</VizButton>
            <VizButton onClick={() => setS(start())}>Reset</VizButton>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 font-mono text-xs">
        <span>
          <span className="text-muted-foreground">code </span>
          <span className="text-base font-bold text-amber">{r.code}</span>
        </span>
        <span className="max-w-full truncate">
          <span className="text-muted-foreground">key </span>
          <span className="text-foreground">{r.key}</span>
        </span>
        <span className="text-muted-foreground">clock {s.now} s</span>
      </div>
      <svg viewBox="0 0 400 236" className="mx-auto w-full max-w-xl" role="group" aria-label="Eight seats">
        {[...Array(MAX_PLAYERS).keys()].map((seat) => {
          const p = r.players.find((x) => x.seat === seat);
          const x = (seat % 4) * 100 + 50;
          const y = Math.floor(seat / 4) * 118 + 50;
          const left = p?.disconnectedAt != null ? Math.max(0, RECONNECT_HOLD - (s.now - p.disconnectedAt)) : 0;
          const picked = p && p.id === s.selected;
          return (
            <g
              key={seat}
              role="button"
              tabIndex={p ? 0 : -1}
              aria-label={p ? `Seat ${seat}: ${p.name}, ${p.connected ? "connected" : `held, ${left} s left`}${p.id === leader ? ", leader" : ""}` : `Seat ${seat}: empty`}
              onClick={() => p && setS((cur) => ({ ...cur, selected: p.id }))}
              onKeyDown={(e) => p && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setS((cur) => ({ ...cur, selected: p.id })))}
              className={p ? "cursor-pointer outline-none" : undefined}
            >
              <rect x={x - 46} y={y - 42} width={92} height={108} rx={14} fill={picked ? "#221a17" : "#17110f"} stroke={picked ? "#ffa94d" : "#3a2e29"} />
              <text x={x - 38} y={y - 26} fill="#b5a396" fontSize={10}>
                seat {seat}
              </text>
              {p ? (
                <motion.g initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: p.connected ? 1 : 0.55 }} style={{ originX: `${x}px`, originY: `${y}px` }}>
                  <circle cx={x} cy={y + 4} r={20} fill={color(p)} />
                  {p.id === leader && (
                    <text x={x} y={y - 18} textAnchor="middle" fontSize={14} aria-hidden>
                      👑
                    </text>
                  )}
                  <text x={x} y={y + 40} textAnchor="middle" fill="#f6ece3" fontSize={12} fontWeight={700}>
                    {p.name.length > 9 ? `${p.name.slice(0, 8)}…` : p.name}
                  </text>
                  <text x={x} y={y + 55} textAnchor="middle" fill={p.connected ? "#5fd69a" : "#ffd35c"} fontSize={10}>
                    {p.connected ? (p.path === "local" ? "keyboard" : "connected") : `held · ${left} s`}
                  </text>
                </motion.g>
              ) : (
                <text x={x} y={y + 10} textAnchor="middle" fill="#6b5a51" fontSize={12}>
                  empty
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {s.gone.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-muted-foreground">Phones that left:</span>
          {s.gone.map((g) => (
            <VizButton key={g.id} active={s.selected === g.id} onClick={() => setS((cur) => ({ ...cur, selected: g.id }))}>
              {g.name} ({g.why})
            </VizButton>
          ))}
        </div>
      )}
    </VizFrame>
  );
}
