"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Search, X } from "lucide-react";
import { CommandPalette, type CommandItem } from "@/components/interior/command-palette";
import { docsPages } from "@/lib/docs";

function isOutside(event: PointerEvent<HTMLDialogElement>) {
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

/** Ctrl/⌘ K opens search. The search button also accepts / when focused. */
export function DocsSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const close = () => dialog.current?.close();

  const items = useMemo<CommandItem[]>(
    () =>
      docsPages().flatMap((p) => [
        { id: p.slug, label: p.title, hint: p.section, keywords: p.description },
        ...p.chunks
          .filter((c) => c.id)
          .map((c) => ({ id: `${p.slug}#${c.id}`, label: c.title, hint: p.title, keywords: c.text })),
      ]),
    [],
  );

  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat || e.altKey) return;
      const command = e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey;
      const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && e.target === trigger.current;
      if (!command && !slash) return;
      e.preventDefault();
      setOpen(true);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
        className="flex h-10 w-10 items-center justify-center gap-2 rounded-xl border border-border bg-bg-1 text-sm text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground lg:w-full lg:px-3"
        aria-label="Search the docs"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K /"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 text-left lg:inline">Search docs</span>
        <kbd className="hidden rounded-md border border-border px-1.5 font-mono text-[11px] lg:inline">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search the docs"
        closedby="any"
        onClose={() => setOpen(false)}
        onPointerDown={(event) => {
          if (!("closedBy" in HTMLDialogElement.prototype)) pressedBackdrop.current = isOutside(event);
        }}
        onPointerUp={(event) => {
          if (pressedBackdrop.current && isOutside(event)) close();
          pressedBackdrop.current = false;
        }}
        className="fixed inset-x-0 top-[8dvh] mx-auto max-h-[84dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl bg-bg-1 p-0 text-foreground shadow-2xl backdrop:bg-black/65"
      >
        {open && (
          <div className="flex flex-col">
            <CommandPalette
              items={items}
              label="Search the docs"
              placeholder="Search architecture, SDK, building…"
              emptyLabel="Nothing matches. Try another word."
              maxRows={8}
              autoFocus
              onSelect={(item) => {
                close();
                const [slug, hash] = item.id.split("#");
                router.push(`${slug === "index" ? "/docs" : `/docs/${slug}`}${hash ? `#${hash}` : ""}`);
              }}
            />
            <form method="dialog" className="self-end">
              <button
                type="submit"
                className="m-2 inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground hover:bg-bg-3 hover:text-foreground"
              >
                <X className="size-4" aria-hidden /> Close
              </button>
            </form>
          </div>
        )}
      </dialog>
    </>
  );
}
