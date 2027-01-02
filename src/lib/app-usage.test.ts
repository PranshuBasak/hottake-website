import { describe, expect, it } from "vitest";
import { MAX_USAGE_BODY, parseAppUsage, playRows } from "./app-usage";

const open = { id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d", at: 1798848000, name: "open" };
const game = { id: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", at: 1798848060, name: "game", game: "air-hockey", players: 4, seconds: 312 };
const report = { install: "0c9c8f0e-8f0e-4b1a-9d53-5f0e1f7b2a10", version: "0.5.0", os: "windows", events: [open, game] };
const parse = (v: unknown) => parseAppUsage(JSON.stringify(v));

describe("parseAppUsage", () => {
  it("accepts an app open and a finished game", () => {
    expect(parse(report)).toEqual(report);
  });

  it("drops anything that isn't on the list, so a name can never be stored", () => {
    const r = parse({ ...report, email: "a@b.c", events: [{ ...game, playerNames: ["Ana"] }] });
    expect(r).toEqual({ ...report, events: [game] });
  });

  it.each([
    ["an install id that isn't a UUID", { ...report, install: "pranshu" }],
    ["an unknown system", { ...report, os: "android" }],
    ["a version with text in it", { ...report, version: "hello there" }],
    ["no events", { ...report, events: [] }],
    ["more than 50 events", { ...report, events: Array(51).fill(open) }],
    ["an unknown event", { ...report, events: [{ ...open, name: "typed" }] }],
    ["a game id with spaces", { ...report, events: [{ ...game, game: "My secret game" }] }],
    ["nine players", { ...report, events: [{ ...game, players: 9 }] }],
    ["a play longer than a day", { ...report, events: [{ ...game, seconds: 86_401 }] }],
  ])("refuses %s", (_, v) => {
    expect(parse(v)).toBeNull();
  });

  it("refuses text that isn't JSON, and oversized bodies", () => {
    expect(parseAppUsage("{")).toBeNull();
    expect(parseAppUsage(JSON.stringify(report) + " ".repeat(MAX_USAGE_BODY))).toBeNull();
  });
});

describe("playRows", () => {
  it("names the games, and keeps the id of one the site doesn't know yet", () => {
    const names = new Map([["air-hockey", "Air Hockey"]]);
    const rows = [
      { game_id: "air-hockey", plays: 3, seconds: 600, players: 3.5 },
      { game_id: "brand-new", plays: 1, seconds: 60, players: 2 },
    ];
    expect(playRows(rows, names)).toEqual([
      { game_id: "air-hockey", name: "Air Hockey", known: true, plays: 3, minutes: 10, players: 3.5 },
      { game_id: "brand-new", name: "brand-new", known: false, plays: 1, minutes: 1, players: 2 },
    ]);
  });
});
