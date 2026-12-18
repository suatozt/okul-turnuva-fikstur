-- Supabase SQL Schema for Okul İçi Satranç Turnuvası
-- Run this script in your Supabase Project -> SQL Editor

create table if not exists public.tournaments (
  id text primary key default 'default',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.tournaments enable row level security;

-- Grant table privileges to anon and authenticated roles
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.tournaments to anon, authenticated;

-- Allow public read/write access for the tournament app
-- (If you later add authentication, restrict these policies to authenticated users.)
drop policy if exists "Allow public read on tournaments" on public.tournaments;
create policy "Allow public read on tournaments"
  on public.tournaments
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert on tournaments" on public.tournaments;
create policy "Allow public insert on tournaments"
  on public.tournaments
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow public update on tournaments" on public.tournaments;
create policy "Allow public update on tournaments"
  on public.tournaments
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Enable Realtime so changes sync live across all open browsers/devices
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tournaments'
  ) then
    alter publication supabase_realtime add table public.tournaments;
  end if;
end $$;
