import type { Season } from "./season";

/**
 * Traditional melodies, all long out of copyright, written as "note:beats". Arranged for the little music-box synth in
 * music.ts, so there are no recordings to download or license.
 */
export type Carol = {
  title: string;
  bpm: number;
  beatsPerBar: number;
  /** Beats of melody before the first full bar. */
  pickup: number;
  melody: string;
  /** Chords as "name:beats", starting at the first full bar. */
  chords: string;
  /** Sleigh bells on every beat. */
  jingle: boolean;
};

const JINGLE_BELLS: Carol = {
  title: "Jingle Bells", // James Lord Pierpont, 1857
  bpm: 176,
  beatsPerBar: 4,
  pickup: 0,
  melody:
    "E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 " +
    "E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4",
  chords: "C:4 C:4 C:4 C:4 F:4 C:4 D:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4",
  jingle: true,
};

const DECK_THE_HALLS: Carol = {
  title: "Deck the Halls", // Welsh traditional, 16th century
  bpm: 152,
  beatsPerBar: 4,
  pickup: 0,
  melody:
    "G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 " +
    "G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 " +
    "D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 " +
    "G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2",
  chords: "C:4 C:4 G:2 C:2 G:2 C:2 C:4 C:4 G:2 C:2 G:2 C:2 G:4 C:2 G:2 C:2 Am:2 D:2 G:2 C:4 C:4 F:2 C:2 G:2 C:2",
  jingle: true,
};

const SILENT_NIGHT: Carol = {
  title: "Silent Night", // Franz Xaver Gruber, 1818
  bpm: 96,
  beatsPerBar: 3,
  pickup: 0,
  melody:
    "G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 " +
    "A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 " +
    "D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 C4:3",
  chords: "C:3 C:3 C:3 C:3 G:3 G:3 C:3 C:3 F:3 F:3 C:3 C:3 F:3 F:3 C:3 C:3 G:3 G:3 C:3 C:3 C:3 G:3 C:3 C:3",
  jingle: false,
};

const AULD_LANG_SYNE: Carol = {
  title: "Auld Lang Syne", // Scots traditional, 18th century
  bpm: 104,
  beatsPerBar: 4,
  pickup: 1,
  melody:
    "G4:1 C5:1.5 C5:.5 C5:1 E5:1 D5:1.5 C5:.5 D5:1 E5:1 C5:1.5 C5:.5 E5:1 G5:1 A5:3 A5:1 G5:1.5 E5:.5 E5:1 C5:1 D5:1.5 C5:.5 D5:1 E5:1 C5:1.5 A4:.5 A4:1 G4:1 C5:3 A5:1 " +
    "G5:1.5 E5:.5 E5:1 C5:1 D5:1.5 C5:.5 D5:1 A5:1 G5:1.5 E5:.5 E5:1 G5:1 A5:3 C6:1 G5:1.5 E5:.5 E5:1 C5:1 D5:1.5 C5:.5 D5:1 E5:1 C5:1.5 A4:.5 A4:1 G4:1 C5:3",
  chords: "C:4 G:4 C:4 F:4 C:4 G:4 F:2 G:2 C:4 C:4 G:4 C:4 F:4 C:4 G:4 F:2 G:2 C:3",
  jingle: false,
};

export const PLAYLIST: Record<Season, Carol[]> = {
  christmas: [JINGLE_BELLS, SILENT_NIGHT, DECK_THE_HALLS],
  newyear: [AULD_LANG_SYNE, JINGLE_BELLS, DECK_THE_HALLS],
};

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" is 440 Hz. */
export function frequency(note: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(note);
  if (!m) throw new Error(`Bad note ${note}`);
  const midi = STEPS[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

export type Event = { at: number; beats: number; name: string };

/** Turns "C5:1 D5:.5" into notes with their start beat. */
export function parseLine(line: string, start = 0): Event[] {
  let at = start;
  return line.trim().split(/\s+/).map((token) => {
    const [name, beats] = token.split(":");
    const event = { at, beats: Number(beats), name };
    at += event.beats;
    return event;
  });
}

const TRIADS: Record<string, string[]> = {
  C: ["C3", "E4", "G4"],
  D: ["D3", "F#4", "A4"],
  F: ["F3", "F4", "A4"],
  G: ["G3", "D4", "G4"],
  Am: ["A3", "E4", "A4"],
};

/** Bass note first, then the two upper notes. */
export function chordNotes(name: string): string[] {
  const t = TRIADS[name];
  if (!t) throw new Error(`Unknown chord ${name}`);
  return t;
}

export const totalBeats = (line: string) => parseLine(line).reduce((n, e) => n + e.beats, 0);
