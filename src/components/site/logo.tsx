import { useId } from "react";
import { cn } from "@/lib/utils";

/** Flame-in-a-controller mark + wordmark. */
export function Logo({ className, withWord = true }: { className?: string; withWord?: boolean }) {
  // Give each instance a gradient that can be used even when another logo is hidden.
  const flame = `ht-flame-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 32 32" className="size-7 overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={flame} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#FF6B4F" />
            <stop offset="1" stopColor="#FFD35C" />
          </linearGradient>
        </defs>
        <rect x="2" y="9" width="28" height="18" rx="9" fill="#221A17" stroke="#FF6B4F" strokeOpacity=".5" />
        <path
          d="M16 3c1.6 3.2 5.4 5.4 5.4 10.2A5.4 5.4 0 0 1 16 18.6a5.4 5.4 0 0 1-5.4-5.4c0-2.4 1.2-3.6 2.2-4.8.3 1.6 1 2.6 2 3-.4-3.2.4-5.8 1.2-8.4Z"
          fill={`url(#${flame})`}
        />
        <circle cx="8.5" cy="20" r="1.6" fill="#3EC1FF" />
        <circle cx="23.5" cy="20" r="1.6" fill="#FFD23F" />
        {/* A Santa hat at Christmas and a party hat at New Year, on the pad's right shoulder. */}
        <g className="season-christmas" transform="rotate(16 25 9)">
          <path d="M19.5 9 C20 2 26 -2 32 2 C29.5 2 29.5 5 30.5 9 Z" fill="#E23B32" />
          <rect x="18.4" y="7.6" width="13.2" height="3.6" rx="1.8" fill="#fff" />
          <circle cx="32.4" cy="2.6" r="2" fill="#fff" />
        </g>
        <g className="season-newyear" transform="rotate(16 25 9)">
          <path d="M20 10 L25 -3 L30 10 Z" fill="#7FD4FF" />
          <path d="M21.6 6 L28 8.6 M23.2 1.8 L26.8 3.4" stroke="#FFD35C" strokeWidth="1.6" />
          <circle cx="25" cy="-3" r="1.9" fill="#FFD35C" />
        </g>
      </svg>
      {withWord && <span className="font-heading text-xl font-extrabold tracking-tight">HotTake</span>}
    </span>
  );
}
