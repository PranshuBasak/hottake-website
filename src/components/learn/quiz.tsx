"use client";

import { useEffect } from "react";
import { Trophy } from "lucide-react";
import { hash, score, type Question } from "@/lib/learn/quiz";
import { moduleOf, recordAnswer, recordScore, type Progress } from "@/lib/learn/progress";
import { useLesson } from "./lesson";
import { QuestionCard } from "./question";
import { useProgress } from "./use-progress";

const forget = (p: Progress, slug: string, id: string): Progress => {
  const m = moduleOf(p, slug);
  const answers = { ...m.answers };
  delete answers[id];
  return { v: 1, modules: { ...p.modules, [slug]: { ...m, answers } } };
};

/** A single question inside a step. Its id comes from the question text, so it survives reordering. */
export function Check(props: Question) {
  const lesson = useLesson();
  const slug = lesson?.slug ?? "_";
  const [progress, change] = useProgress();
  const id = `c-${hash(props.q)}`;
  const saved = moduleOf(progress, slug).answers[id];
  return (
    <QuestionCard
      q={props}
      qid={id}
      saved={saved}
      onAnswer={(value, correct) => change((p) => recordAnswer(p, slug, id, value, correct))}
      onReset={() => change((p) => forget(p, slug, id))}
    />
  );
}

/** The end-of-module quiz: every question answerable and retryable; the best full score is kept. */
export function Quiz({ questions }: { questions: Question[] }) {
  const lesson = useLesson();
  const slug = lesson?.slug ?? "_";
  const [progress, change] = useProgress();
  const answers = moduleOf(progress, slug).answers;
  const ids = questions.map((q) => `q-${hash(q.q)}`);
  const answeredCount = ids.filter((id) => answers[id]).length;
  const fraction = score(answers, ids);
  const complete = answeredCount === ids.length && ids.length > 0;
  const best = moduleOf(progress, slug).best;

  useEffect(() => {
    if (complete) change((p) => recordScore(p, slug, fraction));
  }, [complete, fraction, slug, change]);

  return (
    <div>
      <p className="not-prose mb-2 text-sm text-muted-foreground">
        {answeredCount} of {ids.length} answered
        {best !== undefined && ` · best score ${Math.round(best * 100)}%`}. Aim for 80% before moving on.
      </p>
      {questions.map((q, i) => (
        <QuestionCard
          key={ids[i]}
          q={q}
          qid={ids[i]}
          number={i + 1}
          saved={answers[ids[i]]}
          onAnswer={(value, correct) => change((p) => recordAnswer(p, slug, ids[i], value, correct))}
          onReset={() => change((p) => forget(p, slug, ids[i]))}
        />
      ))}
      {complete && (
        <div role="status" className="not-prose mt-8 flex items-center gap-4 rounded-2xl border border-amber/50 bg-amber/10 p-5 text-foreground">
          <Trophy className="size-8 shrink-0 text-amber" aria-hidden />
          <div>
            <p className="text-lg font-bold">
              {Math.round(fraction * ids.length)} / {ids.length} — {Math.round(fraction * 100)}%
            </p>
            <p className="text-sm text-muted-foreground">
              {fraction >= 0.8 ? "Ready for the next module." : "Re-read the steps behind the red ones, then press Try again on them."}
            </p>
          </div>
        </div>
      )}
      {!complete && (
        <button
          type="button"
          className="not-prose mt-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          onClick={() => change((p) => ids.reduce((acc, id) => forget(acc, slug, id), p))}
          hidden={answeredCount === 0}
        >
          Clear my answers
        </button>
      )}
    </div>
  );
}
