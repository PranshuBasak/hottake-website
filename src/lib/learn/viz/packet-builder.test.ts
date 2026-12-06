import { describe as group, expect, it } from "vitest";
import { asI8, axisToI8, describe, encodeInput, hex, shellFrame } from "./packet-builder";

// Golden vectors from the app repo: tests/js/codec.test.mjs and crates/host-core/src/protocol.rs.
group("encodeInput (same bytes as web/shared/codec.js)", () => {
  it("type 2 golden vector", () => {
    expect(encodeInput({ seq: 0x1234, buttons: 0b0101, x: -1, y: 1, presses: [1, 2, 255, 0] })).toEqual([2, 0x34, 0x12, 5, 0x81, 0x7f, 1, 2, 255, 0]);
  });

  it("type 3 (twin stick) golden vector", () => {
    expect(encodeInput({ seq: 0x1234, buttons: 5, x: -1, y: 1, x2: -1, y2: 0.5, presses: [1, 2, 255, 0] })).toEqual([
      3, 0x34, 0x12, 5, 0x81, 0x7f, 0x81, 64, 1, 2, 255, 0,
    ]);
  });

  it("seq and counters wrap instead of overflowing", () => {
    const b = encodeInput({ seq: 65536 + 3, buttons: 0, x: 0, y: 0, presses: [256, 257, 0, 0] });
    expect(b.slice(1, 3)).toEqual([3, 0]);
    expect(b.slice(6, 8)).toEqual([0, 1]);
  });

  it("one of x2/y2 makes type 3; neither stays type 2 at 10 bytes", () => {
    expect(encodeInput({ seq: 1, buttons: 0, x: 0, y: 0, y2: 1, presses: [] })).toHaveLength(12);
    expect(encodeInput({ seq: 1, buttons: 0, x: 0, y: 0, presses: [] })).toHaveLength(10);
  });

  it("axis clamps and ignores non-numbers", () => {
    expect(axisToI8(2)).toBe(127);
    expect(axisToI8(-2)).toBe(-127);
    expect(axisToI8(NaN)).toBe(0);
    expect(axisToI8(0.5)).toBe(64);
  });
});

group("shell frame (protocol.rs shell_frame)", () => {
  it("inserts the seat after the type byte", () => {
    const p = encodeInput({ seq: 7, buttons: 1, x: 3 / 127, y: -3 / 127, presses: [4, 0, 0, 0] });
    expect(shellFrame(p, 5)).toEqual([2, 5, 7, 0, 1, 3, 0xfd, 4, 0, 0, 0]);
  });

  it("twin frames are 13 bytes", () => {
    const p = encodeInput({ seq: 0x1234, buttons: 5, x: -1, y: 1, x2: -1, y2: 64 / 127, presses: [1, 2, 255, 0] });
    expect(shellFrame(p, 4)).toEqual([3, 4, 0x34, 0x12, 5, 0x81, 0x7f, 0x81, 64, 1, 2, 255, 0]);
  });
});

group("describe", () => {
  it("labels every byte, in order, with the right offsets", () => {
    const f = describe({ seq: 300, buttons: 1, x: 0, y: 0, presses: [7, 0, 0, 0] });
    expect(f.map((x) => x.name)).toEqual(["type", "seq", "buttons", "x", "y", "press0", "press1", "press2", "press3"]);
    expect(f.flatMap((x) => x.bytes)).toEqual([2, 0x2c, 0x01, 1, 0, 0, 7, 0, 0, 0]);
    expect(f.map((x) => x.offset)).toEqual([0, 1, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("adds the seat for a shell frame and x2/y2 for twin stick", () => {
    const f = describe({ seq: 1, buttons: 0, x: 0, y: 0, x2: 0.5, y2: 0, presses: [0, 0, 0, 0] }, { shell: true, seat: 3 });
    expect(f.map((x) => x.name).slice(0, 2)).toEqual(["type", "seat"]);
    expect(f.find((x) => x.name === "x2")?.bytes).toEqual([64]);
    expect(f.reduce((n, x) => n + x.bytes.length, 0)).toBe(13);
  });

  it("formats hex and signed bytes", () => {
    expect(hex(0x2c)).toBe("2C");
    expect(asI8(0x81)).toBe(-127);
    expect(asI8(64)).toBe(64);
  });
});
