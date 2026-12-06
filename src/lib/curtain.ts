// Where the page-transition curtain is, so heavy visuals can stay out of its way. "open": no transition running;
// "moving": layers travelling over the page; "closed": the page is fully hidden and is being swapped.
export type Curtain = "open" | "moving" | "closed";

let state: Curtain = "open";
const listeners = new Set<() => void>();

export const getCurtain = (): Curtain => state;

export function setCurtain(next: Curtain) {
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
}

export function subscribeCurtain(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
