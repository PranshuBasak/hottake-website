"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { grade, kindOf, move, shuffled, type AnswerValue, type ChoiceQuestion, type MultiQuestion, type Question } from "@/lib/learn/quiz";
import { Inline } from "./inline";

type Saved = { value: unknown; correct: boolean } | undefined;

function initialDraft(q: Question, qid: string, saved: Saved): AnswerValue | null {
  if (saved) return saved.value as AnswerValue;
  if (kindOf(q) === "order") return shuffled((q as Extract<Question, { type: "order" }>).items.length, qid);
  if (kindOf(q) === "multi") return [];
  if (kindOf(q) === "input") return "";
  return null;
}

/**
 * One interactive question. The learner picks or types, presses Check, and sees whether it was right plus the
 * explanation. "Try again" clears it. `onAnswer` saves the attempt (the caller writes it to progress).
 */
export function QuestionCard({
  q,
  qid,
  number,
  saved,
  onAnswer,
  onReset,
}: {
  q: Question;
  qid: string;
  number?: number;
  saved: Saved;
  onAnswer: (value: AnswerValue, correct: boolean) => void;
  onReset: () => void;
}) {
  const uid = useId();
  const [draft, setDraft] = useState<AnswerValue | null>(() => initialDraft(q, qid, saved));
  const kind = kindOf(q);
  const answered = saved !== undefined;
  const value = (answered ? saved.value : draft) as AnswerValue | null;

  const ready =
    value !== null &&
    (kind === "choice" ? typeof value === "number" : kind === "multi" ? Array.isArray(value) && value.length > 0 : kind === "input" ? String(value).trim() !== "" : true);

  const submit = () => {
    if (!ready || value === null) return;
    onAnswer(value, grade(q, value));
  };
  const retry = () => {
    setDraft(initialDraft(q, qid, undefined));
    onReset();
  };

  return (
    <fieldset
      className={cn(
        "not-prose my-6 rounded-2xl border bg-bg-1 p-5 text-[0.98rem] text-foreground",
        !answered ? "border-border" : saved.correct ? "border-ok/60" : "border-danger/60",
      )}
      data-own-keys={kind === "order" ? "" : undefined}
    >
      <legend className="sr-only">{number ? `Question ${number}` : "Check your understanding"}</legend>
      <p className="mb-4 font-semibold leading-relaxed">
        {number ? <span className="mr-2 text-amber tabular-nums">{number}.</span> : <span className="eyebrow mr-2">Check</span>}
        <Inline text={q.q} />
      </p>
      {q.code && (
        <pre className="mb-4 overflow-x-auto rounded-xl border border-border bg-[#0d0a09] px-4 py-3 font-mono text-[0.82rem] leading-relaxed text-foreground">
          <code>{q.code}</code>
        </pre>
      )}

      {(kind === "choice" || kind === "multi") && (
        <ul className="space-y-2">
          {(q as Extract<Question, { options: string[] }>).options.map((opt, i) => {
            const picked = kind === "choice" ? value === i : Array.isArray(value) && value.includes(i);
            const key = (q as ChoiceQuestion | MultiQuestion).answer;
            const isAnswer = Array.isArray(key) ? key.includes(i) : key === i;
            return (
              <li key={i}>
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                    answered
                      ? isAnswer
                        ? "border-ok/70 bg-ok/10"
                        : picked
                          ? "border-danger/70 bg-danger/10"
                          : "border-border opacity-70"
                      : picked
                        ? "border-amber bg-amber/10"
                        : "border-border hover:border-white/30",
                    answered && "cursor-default",
                  )}
                >
                  <input
                    type={kind === "choice" ? "radio" : "checkbox"}
                    name={uid}
                    className="mt-1 accent-[var(--ember)]"
                    checked={picked}
                    disabled={answered}
                    onChange={() =>
                      setDraft(kind === "choice" ? i : Array.isArray(draft) ? (draft.includes(i) ? draft.filter((n) => n !== i) : [...draft, i]) : [i])
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <Inline text={opt} />
                  </span>
                  {answered && isAnswer && <Check className="mt-0.5 size-4 shrink-0 text-ok" aria-label="correct answer" />}
                  {answered && picked && !isAnswer && <X className="mt-0.5 size-4 shrink-0 text-danger" aria-label="your answer, wrong" />}
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {kind === "input" && (
        <input
          type="text"
          aria-label="Your answer"
          value={String(value ?? "")}
          disabled={answered}
          placeholder={(q as Extract<Question, { type: "input" }>).placeholder ?? "Type your answer"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          className="w-full rounded-xl border border-border bg-bg-0 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-amber"
        />
      )}

      {kind === "order" && Array.isArray(value) && (
        <ol className="space-y-2">
          {value.map((item, pos) => (
            <li
              key={item}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3.5 py-2",
                answered ? (item === pos ? "border-ok/70 bg-ok/10" : "border-danger/70 bg-danger/10") : "border-border",
              )}
            >
              <span className="w-5 text-right text-sm text-muted-foreground tabular-nums">{pos + 1}</span>
              <span className="min-w-0 flex-1">
                <Inline text={(q as Extract<Question, { type: "order" }>).items[item]} />
              </span>
              {!answered && (
                <span className="flex gap-1">
                  <button type="button" aria-label="Move up" disabled={pos === 0} onClick={() => setDraft(move(value, pos, -1))} className="rounded-md border border-border p-1 disabled:opacity-30">
                    <ArrowUp className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={pos === value.length - 1}
                    onClick={() => setDraft(move(value, pos, 1))}
                    className="rounded-md border border-border p-1 disabled:opacity-30"
                  >
                    <ArrowDown className="size-3.5" aria-hidden />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!answered ? (
          <button
            type="button"
            onClick={submit}
            disabled={!ready}
            className="rounded-xl bg-ember px-4 py-2 text-sm font-bold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            Check
          </button>
        ) : (
          <>
            <span role="status" className={cn("inline-flex items-center gap-1.5 text-sm font-bold", saved.correct ? "text-ok" : "text-danger")}>
              {saved.correct ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
              {saved.correct ? "Correct" : "Not quite"}
            </span>
            <button type="button" onClick={retry} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:border-white/30">
              <RotateCcw className="size-3" aria-hidden /> Try again
            </button>
          </>
        )}
      </div>

      {answered && (
        <div className="mt-4 rounded-xl bg-bg-2 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          {kind === "input" && !saved.correct && (
            <p className="mb-1.5 text-foreground">
              Accepted: <Inline text={(q as Extract<Question, { type: "input" }>).answer.map((a) => `\`${a}\``).join(", ")} />
            </p>
          )}
          {kind === "order" && !saved.correct && <p className="mb-1.5 text-foreground">Green rows are in the right place; red ones are not.</p>}
          <Inline text={q.explain} />
        </div>
      )}
    </fieldset>
  );
}
