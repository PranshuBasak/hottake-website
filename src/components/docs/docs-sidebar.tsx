"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DocsSearch } from "./docs-search";

type Nav = { section: string; pages: { slug: string; title: string }[] }[];

const href = (slug: string) => (slug === "index" ? "/docs" : `/docs/${slug}`);

function NavList({ nav, onNavigate }: { nav: Nav; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Documentation" className="space-y-7">
      {nav.map((group) => (
        <div key={group.section}>
          <p className="eyebrow mb-2">{group.section}</p>
          <ul className="space-y-0.5 border-l border-border">
            {group.pages.map((p) => {
              const active = pathname === href(p.slug);
              return (
                <li key={p.slug}>
                  <Link
                    href={href(p.slug)}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "-ml-px block border-l py-1.5 pl-4 text-sm transition-colors",
                      active ? "border-ember font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-white/30 hover:text-foreground",
                    )}
                  >
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function DocsSidebar({ nav }: { nav: Nav }) {
  const [open, setOpen] = useState(false);
  return (
    <aside>
      <div className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pr-2 lg:pb-10 lg:[scrollbar-width:thin]">
        <div className="flex gap-2 lg:block">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex h-10 flex-1 items-center justify-between rounded-xl border border-border bg-bg-1 px-4 text-sm font-semibold lg:hidden"
          >
            Docs menu <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
          <DocsSearch />
        </div>
        <div className={cn("mt-3 rounded-2xl border border-border bg-bg-1 p-5 lg:mt-6 lg:block lg:border-0 lg:bg-transparent lg:p-0", !open && "hidden")}>
          <NavList nav={nav} onNavigate={() => setOpen(false)} />
        </div>
      </div>
    </aside>
  );
}
