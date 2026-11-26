-- Feature 5: chat rooms, messages, read markers, RLS and Realtime Authorization.
-- Writes go through the server connection (which bypasses RLS). The policies below guard the one path where the
-- browser reads straight from Supabase: Realtime (postgres_changes on messages, broadcast/presence on room:<id>).

create table public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('team', 'direct')),
  team_id uuid not null references public.teams (id) on delete cascade,
  -- Direct rooms belong to the pair (team, candidate); team rooms have no candidate.
  candidate_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((kind = 'team') = (candidate_id is null))
);
create unique index chat_rooms_one_team_room_idx on public.chat_rooms (team_id) where kind = 'team';
create unique index chat_rooms_one_direct_room_idx on public.chat_rooms (team_id, candidate_id) where kind = 'direct';
create index chat_rooms_candidate_id_idx on public.chat_rooms (candidate_id) where candidate_id is not null;

create table public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
-- Pages are "messages in room X before/after id Y", so (room_id, id) serves every read.
create index messages_room_id_id_idx on public.messages (room_id, id);

create table public.room_reads (
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (room_id, profile_id)
);

-- Backfill: every existing team gets its team room (new teams get one from createTeam).
insert into public.chat_rooms (kind, team_id)
select 'team', t.id from public.teams t
where not exists (select 1 from public.chat_rooms r where r.team_id = t.id and r.kind = 'team');

-- The one definition of "who is in a room", used by the RLS policies (via is_room_participant) and by
-- src/server/chat.ts (which passes the viewer id explicitly).
--   team room: current team members.
--   direct room: the team owner or the candidate, while any join request/invite exists between them.
create function public.room_participant(room uuid, profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_rooms r
    where r.id = room
      and (
        (r.kind = 'team' and exists (
          select 1 from public.team_members m where m.team_id = r.team_id and m.profile_id = profile))
        or (r.kind = 'direct'
          and (profile = r.candidate_id
            or profile = (select t.owner_id from public.teams t where t.id = r.team_id))
          and exists (
            select 1 from public.join_requests jr where jr.team_id = r.team_id and jr.candidate_id = r.candidate_id))
      )
  )
$$;

-- security definer: the policy runs as the signed-in user, who can't read team_members etc. under RLS.
create function public.is_room_participant(room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.room_participant(room, auth.uid()) $$;

-- Realtime topics look like 'room:<uuid>'. CASE makes sure a malformed topic is never cast to uuid.
create function public.can_use_room_topic(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when topic ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_room_participant(substr(topic, 6)::uuid)
    else false
  end
$$;

-- Nobody but the server may ask about other people; signed-in users may ask about themselves.
revoke execute on function public.room_participant(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_room_participant(uuid) from public, anon;
revoke execute on function public.can_use_room_topic(text) from public, anon;
grant execute on function public.is_room_participant(uuid) to authenticated;
grant execute on function public.can_use_room_topic(text) to authenticated;

alter table public.chat_rooms enable row level security;
alter table public.messages enable row level security;
alter table public.room_reads enable row level security;

-- SELECT only; there are no INSERT/UPDATE/DELETE policies, so the browser can't write.
create policy "participants read their rooms" on public.chat_rooms
  for select to authenticated using (public.is_room_participant(id));
create policy "participants read room messages" on public.messages
  for select to authenticated using (public.is_room_participant(room_id));

-- postgres_changes: Realtime streams new messages rows, filtered by the policy above per subscriber.
alter publication supabase_realtime add table public.messages;

-- Realtime Authorization for private channels: receive (SELECT) and send (INSERT) broadcast/presence on
-- 'room:<id>' only as a participant.
create policy "room participants receive broadcast and presence" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension in ('broadcast', 'presence') and public.can_use_room_topic(realtime.topic()));
create policy "room participants send broadcast and presence" on realtime.messages
  for insert to authenticated
  with check (realtime.messages.extension in ('broadcast', 'presence') and public.can_use_room_topic(realtime.topic()));
