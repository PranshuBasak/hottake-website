import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { Lesson } from "@/components/learn/lesson";
import { learnModule, learnModules, learnNeighbours, moduleLabel } from "@/lib/learn/course";

// Known modules are prerendered; unknown slugs resolve before the response so they can 404.
export const instant = false;

export function generateStaticParams() {
  return learnModules().map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const m = learnModule(slug);
  if (!m) return {};
  return { title: `${m.title} · Learn`, description: m.description };
}

export default async function LearnModulePage({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  const m = learnModule(slug);
  if (!m) notFound();
  const { default: Content } = await import(`@/content/learn/${slug}.mdx`);
  const { next } = learnNeighbours(slug);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Course map
      </Link>
      <p className="eyebrow mt-6 mb-3">{moduleLabel(m)}</p>
      <h1 className="text-4xl font-extrabold sm:text-5xl">{m.title}</h1>
      <p className="mt-4 text-lg text-muted-foreground">{m.description}</p>
      <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Clock className="size-3.5" aria-hidden /> about {m.hours} h · {m.steps.length} steps
        {m.quizCount > 0 && ` · ${m.quizCount}-question quiz`}
      </p>
      <div className="mt-8">
        <Lesson slug={slug} steps={m.steps} next={next ? { slug: next.slug, title: next.title } : undefined}>
          <Content />
        </Lesson>
      </div>
    </div>
  );
}
