import { inline } from "@/lib/learn/quiz";

/** Renders `code` and **bold** spans inside quiz text. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {inline(text).map((t, i) =>
        t.kind === "code" ? (
          <code key={i}>{t.text}</code>
        ) : t.kind === "bold" ? (
          <strong key={i}>{t.text}</strong>
        ) : (
          <span key={i}>{t.text}</span>
        ),
      )}
    </>
  );
}
