-- Run after schema.sql. Safe to run more than once.
-- Each person you share with gets their own link and their own list of jobs,
-- and records their referrals separately.

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[A-Za-z0-9]{16,64}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Which jobs a person sees, and whether they referred it.
create table if not exists public.assignments (
  person uuid not null references public.people (id) on delete cascade,
  job uuid not null references public.jobs (id) on delete cascade,
  referred_at timestamptz,
  -- 'self' when the person referred Keenan themselves, otherwise who they went through.
  referred_by text check (length(referred_by) <= 100),
  created_at timestamptz not null default now(),
  primary key (person, job)
);

-- Set when a shared link moves a job to Referred, so undo can restore the old status.
alter table public.jobs add column if not exists status_before_referral text;
alter table public.referral_events add column if not exists person uuid references public.people (id) on delete cascade;

alter table public.people enable row level security;
alter table public.assignments enable row level security;
drop policy if exists owner_people on public.people;
create policy owner_people on public.people for all to authenticated
  using (auth.uid() = 'f0309798-57c1-4eb9-8f43-274d69d9ddef') with check (auth.uid() = 'f0309798-57c1-4eb9-8f43-274d69d9ddef');
drop policy if exists owner_assignments on public.assignments;
create policy owner_assignments on public.assignments for all to authenticated
  using (auth.uid() = 'f0309798-57c1-4eb9-8f43-274d69d9ddef') with check (auth.uid() = 'f0309798-57c1-4eb9-8f43-274d69d9ddef');

-- Masood uncle becomes the first person, keeping his existing link and every shared job.
insert into public.people (name, slug)
  select 'Masood uncle', share_slug from public.settings where id = 1
  on conflict (slug) do nothing;
insert into public.assignments (person, job)
  select p.id, j.id from public.people p cross join public.jobs j
  where p.slug = (select share_slug from public.settings where id = 1) and j.show_shared
  on conflict do nothing;

-- Replace the single-link functions (and the earlier undo draft, if it was run).
drop function if exists public.get_shared_jobs(text);
drop function if exists public.mark_referred(text, uuid);
drop function if exists public.mark_referred(text, uuid, text);
drop function if exists public.undo_referred(text, uuid);
drop function if exists public.shared_action_allowed(uuid);

create function public.get_shared_jobs(slug text)
returns table (person_name text, id uuid, url text, company text, title text, job_id text, location text,
  status text, referred_by text)
language sql stable security definer set search_path = public as $$
  select p.name, j.id, j.url, j.company, j.title, j.job_id, j.location,
    case
      when j.status = 'Interviewing' or j.status = 'Offer' then 'Interviewing'
      when j.status = 'Applied' then 'Applied'
      when a.referred_at is not null then 'Referred'
      else 'New'
    end,
    a.referred_by
  from people p
  join assignments a on a.person = p.id
  join jobs j on j.id = a.job
  where p.slug = get_shared_jobs.slug and p.active
    and j.show_shared and j.status not in ('Closed', 'Rejected')
  order by j.company, j.created_at desc;
$$;

-- Rate limit: 3 changes per job per person every 10 minutes, 20 per hour per person.
create function public.shared_action_allowed(who uuid, job uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from referral_events e where e.person = who and e.at > now() - interval '1 hour') < 20
     and (select count(*) from referral_events e where e.person = who and e.job = shared_action_allowed.job
          and e.at > now() - interval '10 minutes') < 3;
$$;

create function public.mark_referred(slug text, job uuid, by text default 'self')
returns text language plpgsql security definer set search_path = public as $$
declare
  who uuid := (select p.id from people p where p.slug = mark_referred.slug and p.active);
  via text := coalesce(left(nullif(btrim(by), ''), 100), 'a friend');
begin
  if who is null then return 'not_found'; end if;
  if not shared_action_allowed(who, job) then return 'rate_limited'; end if;
  update assignments a set referred_at = now(), referred_by = via
    from jobs j
    where a.person = who and a.job = mark_referred.job and j.id = a.job
      and j.show_shared and j.status not in ('Closed', 'Rejected') and a.referred_at is null;
  if not found then return 'not_found'; end if;
  insert into referral_events (person, job) values (who, mark_referred.job);
  -- The first referral moves an untouched job to Referred in your tracker.
  update jobs set status_before_referral = status, status = 'Referred'
    where id = mark_referred.job and status in ('Not sent', 'Sent to uncle');
  return 'ok';
end $$;

create function public.undo_referred(slug text, job uuid)
returns text language plpgsql security definer set search_path = public as $$
declare who uuid := (select p.id from people p where p.slug = undo_referred.slug and p.active);
begin
  if who is null then return 'not_found'; end if;
  if not shared_action_allowed(who, job) then return 'rate_limited'; end if;
  update assignments set referred_at = null, referred_by = null
    where person = who and assignments.job = undo_referred.job and referred_at is not null;
  if not found then return 'not_found'; end if;
  insert into referral_events (person, job) values (who, undo_referred.job);
  -- If nobody else referred it, put an auto-marked job back how it was.
  update jobs j set status = j.status_before_referral, status_before_referral = null, referred_at = null
    where j.id = undo_referred.job and j.status = 'Referred' and j.status_before_referral is not null
      and not exists (select 1 from assignments a where a.job = j.id and a.referred_at is not null);
  return 'ok';
end $$;

-- Changing a status by hand in admin means undo no longer restores it.
create or replace function public.touch_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'Referred' and new.referred_at is null then new.referred_at := now(); end if;
    if new.status_before_referral is not distinct from old.status_before_referral then
      new.status_before_referral := null;
    end if;
  end if;
  return new;
end $$;

revoke all on function public.get_shared_jobs(text) from public;
revoke all on function public.mark_referred(text, uuid, text) from public;
revoke all on function public.undo_referred(text, uuid) from public;
revoke all on function public.shared_action_allowed(uuid, uuid) from public;
grant execute on function public.get_shared_jobs(text) to anon, authenticated;
grant execute on function public.mark_referred(text, uuid, text) to anon, authenticated;
grant execute on function public.undo_referred(text, uuid) to anon, authenticated;
