"use client";

import { audioContext } from "@/lib/sound";
import { chordNotes, frequency, parseLine, PLAYLIST, type Carol } from "./carols";
import type { Season } from "./season";

/**
 * A small music-box band made with Web Audio: bells for the tune, a soft organ and bass underneath, sleigh bells on
 * the lively ones. It never starts by itself; someone has to press the button. It pauses while the tab is hidden.
 */
let playing = false;
let title: string | null = null;
let stopBand: (() => void) | null = null;
let run = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const isMusicPlaying = () => playing;
export const nowPlaying = () => title;
export function subscribeMusic(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const LOOKAHEAD_S = 0.5;
const TICK_MS = 120;
const VOLUME = 0.32;

/** A second of fading noise makes a passable small hall. */
function hall(ctx: AudioContext): ConvolverNode {
  const length = Math.floor(ctx.sampleRate * 1.6);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const node = ctx.createConvolver();
  node.buffer = buffer;
  return node;
}

function noise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function tone(ctx: AudioContext, out: AudioNode, f: number, at: number, length: number, level: number, type: OscillatorType, attack: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = f;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** A struck bell: the note plus two quieter, faster-fading overtones. */
function bell(ctx: AudioContext, out: AudioNode, f: number, at: number, level = 0.3) {
  tone(ctx, out, f, at, 1.5, level, "sine", 0.004);
  tone(ctx, out, f * 2, at, 0.8, level * 0.35, "sine", 0.003);
  tone(ctx, out, f * 4.07, at, 0.25, level * 0.14, "sine", 0.002);
}

type Cue = { beat: number; play: (at: number, beat: number) => void };

function arrange(ctx: AudioContext, out: AudioNode, carol: Carol, shaker: AudioBuffer): { cues: Cue[]; beats: number } {
  const cues: Cue[] = [];
  let beats = 0;
  for (const n of parseLine(carol.melody)) {
    const f = frequency(n.name);
    cues.push({ beat: n.at, play: (at) => bell(ctx, out, f, at) });
    beats = Math.max(beats, n.at + n.beats);
  }
  for (const c of parseLine(carol.chords, carol.pickup)) {
    const [bass, ...upper] = chordNotes(c.name).map(frequency);
    cues.push({
      beat: c.at,
      play: (at, beat) => {
        const length = c.beats * beat;
        tone(ctx, out, bass, at, length * 0.95, 0.16, "triangle", 0.02);
        for (const f of upper) tone(ctx, out, f, at, length, 0.045, "triangle", 0.09);
      },
    });
  }
  if (carol.jingle) {
    for (let b = 0; b < beats; b++) {
      cues.push({
        beat: b,
        play: (at) => {
          const src = ctx.createBufferSource();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          src.buffer = shaker;
          filter.type = "highpass";
          filter.frequency.value = 7200;
          gain.gain.setValueAtTime(b % 2 ? 0.05 : 0.09, at);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
          src.connect(filter).connect(gain).connect(out);
          src.start(at);
        },
      });
    }
  }
  return { cues: cues.sort((a, b) => a.beat - b.beat), beats };
}

export function startMusic(season: Season) {
  if (playing) return;
  const ctx = audioContext();
  if (!ctx) return;
  const id = ++run;
  playing = true;

  const master = ctx.createGain();
  const wet = ctx.createGain();
  const room = hall(ctx);
  const shaker = noise(ctx);
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 0.6);
  wet.gain.value = 0.35;
  master.connect(ctx.destination);
  master.connect(room);
  room.connect(wet).connect(ctx.destination);

  const list = PLAYLIST[season];
  let track = 0;
  let band = arrange(ctx, master, list[0], shaker);
  let next = 0;
  let origin = ctx.currentTime + 0.25;
  title = list[0].title;
  emit();

  const tick = () => {
    if (id !== run) return;
    const carol = list[track % list.length];
    const beat = 60 / carol.bpm;
    const horizon = ctx.currentTime + LOOKAHEAD_S;
    while (next < band.cues.length) {
      const cue = band.cues[next];
      const at = origin + cue.beat * beat;
      if (at > horizon) return;
      cue.play(Math.max(at, ctx.currentTime), beat);
      next++;
    }
    // Leave a breath between carols, then start the next one.
    const end = origin + band.beats * beat + 1.6;
    if (horizon < end) return;
    track++;
    const following = list[track % list.length];
    band = arrange(ctx, master, following, shaker);
    next = 0;
    origin = end;
    title = following.title;
    emit();
  };
  tick();
  const timer = setInterval(tick, TICK_MS);

  // Freezing the audio clock freezes the band mid-bar, so it picks up exactly where it stopped.
  const onVisibility = () => void (document.hidden ? ctx.suspend() : ctx.resume());
  document.addEventListener("visibilitychange", onVisibility);

  stopBand = () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    setTimeout(() => {
      master.disconnect();
      wet.disconnect();
      room.disconnect();
    }, 2200);
  };
}

export function stopMusic() {
  if (!playing) return;
  run++;
  playing = false;
  title = null;
  stopBand?.();
  stopBand = null;
  emit();
}
