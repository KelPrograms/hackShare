-- Base reference data: roles, skills (each skill belongs to one role), hackathons.
-- The app reads and writes through its own server connection (as `postgres`, which bypasses RLS).
-- RLS is enabled with no policies so the public anon key can't read or change these tables
-- through Supabase's REST API; only the server code can.

create table public.roles (
  id smallint generated always as identity primary key,
  name text not null unique
);

create table public.skills (
  id smallint generated always as identity primary key,
  name text not null unique,
  role_id smallint not null references public.roles (id)
);

create index skills_role_id_idx on public.skills (role_id);

create table public.hackathons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_on date not null,
  ends_on date not null,
  location text not null,
  url text null,
  max_team_size smallint not null default 4 check (max_team_size between 2 and 8),
  check (ends_on >= starts_on)
);

create index hackathons_starts_on_idx on public.hackathons (starts_on);

alter table public.roles enable row level security;
alter table public.skills enable row level security;
alter table public.hackathons enable row level security;
