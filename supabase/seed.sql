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
