"use client";

import { slug as toSlug } from "github-slugger";
import { useLesson } from "./lesson";

/**
 * One screen of a lesson. In step mode only the active step is shown (the others stay in the HTML, hidden, so
 * the page still reads without JavaScript and the text is searchable); in one-page mode every step shows.
 */
export function Step({ title, children }: { title: string; children: React.ReactNode }) {
  const lesson = useLesson();
  const id = toSlug(title);
  const hidden = lesson ? lesson.mode === "steps" && lesson.activeId !== id : false;
  return (
    <section id={id} hidden={hidden} className="learn-step scroll-mt-40" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}
