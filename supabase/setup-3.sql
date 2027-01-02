-- HotTake website: usage reports from the desktop app. Paste into Supabase > SQL Editor > New query > Run.
-- Safe to run again if a previous run stopped part-way.

-- Usage reports from the desktop app, sent only by hosts who agreed to share them.
-- No names, no IP addresses: a random id per laptop, the app version, the system and the country.

create table if not exists public.app_events (
  id uuid primary key,                         -- made by the app, so a report sent twice counts once
  install_id uuid not null,
  name text not null check (name in ('open', 'game')),
  game_id text check (game_id ~ '^[a-z0-9-]{2,40}$'),
  players smallint check (players between 0 and 8),
  seconds int check (seconds between 0 and 86400),
  version text not null check (char_length(version) <= 30),
  os text not null check (os in ('windows', 'macos', 'linux')),
  country text,
  created_at timestamptz not null,             -- when it happened on the laptop
  received_at timestamptz not null default now(),
  check ((name = 'game') = (game_id is not null))
);
create index if not exists app_events_created_idx on public.app_events (created_at);
create index if not exists app_events_install_idx on public.app_events (install_id, received_at);

alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;

-- Events older than 31 days are ignored (the app keeps unsent ones for 30), and so is a laptop past 1,000 a day.
create or replace function public.log_app_usage(p_install uuid, p_version text, p_os text, p_country text, p_events jsonb)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.app_events (id, install_id, name, game_id, players, seconds, version, os, country, created_at)
  select e.id, p_install, e.name, e.game, e.players, e.seconds, p_version, p_os, left(p_country, 2), least(to_timestamp(e.at), now())
  from jsonb_to_recordset(p_events) as e(id uuid, at bigint, name text, game text, players smallint, seconds int)
  where to_timestamp(e.at) > now() - interval '31 days'
    and (select count(*) from public.app_events where install_id = p_install and received_at > now() - interval '1 day') < 1000
  on conflict (id) do nothing;
$$;

create or replace function public.admin_app(p_from timestamptz, p_to timestamptz, p_country text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with e as (select * from public.app_events where created_at >= p_from and created_at < p_to and (p_country is null or country = p_country)),
       plays as (select * from e where name = 'game'),
       -- One row per laptop, as it was last seen: an update must not count it under two versions.
       laptops as (select distinct on (install_id) version, os, country from e order by install_id, created_at desc)
  select jsonb_build_object(
    'laptops', (select count(*) from laptops),
    'opens', (select count(*) from e where name = 'open'),
    'plays', (select count(*) from plays),
    'seconds', (select coalesce(sum(seconds), 0) from plays),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', g.day, 'laptops', coalesce(x.laptops, 0), 'plays', coalesce(x.plays, 0)) order by g.day)
      from generate_series(date_trunc('day', p_from), date_trunc('day', p_to - interval '1 second'), interval '1 day') as g(day)
      left join (select date_trunc('day', created_at) as day, count(distinct install_id) laptops, count(*) filter (where name = 'game') plays from e group by 1) x on x.day = g.day
    ), '[]'::jsonb),
    'games', coalesce((
      select jsonb_agg(jsonb_build_object('game_id', game_id, 'plays', n, 'seconds', s, 'players', p) order by n desc, s desc, game_id)
      from (select game_id, count(*) n, sum(seconds) s, round(avg(players), 1) p from plays group by 1) t
    ), '[]'::jsonb),
    'party_sizes', coalesce((select jsonb_agg(jsonb_build_object('label', k, 'value', n) order by k) from (select coalesce(players, 0) k, count(*) n from plays group by 1) t), '[]'::jsonb),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('label', k, 'value', n) order by n desc, k) from (select version k, count(*) n from laptops group by 1) t), '[]'::jsonb),
    'os', coalesce((select jsonb_agg(jsonb_build_object('label', k, 'value', n) order by n desc, k) from (select os k, count(*) n from laptops group by 1) t), '[]'::jsonb),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('label', k, 'value', n) order by n desc, k) from (select coalesce(country, 'unknown') k, count(*) n from laptops group by 1 order by n desc, k limit 15) t), '[]'::jsonb)
  );
$$;

-- Same as before, plus countries only the app has been used in.
create or replace function public.admin_filter_options()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'countries', coalesce((select jsonb_agg(c order by c) from (select country c from public.sessions where country is not null union select country from public.app_events where country is not null) t), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(d order by d) from (select distinct coalesce(device_type, 'desktop') d from public.sessions) t), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(p order by p) from (select distinct path p from public.events where name = 'page_view' limit 200) t), '[]'::jsonb)
  );
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'log_app_usage(uuid, text, text, text, jsonb)', 'admin_app(timestamptz, timestamptz, text)', 'admin_filter_options()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ───────────── retention: same as before, plus app events after 13 months ─────────────

create or replace function public.purge_old_metrics()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.sessions set ip = null, user_agent = null where started_at < now() - interval '90 days' and (ip is not null or user_agent is not null);
  update public.downloads set ip = null where created_at < now() - interval '90 days' and ip is not null;
  update public.subscribers set consent_ip = null where created_at < now() - interval '90 days' and consent_ip is not null;
  update public.game_comments set ip = null where created_at < now() - interval '90 days' and ip is not null;
  delete from public.admin_login_attempts where created_at < now() - interval '1 day';
  delete from public.events where created_at < now() - interval '13 months';
  delete from public.sessions where started_at < now() - interval '13 months';
  delete from public.visitors where last_seen < now() - interval '13 months';
  delete from public.app_events where created_at < now() - interval '13 months';
$$;
revoke execute on function public.purge_old_metrics() from public, anon, authenticated;
