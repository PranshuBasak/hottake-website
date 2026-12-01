import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SplitHeading } from "@/components/site/reveal";
import { playersLabel, type Game } from "@/lib/games";
import { gameCount } from "@/lib/site";

export type StripGame = Pick<Game, "id" | "name" | "thumb" | "players">;

export function GameStrip({ games }: { games: StripGame[] }) {
  const half = Math.ceil(games.length / 2);
  const rows = [games.slice(0, half), games.slice(half)];

  return (
    <section aria-labelledby="shelf-title" className="relative overflow-hidden py-24">
      <div className="container-site mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow mb-4">The shelf</p>
          <SplitHeading className="max-w-2xl text-4xl font-extrabold sm:text-6xl">
            <span id="shelf-title">{gameCount} games, preloaded. Brawls, bluffs, races and co-op.</span>
          </SplitHeading>
        </div>
        <Link href="/games" className="group inline-flex items-center gap-2 font-semibold text-amber hover:text-foreground">
          See every game <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>

      <div className="container-site space-y-4">
        {rows.map((row, r) => (
          <div key={r} className="snap-x snap-proximity overflow-x-auto overscroll-x-contain py-2 [scrollbar-width:thin]">
            <ul className="flex w-max gap-5">
              {row.map((g) => (
                <li key={g.id} className="shrink-0 snap-start">
                  <Link
                    href={`/games/${g.id}`}
                    prefetch={false}
                    className="block w-[240px] overflow-hidden rounded-2xl border border-border bg-bg-1 transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber sm:w-[300px]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size local WebP; next/image adds nothing here */}
                    <img
                      src={g.thumb}
                      alt=""
                      width={300}
                      height={169}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="aspect-[16/9] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-3 p-4">
                      <span className="truncate font-heading text-lg font-bold">{g.name}</span>
                      <span className="shrink-0 rounded-full bg-bg-3 px-2.5 py-0.5 text-xs text-muted-foreground">{playersLabel(g)} players</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
