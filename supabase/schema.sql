-- Referral Tracker schema. Run once in the Supabase SQL editor.
-- Before running, replace YOUR_AUTH_USER_ID (3 places) with your user id from
-- Authentication > Users, and YOUR_SHARE_SLUG with the same 16-char slug you set in GitHub.

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  url text not null check (url ~* '^https?://[^\s]+$' and length(url) <= 2000),
  company text not null check (length(btrim(company)) between 1 and 100),
  title text not null check (length(btrim(title)) between 1 and 200),
  job_id text check (length(job_id) <= 100),
  location text check (length(location) <= 150),
  contact text check (length(contact) <= 300),
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  notes text check (length(notes) <= 5000),
  show_shared boolean not null default true,
  status text not null default 'Not sent' check (status in
    ('Not sent', 'Sent to uncle', 'Referred', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Closed')),
  created_at timestamptz not null default now(),
  status_changed_at timestamptz not null default now(),
  referred_at timestamptz
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  share_slug text not null check (share_slug ~ '^[A-Za-z0-9]{16,64}$')
);

create table if not exists public.referral_events (
  id bigint generated always as identity primary key,
  job uuid not null references public.jobs (id) on delete cascade,
  at timestamptz not null default now()
);

-- Keep status_changed_at honest no matter who changes the status.
create or replace function public.touch_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'Referred' and new.referred_at is null then new.referred_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists jobs_touch_status on public.jobs;
create trigger jobs_touch_status before update on public.jobs
  for each row execute function public.touch_status();

-- Only the owner reads or writes tables directly. Anonymous visitors get nothing.
alter table public.jobs enable row level security;
alter table public.settings enable row level security;
alter table public.referral_events enable row level security;

drop policy if exists owner_jobs on public.jobs;
create policy owner_jobs on public.jobs for all to authenticated
  using (auth.uid() = 'YOUR_AUTH_USER_ID') with check (auth.uid() = 'YOUR_AUTH_USER_ID');

-- Admin reads the slug for its "Copy share link" button, so it never ships in a bundle.
drop policy if exists owner_settings on public.settings;
create policy owner_settings on public.settings for select to authenticated
  using (auth.uid() = 'YOUR_AUTH_USER_ID');

-- Shared page: only safe columns, only visible open jobs, only with the right slug.
create or replace function public.get_shared_jobs(slug text)
returns table (id uuid, url text, company text, title text, job_id text, location text, status text)
language sql stable security definer set search_path = public as $$
  select j.id, j.url, j.company, j.title, j.job_id, j.location,
    case j.status
      when 'Referred' then 'Referred'
      when 'Applied' then 'Applied'
      when 'Interviewing' then 'Interviewing'
      when 'Offer' then 'Interviewing'
      else 'New'
    end
  from jobs j
  where exists (select 1 from settings s where s.share_slug = slug)
    and j.show_shared
    and j.status not in ('Closed', 'Rejected')
  order by j.company, j.created_at desc;
$$;

-- Uncle's "I referred this" button. Rate limited: one tap per job per 10 minutes,
-- 20 taps per hour across the whole page.
create or replace function public.mark_referred(slug text, job uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from settings s where s.share_slug = slug) then
    return 'not_found';
  end if;
  if (select count(*) from referral_events where at > now() - interval '1 hour') >= 20
     or exists (select 1 from referral_events e where e.job = mark_referred.job and e.at > now() - interval '10 minutes') then
    return 'rate_limited';
  end if;
  insert into referral_events (job) select j.id from jobs j
    where j.id = mark_referred.job and j.show_shared and j.status not in ('Closed', 'Rejected');
  if not found then return 'not_found'; end if;
  update jobs set status = 'Referred', referred_at = now()
    where id = mark_referred.job and status in ('Not sent', 'Sent to uncle');
  return 'ok';
end $$;

revoke all on function public.get_shared_jobs(text) from public;
revoke all on function public.mark_referred(text, uuid) from public;
grant execute on function public.get_shared_jobs(text) to anon, authenticated;
grant execute on function public.mark_referred(text, uuid) to anon, authenticated;

insert into public.settings (id, share_slug) values (1, 'YOUR_SHARE_SLUG')
  on conflict (id) do update set share_slug = excluded.share_slug;
