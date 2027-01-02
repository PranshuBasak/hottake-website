import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RankChart, ShareChart, TrendChart } from "@/components/admin/charts";
import { adminFilters } from "@/components/admin/page-filters";
import { ErrorNote, Kpi, Loading, num, PageHeader, Panel, Table } from "@/components/admin/ui";
import { loadApp } from "@/lib/admin-data";

export const metadata: Metadata = { title: "App" };

const OS_NAMES: Record<string, string> = { windows: "Windows", macos: "Mac", linux: "Linux" };

export default function AppPage({ searchParams }: PageProps<"/admin/app">) {
  return (
    <>
      <PageHeader title="App">
        How the desktop app is used. Only laptops whose host agreed to share usage are counted, so real use is higher.
      </PageHeader>
      <Suspense fallback={<Loading />}>
        <App searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function App({ searchParams }: Pick<PageProps<"/admin/app">, "searchParams">) {
  const { f, bar } = await adminFilters(searchParams, ["country"]);
  const r = await loadApp(f);
  if (!r.ok) return <div className="space-y-6">{bar}<ErrorNote message={r.error} /></div>;
  const d = r.data;
  return (
    <div className="space-y-6">
      {bar}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Kpi label="Active laptops" value={d.laptops} />
        <Kpi label="App opens" value={d.opens} />
        <Kpi label="Games played" value={d.plays} />
        <Kpi label="Hours played" value={Math.round(d.seconds / 3600)} />
      </div>
      <Panel title="Per day">
        <TrendChart
          data={d.daily}
          series={[
            { key: "plays", label: "Games played", color: "var(--ember)" },
            { key: "laptops", label: "Active laptops", color: "var(--amber)" },
          ]}
        />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Players per game">
          <RankChart data={d.party_sizes.map((p) => ({ label: p.label === 1 ? "1 player" : `${p.label} players`, value: p.value }))} label="Games played" />
        </Panel>
        <Panel title="By system" note="Each laptop once, as it was last seen.">
          <ShareChart data={d.os.map((o) => ({ label: OS_NAMES[o.label] ?? o.label, value: o.value }))} />
        </Panel>
        <Panel title="By country" note="Each laptop once, as it was last seen.">
          <RankChart data={d.countries} label="Laptops" />
        </Panel>
        <Panel title="By app version" note="Each laptop once, as it was last seen.">
          <RankChart data={d.versions} label="Laptops" color="var(--amber)" />
        </Panel>
      </div>
      <Panel title="Games" note="Built-in games only. Plays under five seconds aren't sent.">
        <Table head={["Game", "Times played", "Minutes", "Average players"]} empty={!d.games.length}>
          {d.games.map((g) => (
            <tr key={g.game_id}>
              <td className="px-4 py-3 font-medium">
                {g.known ? (
                  <Link href={`/games/${g.game_id}`} className="hover:text-amber hover:underline">
                    {g.name}
                  </Link>
                ) : (
                  g.name
                )}
              </td>
              <td className="px-4 py-3 tabular-nums">{num(g.plays)}</td>
              <td className="px-4 py-3 tabular-nums">{num(g.minutes)}</td>
              <td className="px-4 py-3 tabular-nums">{g.players}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
