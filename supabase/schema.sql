-- MJ Trading Hub — Shared Cloud Ledger, User Rights & OTP Auth Schema
-- Run this in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Authorized Users & Role Permissions (managed by Admin)
create table if not exists public.app_users (
  id bigint generated always as identity primary key,
  email text not null unique,
  name text not null default '',
  role text not null default 'viewer' check (role in ('admin', 'editor', 'viewer')),
  is_active boolean not null default true,
  added_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_app_users_email on public.app_users (email);

-- 2. Server-only OTP verification store (hashed codes, short expiry)
create table if not exists public.otp_codes (
  email text primary key,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  last_sent_at timestamptz not null default now()
);

-- 3. Shared Trading Ledger (Classic Papers, Viva Boards, Invoices, Selling To)
create table if not exists public.trading_ledgers (
  id bigint generated always as identity primary key,
  workspace_key text not null unique default 'main',
  site_name text not null default 'MJ Trading Hub',
  site_tagline text not null default 'Classic Papers, Viva Boards & Partner Ledger',
  currency text not null default 'INR',
  data jsonb not null,
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on all exposed tables
alter table public.app_users enable row level security;
alter table public.otp_codes enable row level security;
alter table public.trading_ledgers enable row level security;

-- Lock down direct anon/authenticated browser access (Backend API enforces OTP & Role RBAC via service_role)
revoke all on table public.app_users from anon, authenticated;
revoke all on table public.otp_codes from anon, authenticated;
revoke all on table public.trading_ledgers from anon, authenticated;

-- Grant backend service_role full access to tables & identity sequences
grant usage on schema public to service_role;
grant all on table public.app_users to service_role;
grant all on table public.otp_codes to service_role;
grant all on table public.trading_ledgers to service_role;
grant usage, select on all sequences in schema public to service_role;
