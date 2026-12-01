-- Run after schema.sql. Records who made each referral and lets the shared page undo one.

alter table public.jobs
  add column if not exists referred_by text check (length(referred_by) <= 100),
  -- Set when the shared page marks a job Referred, so an undo can put the old status back.
  add column if not exists status_before_referral text;

drop function if exists public.get_shared_jobs(text);
create function public.get_shared_jobs(slug text)
returns table (id uuid, url text, company text, title text, job_id text, location text, status text,
  referred_by text, can_undo boolean)
language sql stable security definer set search_path = public as $$
  select j.id, j.url, j.company, j.title, j.job_id, j.location,
    case j.status
      when 'Referred' then 'Referred'
      when 'Applied' then 'Applied'
      when 'Interviewing' then 'Interviewing'
      when 'Offer' then 'Interviewing'
      else 'New'
    end,
    j.referred_by,
    j.status = 'Referred' and j.status_before_referral is not null
  from jobs j
  where exists (select 1 from settings s where s.share_slug = slug)
    and j.show_shared
    and j.status not in ('Closed', 'Rejected')
  order by j.company, j.created_at desc;
$$;

-- Shared actions are rate limited: 3 per job per 10 minutes (so a quick undo still works),
-- 20 per hour across the whole page.
create or replace function public.shared_action_allowed(job uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from referral_events where at > now() - interval '1 hour') < 20
     and (select count(*) from referral_events e where e.job = shared_action_allowed.job
          and e.at > now() - interval '10 minutes') < 3;
$$;

-- by: 'self' when the person with the link referred Keenan, otherwise the name of whoever did.
drop function if exists public.mark_referred(text, uuid);
create function public.mark_referred(slug text, job uuid, by text default 'self')
returns text language plpgsql security definer set search_path = public as $$
declare who text := left(nullif(btrim(by), ''), 100);
begin
  if not exists (select 1 from settings s where s.share_slug = slug) then return 'not_found'; end if;
  if not shared_action_allowed(job) then return 'rate_limited'; end if;
  insert into referral_events (job) select j.id from jobs j
    where j.id = mark_referred.job and j.show_shared and j.status not in ('Closed', 'Rejected');
  if not found then return 'not_found'; end if;
  update jobs set status_before_referral = status, status = 'Referred', referred_at = now(),
      referred_by = coalesce(who, 'a friend')
    where id = mark_referred.job and status in ('Not sent', 'Sent to uncle');
  return 'ok';
end $$;

create or replace function public.undo_referred(slug text, job uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from settings s where s.share_slug = slug) then return 'not_found'; end if;
  if not shared_action_allowed(job) then return 'rate_limited'; end if;
  update jobs set status = status_before_referral, status_before_referral = null,
      referred_at = null, referred_by = null
    where id = undo_referred.job and show_shared and status = 'Referred' and status_before_referral is not null;
  if not found then return 'not_found'; end if;
  insert into referral_events (job) values (undo_referred.job);
  return 'ok';
end $$;

-- Changing the status by hand in admin means the shared page can no longer undo it.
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
revoke all on function public.shared_action_allowed(uuid) from public;
grant execute on function public.get_shared_jobs(text) to anon, authenticated;
grant execute on function public.mark_referred(text, uuid, text) to anon, authenticated;
grant execute on function public.undo_referred(text, uuid) to anon, authenticated;
