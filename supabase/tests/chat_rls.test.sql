-- RLS on chat tables and the Realtime Authorization policies (Feature 5).
-- Everything runs in one transaction that is rolled back, so the test leaves no data behind.
-- Cast: owner A, member B, candidate C (pending request, direct room), stranger D, former member E.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(27);

-- ---------------------------------------------------------------------------------------------
-- Test data (as postgres, which bypasses RLS)
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'rls-a@test.local'),
  ('b0000000-0000-4000-8000-00000000000b', 'rls-b@test.local'),
  ('c0000000-0000-4000-8000-00000000000c', 'rls-c@test.local'),
  ('d0000000-0000-4000-8000-00000000000d', 'rls-d@test.local'),
  ('e0000000-0000-4000-8000-00000000000e', 'rls-e@test.local');
insert into public.profiles (id, display_name)
select id, 'RLS ' || upper(substr(id::text, 1, 1)) from auth.users where email like 'rls-%@test.local';

create temp table ids as
select (select id from public.hackathons where name = 'Maple Hacks') as hackathon,
       'f0000000-0000-4000-8000-0000000000f1'::uuid as team,
       'f0000000-0000-4000-8000-0000000000f2'::uuid as team_room,
       'f0000000-0000-4000-8000-0000000000f3'::uuid as direct_room,
       (select id from public.roles where name = 'Backend') as backend;
grant select on ids to authenticated;

insert into public.attendance (profile_id, hackathon_id)
select p.id, (select hackathon from ids) from public.profiles p where p.display_name like 'RLS %';
insert into public.teams (id, hackathon_id, owner_id, name)
select team, hackathon, 'a0000000-0000-4000-8000-00000000000a', 'RLS team' from ids;
insert into public.team_members (team_id, profile_id, role_id, hackathon_id)
select team, p, backend, hackathon from ids,
  unnest(array['a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b',
               'e0000000-0000-4000-8000-00000000000e']::uuid[]) as p;
insert into public.join_requests (team_id, candidate_id, role_id, direction)
select team, 'c0000000-0000-4000-8000-00000000000c', backend, 'request' from ids;
insert into public.chat_rooms (id, kind, team_id, candidate_id)
select team_room, 'team', team, null::uuid from ids
union all
select direct_room, 'direct', team, 'c0000000-0000-4000-8000-00000000000c' from ids;
insert into public.messages (room_id, sender_id, body)
select team_room, s, 'team message' from ids,
  unnest(array['a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b',
               'e0000000-0000-4000-8000-00000000000e']::uuid[]) as s
union all
select direct_room, 'c0000000-0000-4000-8000-00000000000c', 'direct message' from ids;
-- E leaves the team after posting: a former member.
delete from public.team_members where profile_id = 'e0000000-0000-4000-8000-00000000000e';

-- A broadcast row on the team room's topic, for the realtime.messages SELECT policy.
insert into realtime.messages (topic, extension, payload, event, private)
select 'room:' || team_room, 'broadcast', '{"t":1}'::jsonb, 'typing', true from ids;

-- Run the rest as a signed-in user: role authenticated + the JWT claims auth.uid() reads.
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;

-- ---------------------------------------------------------------------------------------------
-- Member B
-- ---------------------------------------------------------------------------------------------
select pg_temp.act_as('b0000000-0000-4000-8000-00000000000b');
select is((select count(*)::int from public.messages where room_id = (select team_room from ids)), 3,
  'a team member reads every message in the team room (including a former member''s)');
select is((select count(*)::int from public.chat_rooms where id = (select team_room from ids)), 1,
  'a team member sees the team room');
select is((select count(*)::int from public.messages where room_id = (select direct_room from ids)), 0,
  'a team member who is not owner or candidate cannot read the direct room');
select is((select count(*)::int from public.chat_rooms where id = (select direct_room from ids)), 0,
  'a third party cannot see the direct room');
select ok(public.is_room_participant((select team_room from ids)), 'is_room_participant: member → team room');
select ok(not public.is_room_participant((select direct_room from ids)), 'is_room_participant: member ↛ direct room');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Owner A and candidate C
-- ---------------------------------------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a');
select is((select count(*)::int from public.messages where room_id = (select direct_room from ids)), 1,
  'the owner reads the direct room');
select is((select count(*)::int from public.messages where room_id = (select team_room from ids)), 3,
  'the owner reads the team room');
reset role;

select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select is((select count(*)::int from public.messages where room_id = (select direct_room from ids)), 1,
  'the candidate reads their direct room');
select is((select count(*)::int from public.messages where room_id = (select team_room from ids)), 0,
  'the candidate cannot read the team room before joining');
select is((select count(*)::int from public.chat_rooms where id = (select team_room from ids)), 0,
  'the candidate cannot see the team room');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Stranger D and former member E
-- ---------------------------------------------------------------------------------------------
select pg_temp.act_as('d0000000-0000-4000-8000-00000000000d');
select is((select count(*)::int from public.messages where room_id in ((select team_room from ids), (select direct_room from ids))), 0,
  'a non-participant selects 0 messages');
select is((select count(*)::int from public.chat_rooms where team_id = (select team from ids)), 0,
  'a non-participant sees no rooms');
select ok(not public.is_room_participant((select team_room from ids)), 'is_room_participant: stranger ↛ team room');
reset role;

select pg_temp.act_as('e0000000-0000-4000-8000-00000000000e');
select is((select count(*)::int from public.messages where room_id = (select team_room from ids)), 0,
  'a former member selects 0 messages');
select ok(not public.is_room_participant((select team_room from ids)), 'is_room_participant: former member ↛ team room');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Writes from the browser are refused (no INSERT policy on messages)
-- ---------------------------------------------------------------------------------------------
select pg_temp.act_as('b0000000-0000-4000-8000-00000000000b');
select throws_ok(
  $$ insert into public.messages (room_id, sender_id, body)
     select team_room, 'b0000000-0000-4000-8000-00000000000b', 'sneaky' from ids $$,
  '42501', null, 'even a participant cannot insert messages directly');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Realtime topics: can_use_room_topic and the realtime.messages policies
-- ---------------------------------------------------------------------------------------------
select pg_temp.act_as('b0000000-0000-4000-8000-00000000000b');
select ok(public.can_use_room_topic('room:' || (select team_room from ids)), 'topic: member may use room:<team room>');
select ok(not public.can_use_room_topic('room:' || (select direct_room from ids)), 'topic: member may not use room:<direct room>');
select ok(not public.can_use_room_topic('room:not-a-uuid'), 'topic: a malformed topic is refused, not an error');
select ok(not public.can_use_room_topic('lobby'), 'topic: a topic without the room: prefix is refused');
-- Realtime evaluates the policy with realtime.topic set to the channel being joined.
select set_config('realtime.topic', 'room:' || (select team_room from ids), true);
select is((select count(*)::int from realtime.messages where topic = 'room:' || (select team_room from ids)), 1,
  'realtime: a participant receives broadcast on their room topic');
select lives_ok(
  $$ insert into realtime.messages (topic, extension, payload, event, private)
     select 'room:' || team_room, 'presence', '{}'::jsonb, 'presence', true from ids $$,
  'realtime: a participant may send presence on their room topic');
reset role;

select pg_temp.act_as('d0000000-0000-4000-8000-00000000000d');
select set_config('realtime.topic', 'room:' || (select team_room from ids), true);
select is((select count(*)::int from realtime.messages where topic = 'room:' || (select team_room from ids)), 0,
  'realtime: a non-participant receives nothing on the room topic');
select throws_ok(
  $$ insert into realtime.messages (topic, extension, payload, event, private)
     select 'room:' || team_room, 'broadcast', '{}'::jsonb, 'typing', true from ids $$,
  '42501', null, 'realtime: a non-participant may not send on the room topic');
reset role;

select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select ok(public.can_use_room_topic('room:' || (select direct_room from ids)), 'topic: candidate may use room:<direct room>');
select set_config('realtime.topic', 'room:' || (select team_room from ids), true);
select is((select count(*)::int from realtime.messages where topic = 'room:' || (select team_room from ids)), 0,
  'realtime: the candidate receives nothing on the team room topic');
reset role;

select * from finish();
rollback;
