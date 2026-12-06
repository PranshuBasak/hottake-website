import { describe, expect, it } from "vitest";
import { EMPTY, markDone, moduleOf, parseProgress, recordAnswer, recordScore, resetModule, resumeSlug, stepShare, toggleTask, visitStep } from "./progress";

describe("progress", () => {
  it("records visited steps once and remembers the last one", () => {
    let p = visitStep(EMPTY, "m", "a", 1);
    p = visitStep(p, "m", "b", 2);
    p = visitStep(p, "m", "a", 3);
    expect(moduleOf(p, "m")).toMatchObject({ step: "a", seen: ["a", "b"], at: 3 });
    expect(visitStep(p, "m", "a", 4)).toBe(p);
    expect(EMPTY.modules).toEqual({});
  });

  it("keeps the best quiz score only", () => {
    let p = recordScore(EMPTY, "m", 0.5, 1);
    p = recordScore(p, "m", 0.3, 2);
    expect(moduleOf(p, "m").best).toBe(0.5);
    p = recordScore(p, "m", 0.9, 3);
    expect(moduleOf(p, "m").best).toBe(0.9);
  });

  it("toggles tasks, records answers, marks done, resets", () => {
    let p = toggleTask(EMPTY, "m", "t1");
    p = recordAnswer(p, "m", "q1", 2, true);
    p = markDone(p, "m");
    expect(moduleOf(p, "m")).toMatchObject({ tasks: ["t1"], answers: { q1: { value: 2, correct: true } }, done: true });
    p = toggleTask(p, "m", "t1");
    expect(moduleOf(p, "m").tasks).toEqual([]);
    expect(moduleOf(resetModule(p, "m"), "m").seen).toEqual([]);
  });

  it("round-trips through JSON and rejects anything else", () => {
    const p = recordAnswer(visitStep(EMPTY, "m", "a", 1), "m", "q", [1, 2], false, 2);
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
    expect(parseProgress("not json")).toBeNull();
    expect(parseProgress(JSON.stringify({ v: 2, modules: {} }))).toBeNull();
    expect(parseProgress(JSON.stringify({ v: 1, modules: { m: { best: 7 } } }))).toBeNull();
    expect(parseProgress(null)).toBeNull();
  });

  it("measures the share of steps seen", () => {
    const p = visitStep(visitStep(EMPTY, "m", "a"), "m", "gone");
    expect(stepShare(p, "m", ["a", "b"])).toBe(0.5);
    expect(stepShare(p, "m", [])).toBe(0);
  });

  it("resumes the most recent unfinished module, else the first unfinished", () => {
    const order = ["m0", "m1", "m2"];
    expect(resumeSlug(EMPTY, order)).toBe("m0");
    let p = visitStep(EMPTY, "m1", "a", 10);
    p = visitStep(p, "m2", "a", 20);
    expect(resumeSlug(p, order)).toBe("m2");
    p = markDone(p, "m2", 30);
    expect(resumeSlug(p, order)).toBe("m1");
    p = markDone(markDone(p, "m1", 40), "m0", 50);
    expect(resumeSlug(p, order)).toBe("m0");
  });
});
