import { describe, expect, it } from "vitest";
import { chordNotes, frequency, parseLine, PLAYLIST, totalBeats, type Carol } from "./carols";

const all: Carol[] = [...new Set(Object.values(PLAYLIST).flat())];

describe("carols", () => {
  it.each(all.map((c) => [c.title, c] as const))("%s is written correctly", (_, c) => {
    // Melody and chords finish together, and no note is misspelt.
    expect(totalBeats(c.melody)).toBe(totalBeats(c.chords) + c.pickup);
    for (const n of parseLine(c.melody)) {
      expect(frequency(n.name)).toBeGreaterThan(200);
      expect(n.beats).toBeGreaterThan(0);
    }
    for (const ch of parseLine(c.chords)) chordNotes(ch.name).forEach((n) => expect(frequency(n)).toBeGreaterThan(100));
  });

  it.each(all.map((c) => [c.title, c] as const))("%s never ties a note across a bar line", (_, c) => {
    for (const n of parseLine(c.melody, -c.pickup)) {
      const inBar = ((n.at % c.beatsPerBar) + c.beatsPerBar) % c.beatsPerBar;
      expect(inBar + n.beats, `${n.name} at beat ${n.at}`).toBeLessThanOrEqual(c.beatsPerBar);
    }
  });

  it("tunes A4 to 440 Hz", () => {
    expect(frequency("A4")).toBe(440);
    expect(frequency("C5")).toBeCloseTo(523.25, 1);
  });
});
