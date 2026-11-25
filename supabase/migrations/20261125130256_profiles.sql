-- Profiles (one per auth user) and the skills each person has.
-- Length limits mirror the zod schema in src/shared/api/profiles.ts; the API enforces them first,
-- these checks are a safety net.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  school text null check (char_length(school) <= 100),
  github_url text null check (char_length(github_url) <= 300 and github_url ~* '^https?://'),
  portfolio_url text null check (char_length(portfolio_url) <= 300 and portfolio_url ~* '^https?://'),
  bio text null check (char_length(bio) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_skills (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  skill_id smallint not null references public.skills (id),
  primary key (profile_id, skill_id)
);

-- Matching looks people up by skill.
create index profile_skills_skill_id_idx on public.profile_skills (skill_id);

-- Server-only tables: RLS on with no policies blocks the public anon key (see the base migration).
alter table public.profiles enable row level security;
alter table public.profile_skills enable row level security;
