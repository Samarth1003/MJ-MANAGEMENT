-- MJ Trading Hub — Supabase Cloud Ledger Schema & RLS Policies
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.trading_ledgers (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  site_name text not null default 'MJ Trading Hub',
  site_tagline text not null default 'Classic Papers, Viva Boards & Partner Ledger',
  currency text not null default 'INR',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_trading_ledgers_user_id
  on public.trading_ledgers (user_id);

-- Explicit Data API grants (required when auto-exposure is disabled)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.trading_ledgers to authenticated;

-- Enable Row Level Security
alter table public.trading_ledgers enable row level security;

-- Drop existing policies if re-running script
drop policy if exists "Users can view own trading ledger" on public.trading_ledgers;
drop policy if exists "Users can insert own trading ledger" on public.trading_ledgers;
drop policy if exists "Users can update own trading ledger" on public.trading_ledgers;
drop policy if exists "Users can delete own trading ledger" on public.trading_ledgers;

create policy "Users can view own trading ledger"
  on public.trading_ledgers
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own trading ledger"
  on public.trading_ledgers
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own trading ledger"
  on public.trading_ledgers
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own trading ledger"
  on public.trading_ledgers
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
