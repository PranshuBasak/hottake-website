import { describe, expect, it } from "vitest";
import { msToNewYear, partyYear, SEASON_SCRIPT, seasonFor, splitCountdown } from "./season";

/** Runs the pre-paint script against a fake page and returns the season it sets. */
function runScript(date: Date, search = ""): string | null {
  let set: string | null = null;
  class FakeDate extends Date {
    constructor() {
      super(date.getTime());
    }
  }
  const doc = { documentElement: { setAttribute: (_: string, v: string) => (set = v) } };
  new Function("document", "location", "Date", SEASON_SCRIPT)(doc, { search }, FakeDate);
  return set;
}

describe("season", () => {
  it("is Christmas until Boxing Day, New Year until 6 January, then off", () => {
    expect(seasonFor(new Date(2026, 10, 30))).toBeNull();
    expect(seasonFor(new Date(2026, 11, 1))).toBe("christmas");
    expect(seasonFor(new Date(2026, 11, 26, 23, 59))).toBe("christmas");
    expect(seasonFor(new Date(2026, 11, 27))).toBe("newyear");
    expect(seasonFor(new Date(2027, 0, 6, 23, 59))).toBe("newyear");
    expect(seasonFor(new Date(2027, 0, 7))).toBeNull();
  });

  it("gives the same answer before paint, every day of the year", () => {
    for (let day = 0; day < 366; day++) {
      const d = new Date(2026, 11, 1 + day, 12);
      expect(runScript(d), d.toDateString()).toBe(seasonFor(d));
    }
  });

  it("can be previewed or switched off from the address", () => {
    const july = new Date(2026, 6, 1);
    expect(runScript(july, "?season=newyear")).toBe("newyear");
    expect(runScript(july, "?utm_source=x&season=christmas")).toBe("christmas");
    expect(runScript(july, "?season=<script>")).toBeNull();
    expect(runScript(new Date(2026, 11, 25), "?season=off")).toBeNull();
  });
});

describe("countdown", () => {
  it("counts to local midnight and stops there", () => {
    expect(splitCountdown(msToNewYear(new Date(2026, 11, 31, 23, 59, 59)))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 });
    expect(splitCountdown(msToNewYear(new Date(2026, 11, 25, 0, 0, 0)))).toEqual({ days: 7, hours: 0, minutes: 0, seconds: 0 });
    expect(msToNewYear(new Date(2027, 0, 1))).toBe(0);
  });

  it("names the right year on both sides of midnight", () => {
    expect(partyYear(new Date(2026, 11, 31))).toBe(2027);
    expect(partyYear(new Date(2027, 0, 1))).toBe(2027);
  });
});
