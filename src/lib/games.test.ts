import { describe, expect, it } from "vitest";
import { allTags, controlsLabel, fitsPlayers, getGame, getGames, playersLabel } from "./games";
import { gameCount } from "./site";

const PORTS = ["bombermoji", "tangle", "ricochet-tanks", "sushi-paws", "cartastrophe", "night-siege", "nebula-knockout", "star-convoy", "echo-crew"];

describe("catalogue", () => {
  it("has all 84 games included in the v0.4.0 installer", () => expect(getGames()).toHaveLength(84));
  it("keeps the site-wide game count in step with the catalogue", () => expect(gameCount).toBe(getGames().length));
  it("reads players from the manifest", () => expect(getGame("coin-clash")?.players).toEqual({ min: 1, max: 8 }));
  it("keeps credits for every ported game", () => {
    for (const id of PORTS) expect(getGame(id)?.credit?.url, id).toBeTruthy();
  });
  it("returns undefined for an unknown id", () => expect(getGame("nope")).toBeUndefined());
  it("has a description and cover for every game", () => {
    for (const g of getGames()) {
      expect(g.description.length, g.id).toBeGreaterThan(20);
      expect(g.cover, g.id).toMatch(/^\/games\/[a-z0-9-]+\.(svg|png)$/);
    }
  });
  it("doesn't call our own games ports", () => expect(getGame("bolt-brawl")?.credit).toBeNull());
  it("marks games that play on each phone's screen", () => {
    expect(getGames().filter((g) => g.phoneScreen).map((g) => g.id)).toEqual(["bolt-brawl", "gravel-rush", "night-siege", "steady-egg", "vault-twist"]);
  });
  it("says motion games are played by moving the phone", () => {
    const motion = getGames().filter((g) => g.motion);
    expect(motion).toHaveLength(10);
    for (const g of motion) expect(controlsLabel(g), g.id).toMatch(/^Move your phone/);
  });
  it("marks co-op games", () => {
    expect(getGame("night-siege")?.coop).toBe(true);
    expect(getGame("coin-clash")?.coop).toBe(false);
  });
  it("filters by player count", () => {
    expect(fitsPlayers(getGame("fuse-pass")!, 2)).toBe(false);
    expect(fitsPlayers(getGame("fuse-pass")!, 3)).toBe(true);
  });
  it("formats labels", () => expect(playersLabel({ players: { min: 2, max: 8 } })).toBe("2–8"));
  it("lists tags without 'party'", () => expect(allTags()).not.toContain("party"));
});
