"use client";

import { AlertTriangle } from "lucide-react";
import { useSearchParams } from "next/navigation";

export function UnavailableNotice() {
  const errors = useSearchParams().getAll("error");
  if (errors.length !== 1 || errors[0] !== "unavailable") return null;
  return (
    <p role="alert" className="mt-6 flex items-start gap-2 rounded-2xl border border-warn/40 bg-warn/10 p-4 text-sm">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
      The download server didn&apos;t answer just now. Please try again in a minute.
    </p>
  );
}
