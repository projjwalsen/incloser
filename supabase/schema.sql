-- InCloser initial Supabase schema
-- Run in Supabase SQL Editor (or migration pipeline).

create extension if not exists pgcrypto;

do $$
begin
  create type public.user_role as enum ('user', 'host', 'admin');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.verification_status as enum ('pending', 'approved', 'rejected');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.call_type as enum ('voice', 'video');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.call_status as enum ('completed', 'missed', 'failed', 'cancelled');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.transaction_type as enum ('credit', 'debit');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.transaction_source as enum ('token_purchase', 'call_charge', 'host_payout', 'adjustment');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  country_code text not null default '+91',
  role public.user_role not null default 'user',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  nickname text,
  gender text check (gender in ('male', 'female')),
  dob date,
  city text,
  state text,
  bio text,
  avatar_url text,
  primary_language text,
  secondary_languages text[] not null default '{}',
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.host_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  voice_sample_url text,
  document_url text,
  status public.verification_status not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  token_balance bigint not null default 0 check (token_balance >= 0),
  rupee_balance numeric(12,2) not null default 0 check (rupee_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  transaction_type public.transaction_type not null,
  source public.transaction_source not null,
  amount_tokens bigint not null default 0,
  amount_rupees numeric(12,2) not null default 0,
  reference_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  caller_user_id uuid not null references public.users(id) on delete restrict,
  receiver_user_id uuid not null references public.users(id) on delete restrict,
  call_type public.call_type not null,
  status public.call_status not null default 'completed',
  duration_seconds integer not null default 0,
  rate_per_minute numeric(8,2) not null default 0,
  total_charge_rupees numeric(12,2) not null default 0,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.users(id) on delete cascade,
  user_b_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_a_id, user_b_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_user_id uuid not null references public.users(id) on delete restrict,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_users_phone on public.users(phone);
create index if not exists idx_profiles_user_id on public.profiles(user_id);
create index if not exists idx_wallet_transactions_wallet_id on public.wallet_transactions(wallet_id);
create index if not exists idx_calls_caller on public.calls(caller_user_id);
create index if not exists idx_calls_receiver on public.calls(receiver_user_id);
create index if not exists idx_messages_chat on public.messages(chat_id);

-- Keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
before update on public.users
for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_host_verifications_updated_at on public.host_verifications;
create trigger trg_host_verifications_updated_at
before update on public.host_verifications
for each row execute function public.set_updated_at();

drop trigger if exists trg_wallets_updated_at on public.wallets;
create trigger trg_wallets_updated_at
before update on public.wallets
for each row execute function public.set_updated_at();

-- RLS baseline (tight by default)
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.host_verifications enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.calls enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

-- These policies assume your backend will set auth.uid() == users.id via Supabase Auth JWT.
-- If you use custom JWT, align claims before enabling production traffic.
drop policy if exists users_select_own on public.users;
create policy users_select_own on public.users
for select using (id = auth.uid());

drop policy if exists users_update_own on public.users;
create policy users_update_own on public.users
for update using (id = auth.uid());

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select using (user_id = auth.uid());

drop policy if exists profiles_upsert_own on public.profiles;
create policy profiles_upsert_own on public.profiles
for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists wallets_select_own on public.wallets;
create policy wallets_select_own on public.wallets
for select using (user_id = auth.uid());

drop policy if exists wallet_txn_select_own on public.wallet_transactions;
create policy wallet_txn_select_own on public.wallet_transactions
for select using (
  wallet_id in (select id from public.wallets where user_id = auth.uid())
);

