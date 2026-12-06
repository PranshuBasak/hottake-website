import { VizFrame } from "./frame";

/** Stands in for a visual that isn't built yet, so the lesson around it still renders. */
export function placeholder(name: string) {
  function Placeholder() {
    return (
      <VizFrame title={name}>
        <p className="py-6 text-center text-sm text-muted-foreground">This interactive visual is still being built.</p>
      </VizFrame>
    );
  }
  Placeholder.displayName = `Placeholder(${name})`;
  return Placeholder;
}
