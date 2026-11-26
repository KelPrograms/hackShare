-- Feature 3: teams, open roles, members, join requests/invites.
-- The rules live in src/server; these constraints are the safety net underneath them.

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  -- Soft delete: a deleted team keeps its row so cancelled requests/invites can still show its name.
  deleted_at timestamptz,
  -- Lets team_members reference (team, hackathon) so a member's copied hackathon_id can't drift.
  unique (id, hackathon_id)
);
create index teams_hackathon_id_idx on public.teams (hackathon_id) where deleted_at is null;
create index teams_owner_id_idx on public.teams (owner_id);

-- One row per open slot: a team needing two Backend people has two Backend rows.
create table public.team_open_roles (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  role_id smallint not null references public.roles (id)
);
create index team_open_roles_team_id_idx on public.team_open_roles (team_id);

create table public.team_members (
  team_id uuid not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role_id smallint not null references public.roles (id),
  -- Copied from the team so the unique index below can enforce one team per person per hackathon.
  hackathon_id uuid not null,
  joined_at timestamptz not null default now(),
  primary key (team_id, profile_id),
  unique (profile_id, hackathon_id),
  foreign key (team_id, hackathon_id) references public.teams (id, hackathon_id) on delete cascade,
  -- Members must attend the hackathon; leaving it while on a team is refused here too.
  foreign key (profile_id, hackathon_id) references public.attendance (profile_id, hackathon_id)
);

create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  role_id smallint not null references public.roles (id),
  direction text not null check (direction in ('request', 'invite')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check ((status = 'pending') = (decided_at is null))
);
-- At most one pending item (request or invite) between a team and a candidate.
create unique index join_requests_one_pending_idx on public.join_requests (team_id, candidate_id)
  where status = 'pending';
create index join_requests_candidate_id_idx on public.join_requests (candidate_id);

-- Server-only tables: RLS on with no policies, so the anon/authenticated REST API sees nothing.
alter table public.teams enable row level security;
alter table public.team_open_roles enable row level security;
alter table public.team_members enable row level security;
alter table public.join_requests enable row level security;
