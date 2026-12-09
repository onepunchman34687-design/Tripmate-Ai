-- 202612090003_rls_hardening.sql
--
-- Saved itineraries and user edits are stored in public.trips.trip_data (jsonb),
-- which migration 002 already adds. This migration hardens ownership and grants.
--
-- Apply after 202612090001 and 202612090002 in the Supabase SQL editor or with
-- the Supabase CLI. Run it on a development project first.

-- 1. Row-level security must stay on for every table, including owner tables.
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.trips enable row level security;
alter table public.trip_destinations enable row level security;
alter table public.itineraries enable row level security;
alter table public.itinerary_activities enable row level security;
alter table public.budgets enable row level security;
alter table public.expenses enable row level security;
alter table public.saved_destinations enable row level security;
alter table public.travel_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expense_splits enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

-- 2. Owner-only trip policy. USING blocks reads/updates/deletes of other users'
--    rows; WITH CHECK blocks inserts and ownership changes to another user.
drop policy if exists "trip owner access" on public.trips;
create policy "trip owner access" on public.trips
  for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "profile owner access" on public.profiles;
create policy "profile owner access" on public.profiles
  for all
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 3. Keep updated_at accurate so "most recent trip" ordering is reliable.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at
  before update on public.trips
  for each row execute procedure public.set_updated_at();

-- 4. A trip owner must never change, even if a future policy is misconfigured.
create or replace function public.prevent_trip_owner_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'trip owner cannot change';
  end if;
  return new;
end;
$$;

drop trigger if exists trips_prevent_owner_change on public.trips;
create trigger trips_prevent_owner_change
  before update of owner_id on public.trips
  for each row execute procedure public.prevent_trip_owner_change();

-- 5. trip_data must stay a JSON object (it holds the trip and saved itinerary).
alter table public.trips drop constraint if exists trips_trip_data_is_object;
alter table public.trips
  add constraint trips_trip_data_is_object
  check (jsonb_typeof(trip_data) = 'object');

-- 6. Least privilege. The browser only reads and writes trips and profiles.
--    Other tables keep RLS but are not granted to API roles until the app uses them.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update on public.profiles to authenticated;

-- 7. Verify after applying:
--    select tablename, rowsecurity from pg_tables where schemaname = 'public';
--    select policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public';
--    select grantee, table_name, privilege_type from information_schema.role_table_grants
--      where table_schema = 'public' and grantee in ('anon', 'authenticated');
