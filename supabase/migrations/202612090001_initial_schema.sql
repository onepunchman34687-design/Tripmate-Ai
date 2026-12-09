create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  currency text not null default 'INR',
  travel_style text,
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  origin text not null,
  destination text not null,
  start_date date,
  end_date date,
  travellers integer not null default 1 check (travellers between 1 and 30),
  budget numeric(12,2) check (budget > 0),
  currency text not null default 'INR',
  travel_style text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date > start_date)
);
create index trips_owner_updated_idx on public.trips(owner_id, updated_at desc);
create table public.trip_destinations (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null, latitude double precision, longitude double precision, source text,
  created_at timestamptz not null default now(), check ((latitude is null and longitude is null) or (latitude between -90 and 90 and longitude between -180 and 180))
);
create table public.itineraries (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips(id) on delete cascade,
  day_number integer not null check(day_number > 0), title text, notes text, created_at timestamptz not null default now(), unique(trip_id, day_number)
);
create table public.itinerary_activities (
  id uuid primary key default gen_random_uuid(), itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  title text not null, description text, start_time time, duration_minutes integer check(duration_minutes > 0), cost numeric(12,2) check(cost >= 0), provenance text not null default 'ai_generated' check(provenance in ('estimated','ai_generated','verified')),
  created_at timestamptz not null default now()
);
create table public.budgets (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips(id) on delete cascade,
  category text not null, amount numeric(12,2) not null check(amount >= 0), currency text not null default 'INR', provenance text not null check(provenance in ('estimated','ai_generated','verified')), source text, as_of timestamptz not null default now(), created_at timestamptz not null default now()
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips(id) on delete cascade,
  paid_by uuid not null references public.profiles(id), description text not null, amount numeric(12,2) not null check(amount > 0), currency text not null default 'INR', category text, spent_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table public.saved_destinations (
  user_id uuid not null references public.profiles(id) on delete cascade, destination_key text not null, name text not null, source text, created_at timestamptz not null default now(), primary key(user_id, destination_key)
);
create table public.travel_groups (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null unique references public.trips(id) on delete cascade, created_by uuid not null references public.profiles(id), invite_code_hash text unique, created_at timestamptz not null default now()
);
create table public.group_members (
  group_id uuid not null references public.travel_groups(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, role text not null default 'member' check(role in ('owner','member')), joined_at timestamptz not null default now(), primary key(group_id,user_id)
);
create table public.expense_splits (
  expense_id uuid not null references public.expenses(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, amount numeric(12,2) not null check(amount >= 0), settled_at timestamptz, primary key(expense_id,user_id)
);
create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now()
);
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.chat_sessions(id) on delete cascade, role text not null check(role in ('user','assistant','system')), content text not null, proposed_changes jsonb, created_at timestamptz not null default now()
);

-- Private trip data is visible only to the trip owner. Group access is added after explicit membership checks in the API.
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

create policy "profile owner access" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "preferences owner access" on public.user_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "trip owner access" on public.trips for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "saved destination owner access" on public.saved_destinations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "trip destination owner access" on public.trip_destinations for all using (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid()));
create policy "itinerary owner access" on public.itineraries for all using (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid()));
create policy "activity owner access" on public.itinerary_activities for all using (exists(select 1 from public.itineraries i join public.trips t on t.id=i.trip_id where i.id=itinerary_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.itineraries i join public.trips t on t.id=i.trip_id where i.id=itinerary_id and t.owner_id=auth.uid()));
create policy "budget owner access" on public.budgets for all using (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid()));
create policy "expense owner access" on public.expenses for all using (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid()));
create policy "group owner access" on public.travel_groups for all using (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid())) with check (exists(select 1 from public.trips t where t.id=trip_id and t.owner_id=auth.uid()));
create policy "member self read" on public.group_members for select using (user_id=auth.uid());
create policy "split self read" on public.expense_splits for select using (user_id=auth.uid());
create policy "chat session owner access" on public.chat_sessions for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "chat message owner access" on public.chat_messages for all using (exists(select 1 from public.chat_sessions s where s.id=session_id and s.user_id=auth.uid())) with check (exists(select 1 from public.chat_sessions s where s.id=session_id and s.user_id=auth.uid()));
