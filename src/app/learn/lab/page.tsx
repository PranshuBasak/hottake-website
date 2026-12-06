import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PLANNED, visuals } from "@/components/learn/viz";

export const metadata: Metadata = { title: "Visual lab · Learn", description: "Every interactive visual in the HotTake course on one page." };

/** Every course visual on one page, for checking them side by side (link-only, like the rest of /learn). */
export default function LabPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Course map
      </Link>
      <h1 className="mt-6 text-4xl font-extrabold">Visual lab</h1>
      <p className="mt-3 text-muted-foreground">Every interactive visual from the course, in one place.</p>
      {PLANNED.map((name) => {
        const Visual = visuals[name];
        return (
          <section key={name} id={name} className="mt-10">
            <h2 className="font-mono text-sm text-amber">&lt;{name} /&gt;</h2>
            <Visual />
          </section>
        );
      })}
    </div>
  );
}
