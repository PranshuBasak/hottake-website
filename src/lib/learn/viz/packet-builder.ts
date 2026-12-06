// The input packet, byte by byte. A faithful port of encodeInput in the app's web/shared/codec.js (which
// mirrors crates/host-core/src/protocol.rs) plus the shell frame the host builds by inserting the seat.
//   Type 2: [u8 2][u16 seq LE][u8 buttons][i8 x][i8 y][u8 press0..press3]                  10 bytes
//   Type 3: [u8 3][u16 seq LE][u8 buttons][i8 x][i8 y][i8 x2][i8 y2][u8 press0..press3]    12 bytes
//   Shell:  [type][u8 seat][the rest of the phone's bytes]                                  11 or 13 bytes

export const PKT_INPUT = 2;
export const PKT_INPUT2 = 3;

export type PadInput = {
  seq: number;
  /** Bit i set = button i held. */
  buttons: number;
  x: number;
  y: number;
  /** Second (aim) stick; present = twin-stick, type 3. */
  x2?: number;
  y2?: number;
  presses: number[];
};

/** Map an axis in [-1, 1] to a signed byte in [-127, 127] (codec.js axisToI8). */
export function axisToI8(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-127, Math.min(127, Math.round(v * 127)));
}

const u8 = (n: number) => n & 0xff;

/** Same bytes as codec.js encodeInput, as plain numbers 0..255. */
export function encodeInput({ seq, buttons, x, y, x2, y2, presses }: PadInput): number[] {
  const twin = typeof x2 === "number" || typeof y2 === "number";
  const s = seq & 0xffff;
  const out = [twin ? PKT_INPUT2 : PKT_INPUT, s & 0xff, s >> 8, u8(buttons), u8(axisToI8(x)), u8(axisToI8(y))];
  if (twin) out.push(u8(axisToI8(x2 ?? 0)), u8(axisToI8(y2 ?? 0)));
  for (let i = 0; i < 4; i++) out.push(u8(presses[i] ?? 0));
  return out;
}

/** The frame the host sends the host screen: type, seat, then everything after the phone's type byte. */
export function shellFrame(bytes: number[], seat: number): number[] {
  return [bytes[0], u8(seat), ...bytes.slice(1)];
}

export type Field = { name: string; bytes: number[]; offset: number; meaning: string; group: "type" | "seat" | "seq" | "buttons" | "stick" | "stick2" | "press" };

/** Labels every byte of a phone packet (or shell frame) for drawing. */
export function describe(input: PadInput, { shell = false, seat = 0 }: { shell?: boolean; seat?: number } = {}): Field[] {
  const raw = encodeInput(input);
  const twin = raw[0] === PKT_INPUT2;
  const bytes = shell ? shellFrame(raw, seat) : raw;
  const fields: Field[] = [];
  let at = 0;
  const take = (name: string, n: number, group: Field["group"], meaning: string) => {
    fields.push({ name, bytes: bytes.slice(at, at + n), offset: at, meaning, group });
    at += n;
  };
  take("type", 1, "type", twin ? "3 = twin-stick input" : "2 = input");
  if (shell) take("seat", 1, "seat", `seat ${seat}, added by the host`);
  take("seq", 2, "seq", `${input.seq & 0xffff}, little-endian (low byte first)`);
  take("buttons", 1, "buttons", `held: ${heldList(input.buttons)}`);
  take("x", 1, "stick", `${axisToI8(input.x)} (stick x ${fmt(input.x)})`);
  take("y", 1, "stick", `${axisToI8(input.y)} (stick y ${fmt(input.y)})`);
  if (twin) {
    take("x2", 1, "stick2", `${axisToI8(input.x2 ?? 0)} (aim x)`);
    take("y2", 1, "stick2", `${axisToI8(input.y2 ?? 0)} (aim y)`);
  }
  for (let i = 0; i < 4; i++) take(`press${i}`, 1, "press", `button ${i} pressed ${u8(input.presses[i] ?? 0)} times (wraps at 256)`);
  return fields;
}

function heldList(buttons: number): string {
  const held = [0, 1, 2, 3].filter((i) => buttons & (1 << i));
  return held.length ? held.map((i) => `button ${i}`).join(", ") : "none";
}

const fmt = (v: number) => (Math.round(v * 100) / 100).toString();

export const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");
/** How a byte reads as a signed i8 (for the stick bytes). */
export const asI8 = (n: number) => (n > 127 ? n - 256 : n);
