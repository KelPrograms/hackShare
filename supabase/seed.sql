-- Seed data loaded by `npm run db:reset` after the migrations run.
-- Owned by the backend worker; filled in feature by feature (see the plan).

-- ---------------------------------------------------------------------------
-- F0: roles, skills, hackathons
-- ---------------------------------------------------------------------------

insert into public.roles (name) values
  ('Frontend'), ('Backend'), ('Mobile'), ('Design'), ('Data/ML'), ('DevOps');

-- Skill names are unique across all roles, so a skill name identifies its role.
insert into public.skills (name, role_id)
select s.name, r.id
from (values
  ('React', 'Frontend'), ('TypeScript', 'Frontend'), ('CSS', 'Frontend'), ('Vue', 'Frontend'),
  ('Next.js', 'Frontend'), ('Svelte', 'Frontend'), ('Tailwind CSS', 'Frontend'),
  ('Node', 'Backend'), ('Python', 'Backend'), ('Postgres', 'Backend'), ('Go', 'Backend'),
  ('Java', 'Backend'), ('Rust', 'Backend'), ('GraphQL', 'Backend'),
  ('Swift', 'Mobile'), ('Kotlin', 'Mobile'), ('React Native', 'Mobile'), ('Flutter', 'Mobile'),
  ('iOS', 'Mobile'), ('Android', 'Mobile'),
  ('Figma', 'Design'), ('UX Research', 'Design'), ('UI Design', 'Design'), ('Prototyping', 'Design'),
  ('Illustration', 'Design'), ('Accessibility', 'Design'),
  ('PyTorch', 'Data/ML'), ('TensorFlow', 'Data/ML'), ('Pandas', 'Data/ML'), ('SQL Analytics', 'Data/ML'),
  ('Computer Vision', 'Data/ML'), ('NLP', 'Data/ML'),
  ('Docker', 'DevOps'), ('Kubernetes', 'DevOps'), ('AWS', 'DevOps'), ('CI/CD', 'DevOps'),
  ('Terraform', 'DevOps'), ('Linux', 'DevOps')
) as s(name, role_name)
join public.roles r on r.name = s.role_name;

-- Dates are relative to the day of the reset so the demo always shows upcoming events.
insert into public.hackathons (name, starts_on, ends_on, location, url, max_team_size) values
  ('Hack Western',           current_date + 14,  current_date + 16,  'London, ON',    'https://hackwestern.com', 4),
  ('Maple Hacks',            current_date + 28,  current_date + 29,  'Toronto, ON',   null,                      4),
  ('Pacific Code Jam',       current_date + 45,  current_date + 47,  'Vancouver, BC', null,                      4),
  ('Prairie Build Weekend',  current_date + 60,  current_date + 61,  'Calgary, AB',   null,                      4),
  ('HackMontréal',           current_date + 75,  current_date + 77,  'Montréal, QC',  null,                      4),
  ('Atlantic Hack Sprint',   current_date + 90,  current_date + 92,  'Halifax, NS',   null,                      5);

-- ---------------------------------------------------------------------------
-- F1: demo users and profiles
-- ---------------------------------------------------------------------------
-- 19 people: the demo account plus 18 students. Every password is `demo-password`.
-- Ids are fixed (...0000 = demo, ...0001 = Amira, ...) so later seed sections can refer to people by id.

create temp table seed_people (
  id uuid primary key,
  email text not null,
  display_name text not null,
  school text,
  github_url text,
  bio text,
  skills text[] not null
);

insert into seed_people (id, email, display_name, school, github_url, bio, skills) values
  ('00000000-0000-4000-8000-000000000000', 'demo@teamfinder.dev', 'Alex Rivera', 'Western University',
   'https://github.com/alex-rivera-demo', 'Full-stack student who loves shipping a demo by Sunday morning.',
   array['React', 'TypeScript', 'Next.js', 'Node']),
  ('00000000-0000-4000-8000-000000000001', 'amira@demo.teamfinder.dev', 'Amira Khalil', 'University of Waterloo',
   'https://github.com/amira-khalil-demo', 'Backend person. APIs, databases, and keeping the deploy green.',
   array['Node', 'Postgres', 'Docker']),
  ('00000000-0000-4000-8000-000000000002', 'ben@demo.teamfinder.dev', 'Ben Okafor', 'Western University',
   null, 'First hackathon! Learning Python and happy to help wherever.',
   array['Python', 'Pandas']),
  ('00000000-0000-4000-8000-000000000003', 'chloe@demo.teamfinder.dev', 'Chloé Tremblay', 'McGill University',
   'https://github.com/chloe-tremblay-demo', 'Frontend dev with a designer''s eye.',
   array['React', 'TypeScript', 'CSS', 'Figma']),
  ('00000000-0000-4000-8000-000000000004', 'daniel@demo.teamfinder.dev', 'Daniel Park', 'University of Toronto',
   'https://github.com/daniel-park-demo', 'Go and cloud infrastructure.',
   array['Go', 'Kubernetes', 'AWS', 'Docker']),
  ('00000000-0000-4000-8000-000000000005', 'emma@demo.teamfinder.dev', 'Emma Wilson', 'OCAD University',
   null, 'Product designer. I run quick user interviews and turn them into prototypes.',
   array['Figma', 'UX Research', 'Prototyping']),
  ('00000000-0000-4000-8000-000000000006', 'farhan@demo.teamfinder.dev', 'Farhan Ahmed', 'University of Waterloo',
   'https://github.com/farhan-ahmed-demo', 'ML student, mostly NLP.',
   array['Python', 'PyTorch', 'Pandas', 'NLP']),
  ('00000000-0000-4000-8000-000000000007', 'grace@demo.teamfinder.dev', 'Grace Liu', 'University of British Columbia',
   'https://github.com/grace-liu-demo', 'iOS developer who also sketches the UI.',
   array['Swift', 'iOS', 'Figma']),
  ('00000000-0000-4000-8000-000000000008', 'hugo@demo.teamfinder.dev', 'Hugo Martin', 'Université de Montréal',
   null, 'Android and Java backend.',
   array['Java', 'Kotlin', 'Android']),
  ('00000000-0000-4000-8000-000000000009', 'isla@demo.teamfinder.dev', 'Isla MacDonald', 'Dalhousie University',
   null, 'Accessible, good-looking interfaces.',
   array['Vue', 'CSS', 'Accessibility', 'UI Design']),
  ('00000000-0000-4000-8000-000000000010', 'jamal@demo.teamfinder.dev', 'Jamal Wright', 'Western University',
   'https://github.com/jamal-wright-demo', 'GraphQL fan. Happy on either side of the API.',
   array['Node', 'GraphQL', 'Postgres', 'React', 'TypeScript']),
  ('00000000-0000-4000-8000-000000000011', 'kenji@demo.teamfinder.dev', 'Kenji Sato', 'University of Toronto',
   'https://github.com/kenji-sato-demo', 'Systems programming in Rust and Go.',
   array['Rust', 'Go', 'Linux']),
  ('00000000-0000-4000-8000-000000000012', 'lena@demo.teamfinder.dev', 'Lena Novak', 'McMaster University',
   null, 'Computer vision research assistant.',
   array['Python', 'TensorFlow', 'Computer Vision']),
  ('00000000-0000-4000-8000-000000000013', 'mateo@demo.teamfinder.dev', 'Mateo García', 'University of Calgary',
   'https://github.com/mateo-garcia-demo', 'Cross-platform mobile apps.',
   array['React Native', 'Flutter', 'TypeScript']),
  ('00000000-0000-4000-8000-000000000014', 'nora@demo.teamfinder.dev', 'Nora Haddad', 'Western University',
   null, 'Data analyst: SQL, dashboards, and telling the story behind the numbers.',
   array['SQL Analytics', 'Pandas', 'Postgres']),
  ('00000000-0000-4000-8000-000000000015', 'omar@demo.teamfinder.dev', 'Omar Siddiqui', 'University of Waterloo',
   'https://github.com/omar-siddiqui-demo', 'DevOps: pipelines, containers, cloud.',
   array['Docker', 'Terraform', 'AWS', 'CI/CD', 'Linux']),
  ('00000000-0000-4000-8000-000000000016', 'priya@demo.teamfinder.dev', 'Priya Patel', 'University of Toronto',
   'https://github.com/priya-patel-demo', 'Three-time hackathon winner. Next.js all the way.',
   array['Next.js', 'React', 'Tailwind CSS', 'Node', 'Postgres', 'Figma']),
  ('00000000-0000-4000-8000-000000000017', 'quinn@demo.teamfinder.dev', 'Quinn Taylor', 'Emily Carr University',
   null, 'Illustrator and UI designer.',
   array['Illustration', 'UI Design']),
  ('00000000-0000-4000-8000-000000000018', 'sofia@demo.teamfinder.dev', 'Sofia Rossi', 'Western University',
   'https://github.com/sofia-rossi-demo', 'Python backends and tidy CI.',
   array['Python', 'Postgres', 'Docker', 'CI/CD']);

-- Supabase Auth reads these rows directly. Email is pre-confirmed, and the token columns must be ''
-- (not null) or sign-in fails.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated', p.email,
  extensions.crypt('demo-password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
  '', '', '', '', '', '', '', ''
from seed_people p;

-- Each email sign-in needs an identity row (provider 'email', provider_id = user id).
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select
  p.id::text, p.id,
  jsonb_build_object('sub', p.id::text, 'email', p.email, 'email_verified', true, 'phone_verified', false),
  'email', now(), now(), now()
from seed_people p;

insert into public.profiles (id, display_name, school, github_url, bio)
select id, display_name, school, github_url, bio from seed_people;

insert into public.profile_skills (profile_id, skill_id)
select p.id, s.id
from seed_people p
cross join lateral unnest(p.skills) as skill_name
join public.skills s on s.name = skill_name;

-- Fail the reset loudly if a skill name above is misspelled (it would silently be skipped otherwise).
do $$
begin
  if exists (
    select 1 from seed_people p cross join lateral unnest(p.skills) as skill_name
    where not exists (select 1 from public.skills s where s.name = skill_name)
  ) then
    raise exception 'seed: unknown skill name in seed_people';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- F2: attendance
-- ---------------------------------------------------------------------------
-- Each person attends 1-3 hackathons; 15 attend Hack Western (demo included), so matching has candidates.
-- Person n is the seeded user with id 00000000-0000-4000-8000-<n padded to 12 digits> (0 = demo).

insert into public.attendance (profile_id, hackathon_id)
select format('00000000-0000-4000-8000-%s', lpad(a.n::text, 12, '0'))::uuid, h.id
from (values
  (0, 'Hack Western'), (0, 'Maple Hacks'),
  (1, 'Hack Western'),
  (2, 'Hack Western'),
  (3, 'Hack Western'), (3, 'Maple Hacks'), (3, 'HackMontréal'),
  (4, 'Hack Western'), (4, 'Maple Hacks'),
  (5, 'Hack Western'), (5, 'Prairie Build Weekend'),
  (6, 'Hack Western'), (6, 'HackMontréal'),
  (7, 'Hack Western'), (7, 'Pacific Code Jam'),
  (8, 'Hack Western'), (8, 'HackMontréal'),
  (9, 'Hack Western'), (9, 'Prairie Build Weekend'), (9, 'Atlantic Hack Sprint'),
  (10, 'Hack Western'),
  (11, 'Hack Western'), (11, 'Maple Hacks'),
  (12, 'Hack Western'), (12, 'Pacific Code Jam'),
  (13, 'Maple Hacks'), (13, 'Prairie Build Weekend'),
  (14, 'Hack Western'), (14, 'Atlantic Hack Sprint'),
  (15, 'Pacific Code Jam'), (15, 'Atlantic Hack Sprint'),
  (16, 'Maple Hacks'), (16, 'Pacific Code Jam'),
  (17, 'Maple Hacks'),
  (18, 'Hack Western')
) as a(n, hackathon_name)
join public.hackathons h on h.name = a.hackathon_name;

do $$
begin
  if (select count(*) from public.attendance) <> 35 then
    raise exception 'seed: expected 35 attendance rows (a hackathon name is misspelled?)';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- F3: teams, members, open roles, requests and invites
-- ---------------------------------------------------------------------------
-- Team t has id 00000000-0000-4000-9000-<t padded to 12 digits>. Every member attends the team's hackathon.
-- The demo user owns "Sunday Shippers" (needs Backend + Design), has 2 pending requests to it and 1 pending
-- invite from "Maple Makers". The tests' shared hackathons get only that one team (Maple Hacks).

create temp table seed_teams (t int primary key, hackathon_name text, owner_n int, name text, description text);
insert into seed_teams values
  (1, 'Hack Western', 0, 'Sunday Shippers', 'A study-group planner for first-years. Next.js front end, need an API and a designer.'),
  (2, 'Hack Western', 6, 'Data Wranglers', 'Turning city open data into a commute-time predictor.'),
  (3, 'Hack Western', 4, 'Cloud Nine', 'One-click preview environments for student projects.'),
  (4, 'Hack Western', 7, 'Pocket Builders', 'A mobile app that splits grocery bills between roommates.'),
  (5, 'Maple Hacks', 16, 'Maple Makers', 'Campus lost-and-found with photo matching.'),
  (6, 'Prairie Build Weekend', 5, 'Prairie Pixels', 'Accessible farmers-market finder.');

create function pg_temp.person(n int) returns uuid language sql immutable
  as $$ select format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.team(t int) returns uuid language sql immutable
  as $$ select format('00000000-0000-4000-9000-%s', lpad(t::text, 12, '0'))::uuid $$;
create function pg_temp.role(role_name text) returns smallint language sql stable
  as $$ select id from public.roles where name = role_name $$;

insert into public.teams (id, hackathon_id, owner_id, name, description)
select pg_temp.team(s.t), h.id, pg_temp.person(s.owner_n), s.name, s.description
from seed_teams s join public.hackathons h on h.name = s.hackathon_name;

-- The owner is a member too (first row per team).
insert into public.team_members (team_id, profile_id, role_id, hackathon_id)
select pg_temp.team(m.t), pg_temp.person(m.n), pg_temp.role(m.role_name), t.hackathon_id
from (values
  (1, 0, 'Frontend'), (1, 3, 'Frontend'),
  (2, 6, 'Data/ML'), (2, 12, 'Data/ML'),
  (3, 4, 'DevOps'), (3, 11, 'Backend'),
  (4, 7, 'Mobile'), (4, 8, 'Mobile'),
  (5, 16, 'Frontend'), (5, 13, 'Mobile'),
  (6, 5, 'Design'), (6, 9, 'Frontend')
) as m(t, n, role_name)
join public.teams t on t.id = pg_temp.team(m.t);

insert into public.team_open_roles (team_id, role_id)
select pg_temp.team(o.t), pg_temp.role(o.role_name)
from (values
  (1, 'Backend'), (1, 'Design'),
  (2, 'Backend'),
  (3, 'Frontend'), (3, 'Design'),
  (4, 'Backend'),
  (5, 'Backend'), (5, 'Design'),
  (6, 'Backend')
) as o(t, role_name);

-- Join request ids: 00000000-0000-4000-a000-<r padded to 12 digits>. created_at is staggered so ordering is stable.
insert into public.join_requests (id, team_id, candidate_id, role_id, direction, status, created_at, decided_at)
select format('00000000-0000-4000-a000-%s', lpad(r.r::text, 12, '0'))::uuid, pg_temp.team(r.t), pg_temp.person(r.n),
  pg_temp.role(r.role_name), r.direction, r.status, now() - make_interval(hours => r.hours_ago),
  case when r.status = 'pending' then null else now() - make_interval(hours => r.hours_ago - 1) end
from (values
  (1, 1, 1, 'Backend', 'request', 'pending', 5),    -- Amira → demo's team
  (2, 1, 5, 'Design', 'request', 'pending', 3),     -- Emma → demo's team
  (3, 5, 0, 'Backend', 'invite', 'pending', 8),     -- Maple Makers invites the demo user
  (4, 2, 2, 'Backend', 'request', 'pending', 6),    -- Ben → Data Wranglers
  (5, 3, 9, 'Design', 'invite', 'pending', 4),      -- Cloud Nine invites Isla
  (6, 3, 10, 'Frontend', 'request', 'declined', 30) -- Jamal was declined by Cloud Nine
) as r(r, t, n, role_name, direction, status, hours_ago);

do $$
begin
  if (select count(*) from public.teams) <> 6
    or (select count(*) from public.team_members) <> 12
    or (select count(*) from public.team_open_roles) <> 9
    or (select count(*) from public.join_requests) <> 6
    or exists (select 1 from public.team_open_roles where role_id is null) then
    raise exception 'seed: teams section is incomplete (a team, person or role name is misspelled?)';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- F5: chat rooms, messages, read markers
-- ---------------------------------------------------------------------------
-- Every team has a team room (id 00000000-0000-4000-b000-<t>). The demo user also has a direct room with
-- Amira, who requested to join Sunday Shippers (id 00000000-0000-4000-b000-000000000101).
-- Messages are inserted oldest first so ids follow time.

insert into public.chat_rooms (id, kind, team_id, created_at)
select format('00000000-0000-4000-b000-%s', lpad(s.t::text, 12, '0'))::uuid, 'team', pg_temp.team(s.t),
  now() - interval '3 days'
from seed_teams s;

insert into public.chat_rooms (id, kind, team_id, candidate_id, created_at)
values ('00000000-0000-4000-b000-000000000101', 'direct', pg_temp.team(1), pg_temp.person(1), now() - interval '5 hours');

insert into public.messages (room_id, sender_id, body, created_at)
select m.room_id::uuid, pg_temp.person(m.n), m.body, now() - m.ago
from (values
  ('00000000-0000-4000-b000-000000000001', 0, 'Team room is up! Welcome Chloé 👋', interval '2 days 3 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'Thanks Alex! Excited for Hack Western.', interval '2 days 2 hours 50 minutes'),
  ('00000000-0000-4000-b000-000000000001', 0, 'Idea: a study-group planner for first-years. Pick courses, get matched into groups.', interval '2 days 2 hours 40 minutes'),
  ('00000000-0000-4000-b000-000000000001', 3, 'Love it. I can do the calendar view in React.', interval '2 days 2 hours 30 minutes'),
  ('00000000-0000-4000-b000-000000000001', 0, 'Great. I''ll set up Next.js and the API routes.', interval '2 days 2 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'We still need a backend person and a designer.', interval '2 days 1 hour'),
  ('00000000-0000-4000-b000-000000000001', 0, 'Posted both roles. Amira and Emma already asked to join.', interval '1 day 5 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'Amira looks great for Postgres. Emma''s prototypes are 🔥', interval '1 day 4 hours'),
  ('00000000-0000-4000-b000-000000000001', 0, 'Agreed. I''ll message Amira first.', interval '1 day 3 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'Should we meet Friday at 6 before opening ceremony?', interval '20 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'I can book a room in the library.', interval '3 hours'),
  ('00000000-0000-4000-b000-000000000001', 3, 'Booked: Weldon 2nd floor, 6pm.', interval '2 hours'),
  ('00000000-0000-4000-b000-000000000101', 1, 'Hi Alex! I asked to join as Backend. Happy to own the database and API.', interval '4 hours 30 minutes'),
  ('00000000-0000-4000-b000-000000000101', 0, 'Hey Amira, thanks! Have you used Postgres row-level security?', interval '4 hours'),
  ('00000000-0000-4000-b000-000000000101', 1, 'Yes, on my last two projects. And I can set up Docker for local dev.', interval '3 hours 30 minutes'),
  ('00000000-0000-4000-b000-000000000101', 1, 'Let me know if you want to chat before the weekend.', interval '1 hour')
) as m(room_id, n, body, ago)
order by m.ago desc;

-- The demo user last read the team room before Chloé's last two messages and the direct room before Amira's last one,
-- so both rooms show unread messages on first sign-in. Chloé is caught up.
insert into public.room_reads (room_id, profile_id, last_read_at) values
  ('00000000-0000-4000-b000-000000000001', pg_temp.person(0), now() - interval '4 hours'),
  ('00000000-0000-4000-b000-000000000001', pg_temp.person(3), now() - interval '1 hour'),
  ('00000000-0000-4000-b000-000000000101', pg_temp.person(0), now() - interval '2 hours');

do $$
begin
  if (select count(*) from public.chat_rooms) <> 7 or (select count(*) from public.messages) <> 16 then
    raise exception 'seed: chat section is incomplete';
  end if;
end $$;
