-- OTP and app-session tables for phone auth (custom, non-Supabase-Auth).
-- Run this in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.otp_sessions (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_sessions_phone_created
  on public.otp_sessions(phone, created_at desc);

create table if not exists public.app_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  access_token text not null unique,
  refresh_token text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_sessions_user
  on public.app_sessions(user_id, created_at desc);

