-- Run after 002_people.sql. Safe to run more than once.
-- Renames the "Sent to uncle" status to "Sent"; admin shows who it was sent to from the job's contact.

alter table public.jobs drop constraint if exists jobs_status_check;
update public.jobs set status = 'Sent' where status = 'Sent to uncle';
update public.jobs set status_before_referral = 'Sent' where status_before_referral = 'Sent to uncle';
alter table public.jobs add constraint jobs_status_check check (status in
  ('Not sent', 'Sent', 'Referred', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Closed'));

create or replace function public.mark_referred(slug text, job uuid, by text default 'self')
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
    where id = mark_referred.job and status in ('Not sent', 'Sent');
  return 'ok';
end $$;
