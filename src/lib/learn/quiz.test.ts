import { describe, expect, it } from "vitest";
import { grade, inline, move, normalise, score, shuffled, type Question } from "./quiz";

describe("grade", () => {
  it("choice: only the answer index is right", () => {
    const q: Question = { q: "?", options: ["a", "b", "c"], answer: 1, explain: "" };
    expect(grade(q, 1)).toBe(true);
    expect(grade(q, 0)).toBe(false);
    expect(grade(q, "1")).toBe(false);
  });

  it("multi: the exact set, in any order, duplicates ignored", () => {
    const q: Question = { type: "multi", q: "?", options: ["a", "b", "c", "d"], answer: [0, 2], explain: "" };
    expect(grade(q, [2, 0])).toBe(true);
    expect(grade(q, [0, 2, 2])).toBe(true);
    expect(grade(q, [0])).toBe(false);
    expect(grade(q, [0, 1, 2])).toBe(false);
    expect(grade(q, 0)).toBe(false);
  });

  it("input: case, spacing and a trailing full stop don't matter", () => {
    const q: Question = { type: "input", q: "?", answer: ["Ten", "10"], explain: "" };
    expect(grade(q, "  ten. ")).toBe(true);
    expect(grade(q, "10")).toBe(true);
    expect(grade(q, "eleven")).toBe(false);
    expect(normalise("  A   B. ")).toBe("a b");
  });

  it("order: right only when every item is in place", () => {
    const q: Question = { type: "order", q: "?", items: ["x", "y", "z"], explain: "" };
    expect(grade(q, [0, 1, 2])).toBe(true);
    expect(grade(q, [1, 0, 2])).toBe(false);
    expect(grade(q, [0, 1])).toBe(false);
  });
});

describe("shuffled", () => {
  it("is a deterministic permutation that never starts out solved", () => {
    for (const n of [2, 3, 4, 7]) {
      for (const seed of ["a", "b", "q-123", "another"]) {
        const s = shuffled(n, seed);
        expect([...s].sort((a, b) => a - b)).toEqual([...Array(n).keys()]);
        expect(s).toEqual(shuffled(n, seed));
        expect(s.every((v, i) => v === i)).toBe(false);
      }
    }
  });
});

it("move swaps neighbours and ignores moves off the ends", () => {
  expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
  expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  expect(move([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
});

it("inline splits code and bold spans", () => {
  expect(inline("a `b` and **c**")).toEqual([
    { kind: "text", text: "a " },
    { kind: "code", text: "b" },
    { kind: "text", text: " and " },
    { kind: "bold", text: "c" },
  ]);
  expect(inline("plain")).toEqual([{ kind: "text", text: "plain" }]);
});

it("score counts unanswered questions as wrong", () => {
  expect(score({ a: { correct: true }, b: { correct: false } }, ["a", "b", "c", "d"])).toBe(0.25);
  expect(score({}, [])).toBe(0);
});
