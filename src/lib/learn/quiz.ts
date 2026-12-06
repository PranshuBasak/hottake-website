// Quiz questions: types, grading and small helpers. Pure, no DOM (tested in quiz.test.ts).

/** Every question may carry a short `code` snippet, shown under the question as a plain code block. */
type Base = { q: string; explain: string; code?: string };
export type ChoiceQuestion = Base & { type?: "choice"; options: string[]; answer: number };
export type MultiQuestion = Base & { type: "multi"; options: string[]; answer: number[] };
export type InputQuestion = Base & { type: "input"; answer: string[]; placeholder?: string };
export type OrderQuestion = Base & { type: "order"; items: string[] };
export type Question = ChoiceQuestion | MultiQuestion | InputQuestion | OrderQuestion;

/** What a learner submitted: an option index, a set of indexes, a string, or item indexes in their order. */
export type AnswerValue = number | number[] | string;

export const kindOf = (q: Question) => q.type ?? "choice";

/** Lower case, trimmed, inner whitespace collapsed, and a trailing full stop dropped. */
export function normalise(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
}

export function grade(q: Question, value: AnswerValue): boolean {
  switch (kindOf(q)) {
    case "choice":
      return value === (q as ChoiceQuestion).answer;
    case "multi": {
      if (!Array.isArray(value)) return false;
      const want = [...(q as MultiQuestion).answer].sort((a, b) => a - b);
      const got = [...new Set(value)].sort((a, b) => a - b);
      return want.length === got.length && want.every((n, i) => n === got[i]);
    }
    case "input":
      return typeof value === "string" && (q as InputQuestion).answer.some((a) => normalise(a) === normalise(value));
    case "order":
      return Array.isArray(value) && value.length === (q as OrderQuestion).items.length && value.every((n, i) => n === i);
  }
}

/** A small seeded PRNG (mulberry32) so the "order" shuffle is the same on the server and in the browser. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Item indexes 0..n-1 in a deterministic shuffled order that is never already correct (for n > 1). */
export function shuffled(n: number, seed: string): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  const r = rng(hash(seed));
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (n > 1 && out.every((v, i) => v === i)) out.push(out.shift()!);
  return out;
}

/** Move the entry at `from` one place up (-1) or down (+1). Returns a new array. */
export function move<T>(list: T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

export type InlineToken = { kind: "text" | "code" | "bold"; text: string };

/** Splits `code` and **bold** spans out of question text. Anything else stays plain text. */
export function inline(text: string): InlineToken[] {
  const out: InlineToken[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    out.push(m[1] !== undefined ? { kind: "code", text: m[1] } : { kind: "bold", text: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** Fraction correct over `ids`, counting unanswered as wrong. */
export function score(answers: Record<string, { correct: boolean }>, ids: string[]): number {
  if (!ids.length) return 0;
  return ids.filter((id) => answers[id]?.correct).length / ids.length;
}
