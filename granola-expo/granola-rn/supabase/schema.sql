-- Run once in the Supabase SQL editor (Dashboard → SQL Editor).
-- One backup row per signed-in user; Row Level Security keeps each user's data private.
create table if not exists public.granola_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.granola_backups enable row level security;

create policy "own backup: select" on public.granola_backups
  for select using (auth.uid() = user_id);
create policy "own backup: insert" on public.granola_backups
  for insert with check (auth.uid() = user_id);
create policy "own backup: update" on public.granola_backups
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own backup: delete" on public.granola_backups
  for delete using (auth.uid() = user_id);
