-- Who is attending which hackathon. The primary key makes attending twice impossible at the database level.
-- profile_id references profiles, so only people with a saved profile can attend (the API returns
-- 409 profile_required before this constraint is ever hit).

create table public.attendance (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  hackathon_id uuid not null references public.hackathons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, hackathon_id)
);

-- Listing a hackathon's attendees (the primary key already covers lookups by profile).
create index attendance_hackathon_id_idx on public.attendance (hackathon_id);

-- Server-only table: RLS on with no policies blocks the public anon key.
alter table public.attendance enable row level security;
