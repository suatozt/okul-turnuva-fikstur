-- Supabase SQL Schema for Okul İçi Turnuva Sistemi
-- Supports:
-- 1. Read-only public viewer access (anon = SELECT only)
-- 2. Authenticated admin write access (authenticated = SELECT, INSERT, UPDATE, DELETE)
-- 3. Multi-tournament storage & 1-step online undo (previous_data)
-- 4. Realtime live sync

create table if not exists public.tournaments (
  id text primary key,
  data jsonb not null,
  previous_data jsonb,
  updated_at timestamptz not null default now()
);

alter table public.tournaments
  add column if not exists previous_data jsonb;

-- Enable Row Level Security
alter table public.tournaments enable row level security;

-- Revoke write privileges from anon so viewers cannot modify data
revoke insert, update, delete on table public.tournaments from anon;
grant usage on schema public to anon, authenticated;
grant select on table public.tournaments to anon;
grant select, insert, update, delete on table public.tournaments to authenticated;

-- Public read access for viewers (students/teachers without login)
drop policy if exists "Allow public read on tournaments" on public.tournaments;
create policy "Allow public read on tournaments"
  on public.tournaments
  for select
  to anon, authenticated
  using (true);

-- Only authenticated admins can insert/update/delete
drop policy if exists "Allow public insert on tournaments" on public.tournaments;
drop policy if exists "Allow authenticated insert on tournaments" on public.tournaments;
create policy "Allow authenticated insert on tournaments"
  on public.tournaments
  for insert
  to authenticated
  with check (true);

drop policy if exists "Allow public update on tournaments" on public.tournaments;
drop policy if exists "Allow authenticated update on tournaments" on public.tournaments;
create policy "Allow authenticated update on tournaments"
  on public.tournaments
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Allow authenticated delete on tournaments" on public.tournaments;
create policy "Allow authenticated delete on tournaments"
  on public.tournaments
  for delete
  to authenticated
  using (true);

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
