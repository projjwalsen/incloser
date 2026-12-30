-- Model online time tracking (interval log) + admin analytics foundation.
-- Safe to run: creates table/columns/trigger only (no drops).
-- Run after female_presence.sql and female_online_status migrations.

create table if not exists public.model_online_intervals (
  id uuid primary key default gen_random_uuid(),
  model_user_id uuid not null references public.users (id) on delete cascade,
  status text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists idx_model_online_intervals_model_started
  on public.model_online_intervals (model_user_id, started_at desc);

create index if not exists idx_model_online_intervals_open
  on public.model_online_intervals (model_user_id)
  where ended_at is null;

alter table public.female_profiles
  add column if not exists online_status_since timestamptz;

comment on table public.model_online_intervals is
  'Append-only log of model online_status segments for admin online-time reports.';

comment on column public.female_profiles.online_status_since is
  'Last online_status change; live admin "online for" duration.';

create or replace function public.female_profiles_track_online_intervals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and (old.online_status is distinct from new.online_status) then
    new.online_status_since := now();

    update public.model_online_intervals
    set ended_at = now()
    where model_user_id = new.user_id
      and ended_at is null;

    insert into public.model_online_intervals (model_user_id, status, started_at)
    values (new.user_id, coalesce(new.online_status::text, 'offline'), now());
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_female_profiles_online_intervals'
  ) then
    create trigger trg_female_profiles_online_intervals
      before update of online_status on public.female_profiles
      for each row
      execute function public.female_profiles_track_online_intervals();
  end if;
end
$$;

update public.female_profiles
set online_status_since = coalesce(online_status_since, online_heartbeat_at, now())
where online_status_since is null;

alter table public.model_online_intervals enable row level security;