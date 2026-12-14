-- Will It Translate analytics. Run once in the Supabase SQL editor (safe to run again).
-- Requires schema.sql. Only the referral tracker owner can read settings row 1.
-- Run unchanged. Keep wit_stats as security invoker so both tables enforce RLS.
--
-- What's stored: anonymous events from the Will It Translate pages. A visitor is a random id
-- kept in their own browser; there are no names, emails, IP addresses or cookies.

do $$
begin
  if not exists (
    select 1 from pg_class where oid = 'public.settings'::regclass and relrowsecurity
  ) or not exists (select 1 from public.settings where id = 1) then
    raise exception 'Set up the referral tracker settings and row security first';
  end if;
end $$;

create table if not exists public.wit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor uuid not null,
  session uuid not null,
  page text not null check (page in ('teams', 'writeup')),
  event text not null check (event in
    ('view', 'team', 'skill', 'mode', 'profile', 'search', 'section', 'outbound', 'replay', 'leave')),
  detail text check (length(detail) <= 80),
  seconds int check (seconds between 0 and 86400),
  source text check (length(source) <= 40),
  device text check (device in ('phone', 'tablet', 'desktop'))
);
create index if not exists wit_events_at on public.wit_events (at);
create index if not exists wit_events_session on public.wit_events (session, at);

-- Nobody touches the table directly except the owner, who can read it.
alter table public.wit_events enable row level security;
revoke all on public.wit_events from anon, authenticated;
grant select on public.wit_events to authenticated;
grant select (id) on public.settings to authenticated;
drop policy if exists owner_wit_events on public.wit_events;
create policy owner_wit_events on public.wit_events for select to authenticated
  using (exists (select 1 from public.settings where id = 1));

-- The pages log through this function only. Bad values are dropped, not errors, and one
-- session can add at most 150 events an hour.
create or replace function public.log_wit_event(
  p_visitor uuid, p_session uuid, p_page text, p_event text,
  p_detail text default null, p_seconds int default null, p_source text default null, p_device text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from wit_events e
      where e.session = p_session and e.at > now() - interval '1 hour') >= 150 then
    return;
  end if;
  insert into wit_events (visitor, session, page, event, detail, seconds, source, device)
  values (p_visitor, p_session, p_page, p_event, left(p_detail, 80), p_seconds,
          left(lower(p_source), 40), p_device);
exception when check_violation or not_null_violation then
  return;
end $$;

-- Everything the dashboard shows, computed in the database, for the owner only.
create or replace function public.wit_stats(p_since timestamptz)
returns json language plpgsql stable security invoker set search_path = public as $$
declare
  result json;
begin
  if not exists (select 1 from public.settings where id = 1) then
    raise exception 'not allowed';
  end if;
  with ev as (select * from wit_events where at >= p_since),
  views as (select * from ev where event = 'view'),
  sessions as (
    select session, min(page) as page,
      bool_or(event in ('team', 'skill', 'mode', 'profile', 'search', 'replay')) as interacted,
      bool_or(event = 'profile') as profile,
      bool_or(event = 'section' and detail = 'report-card') as report_card,
      max(seconds) filter (where event = 'leave') as seconds
    from ev group by session
  )
  select json_build_object(
    'totals', json_build_object(
      'views', (select count(*) from views),
      'visitors', (select count(distinct visitor) from views),
      'sessions', (select count(distinct session) from views),
      'linkedin', (select count(*) from views where source = 'linkedin'),
      'median_seconds', (select percentile_cont(0.5) within group (order by seconds) from sessions where seconds is not null)
    ),
    'funnel', json_build_object(
      'opened', (select count(*) from sessions where page = 'teams'),
      'interacted', (select count(*) from sessions where page = 'teams' and interacted),
      'profile', (select count(*) from sessions where page = 'teams' and profile),
      'report_card', (select count(*) from sessions where page = 'teams' and report_card)
    ),
    'by_day', coalesce((select json_agg(d order by d.day) from (
      select date_trunc('day', at at time zone 'America/Chicago')::date as day,
             count(*) as views, count(distinct visitor) as visitors
      from views group by 1) d), '[]'),
    'pages', coalesce((select json_agg(p) from (
      select page as name, count(*) as n from views group by 1 order by 2 desc) p), '[]'),
    'sources', coalesce((select json_agg(s) from (
      select coalesce(source, 'direct') as name, count(*) as n from views group by 1 order by 2 desc limit 12) s), '[]'),
    'devices', coalesce((select json_agg(s) from (
      select coalesce(device, 'unknown') as name, count(*) as n from views group by 1 order by 2 desc) s), '[]'),
    'events', coalesce((select json_agg(s) from (
      select event as name, count(*) as n, count(distinct session) as sessions
      from ev where event not in ('view', 'leave') group by 1 order by 2 desc) s), '[]'),
    'teams', coalesce((select json_agg(s) from (
      select detail as name, count(*) as n from ev
      where event = 'team' or (event = 'view' and page = 'teams')
      group by 1 order by 2 desc limit 15) s), '[]'),
    'skills', coalesce((select json_agg(s) from (
      select detail as name, count(*) as n from ev where event = 'skill' group by 1 order by 2 desc) s), '[]'),
    'profiles', coalesce((select json_agg(s) from (
      select detail as name, count(*) as n from ev where event = 'profile' group by 1 order by 2 desc limit 15) s), '[]'),
    'outbound', coalesce((select json_agg(s) from (
      select detail as name, count(*) as n from ev where event = 'outbound' group by 1 order by 2 desc) s), '[]')
  ) into result;
  return result;
end $$;

revoke all on function public.log_wit_event(uuid, uuid, text, text, text, int, text, text) from public;
revoke all on function public.wit_stats(timestamptz) from public;
grant execute on function public.log_wit_event(uuid, uuid, text, text, text, int, text, text) to anon, authenticated;
grant execute on function public.wit_stats(timestamptz) to authenticated;
