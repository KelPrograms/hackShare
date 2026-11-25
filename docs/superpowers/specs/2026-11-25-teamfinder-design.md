# Team Finder: Design

Date: 2026-11-25. Status: draft for approval.

Labels used below: **(yours)** = decided by the project owner; **(my call)** = proposed by Claude and not objected to, open to correction.

## 1. What this is and why

A web app where students find hackathon teammates. They make a profile with skills, mark the hackathons they're attending, post or browse teams with open roles, request to join or get invited, and chat in real time.

It is a **portfolio piece** (yours). The parts a recruiter or interviewer should notice are **teammate matching** and **real-time chat** (yours). It should be a real, non-trivial full-stack app, not a toy.

The build is also an exercise in running several Claude Code sessions together: after the plan is approved, an orchestrator and three workers in wmux build the whole app **without the owner present**, then report (yours).

## 2. Goals, non-goals, anti-goals

**Goals (first version), in build order**
1. Sign-up/sign-in and profiles (skills, school, GitHub/portfolio links)
2. Hackathon listings users can mark themselves as attending
3. Teams with open roles, join requests **and** invites, accept/decline
4. Teammate matching (suggestions for a team's open roles)
5. Real-time chat: team chat and one-on-one candidate/owner chat

**Non-goals**
- Weekly email digest (feature 6): deferred, not built in this run (yours).
- Deployment and hosting: left out; nothing is pushed to any remote (yours).
- Read receipts, file uploads, editing or deleting messages (my call).
- AI-based matching (my call; possible later extra).
- An admin screen for hackathons: they come from seed data (my call).

**Anti-goals (would count as failure even if it "works")**
- A rule that's only enforced by hiding a button. Every rule must be enforced on the server and proven by a test that calls the server directly.
- Chat that silently loses messages after a reconnect.
- Tests weakened, skipped or deleted to get a green run (yours).
- An app a recruiter can't explore alone: it must open with believable demo data.

## 3. Constraints

- Stack (yours): Next.js (App Router), Supabase (Postgres, Auth, Realtime), local Supabase via the CLI, all schema changes as migration files, Playwright for tests.
- Windows, wmux, five panes, one shared project folder, no git worktrees (yours).
- Supabase CLI installed as a dev dependency; npm scripts to start and reset the local database; README with setup steps; `.env.example` (yours).
- Owner explanations: plain language in README and `docs/decisions.md`, because the owner is newer to Next.js, React and Supabase and knows Postgres (yours).

## 4. Approaches considered

**Where the app's rules live**
- A. Rules in Postgres (RLS + SQL functions), thin Next.js. Rejected by the owner.
- **B. API routes enforce the rules. Chosen (yours).**
- C. Browser talks to Supabase directly, RLS is the only guard. Not chosen: uses little of Next.js and pages flash a signed-out state.

**How B talks to the database.** Multi-step actions (accepting a request) need a transaction, and the usual Supabase JS client can't group writes into one.
- **1. API routes connect straight to Postgres and run real transactions in TypeScript. Chosen (yours).**
- 2. API routes call a small Postgres function per multi-step action. Not chosen: pushes some rules back into SQL.

**Overlap between features**
- **1. The next feature starts only when the current one passes its tests and is committed. Chosen (yours).**
- 2. Backend starts the next feature early. Not chosen: bug fixes interrupt new work and commits interleave.

## 5. Product behaviour

### Profiles and sign-in
- Email and password via Supabase Auth (my call). Email confirmation is **turned off** in local `supabase/config.toml` so sign-up works in tests and demos without an inbox (my call).
- A **"Try as demo user"** button signs in as a seeded student who already has a team, pending invites and chat history (my call).
- Skills come from a **fixed list**; each skill belongs to one role (for example Backend: Node, Python, Postgres, Go). Profiles pick skills with a search-as-you-type box (my call).

### Hackathons
- About 6 seeded hackathons, each with a `max_team_size` (usually 4) (my call). Users mark themselves attending.

### Teams, requests and invites
- A team belongs to one hackathon, has an owner, and lists the roles it still needs.
- Join requests (candidate asks) and invites (owner asks) are **for a specific role** and live in **one table** with a direction column and a status: pending, accepted, declined, cancelled (my call).
- Accepting adds the person as a member in that role and removes the role from "still needed".
- **One team per person per hackathon**: on joining, that person's other pending requests and invites for that hackathon are cancelled automatically.
- A full team (members = `max_team_size`) can't accept anyone.
- Only the owner accepts or declines requests; only the invited person accepts or declines invites; either side may cancel their own pending item.
- Members can leave a team; leaving reopens their role. The owner can't leave; they delete the team instead (my call).

### Matching (the centrepiece)
- Candidates for a team: people attending the same hackathon, not on any team for it, and not the owner (my call).
- Ranking (owner's rule plus my tie-breaks):
  1. number of the team's open roles the person covers (more is better)
  2. number of the person's skills that fall in those roles
  3. total number of skills (owner's tie-breaker)
- Each suggestion explains itself, for example `Amira K. · Covers Backend · Node, Postgres  [Invite]`. "Invite" creates an invite for the covered role. Someone already invited shows "Invited" instead of the button.
- Implemented as **one SQL query in server code** (`src/server/`), not AI (my call). Deterministic and testable.

### Chat
- **Team chat**: only current members can read or post (yours). New members see full history; leavers lose access.
- **One-on-one chat**: the candidate and the team owner only (yours). It opens only once a request or invite exists between them; if the latest one is declined it becomes read-only (my call). It **stays open after the candidate joins**, as a private conversation; a room belongs to the pair and the team, not to one invite (my call, confirmed).
- Live features: instant new messages, online list (green dot), "X is typing…", unread count per room, newest 30 messages first with older ones loaded on scroll-up, and catch-up after a reconnect (re-query for messages newer than the last one held).

### Seed data
About 6 hackathons, 15 to 20 students with varied skills, several teams with open roles, pending requests and invites, and chat history, so matching and chat show something immediately (my call).

## 6. Architecture

### Two paths into the database
```
Browser ──► API route / Server Component ──► Postgres   (profiles, teams, requests, invites, matching, sending messages)
Browser ──► Supabase                     ──► Postgres   (sign-in only, and receiving chat via Realtime)
```

- **Server code connects directly to Postgres** with **postgres.js** (plain SQL with safe placeholders; my call: no ORM, so tables aren't described twice). The connection string is server-only. This connection bypasses RLS, so:
- **Every route and server function starts with `requireUser()`**, which reads the Supabase sign-in cookie (via `@supabase/ssr`) and verifies it with Supabase Auth. All permission checks happen after it, in TypeScript.
- **Multi-step actions run in one transaction** (`sql.begin`). Accept locks the team row with `SELECT … FOR UPDATE` before checking size, so two simultaneous accepts can't overfill a team.
- **Database constraints act as a safety net** (my call): foreign keys, a unique index enforcing one team per person per hackathon, unique attendance, unique one-on-one room per team and candidate. The rules themselves live in the API; constraints catch anything that slips.
- **Reads for pages**: Server Components call exported read functions in `src/server/`. **Writes**: the browser calls API routes in `src/app/api/` (my call). Both are backend code and both start with `requireUser()`.
- **Chat**: sending goes through an API route that checks membership and read-only state. Receiving uses Supabase Realtime from the browser:
  - Postgres Changes on `messages`, filtered by room; **RLS on `messages`** allows SELECT only to room participants. The table is added to the Realtime publication.
  - Broadcast for typing, Presence for who's online, on **private channels** with Realtime Authorization policies limiting each room's channel to its participants (my call).
- **Hosting note for the README only**: a hosted deployment will need Supabase's connection pooler.

### Data model (starting point; the builder may refine names and columns)
- `profiles` (id = auth user id, display name, school, GitHub URL, portfolio URL, bio)
- `roles`, `skills` (skill → role), `profile_skills`
- `hackathons` (name, dates, location, URL, `max_team_size`), `attendance`
- `teams` (hackathon, owner, name, description), `team_open_roles`
- `team_members` (team, profile, role, hackathon copied in so a unique index can enforce one team per hackathon). The owner is a member.
- `join_requests` (team, candidate, role, direction request/invite, status, timestamps)
- `chat_rooms` (kind team/direct, team, candidate for direct rooms), `room_reads` (profile, room, last read at), `messages` (room, sender, body, created at)

## 7. Folder layout and ownership

| Owner | Files |
|---|---|
| **Orchestrator (pane 1)** | `CLAUDE.md`, `README.md`, `.env.example`, `package.json` and lockfile, `tsconfig.json`, `next.config.*`, `.claude/settings.json`, `docs/tasks.md`, `docs/decisions.md`, `docs/superpowers/` |
| **Frontend (pane 2)** | `src/app/**` except `src/app/api/`; `src/components/`; `src/lib/supabase-browser.ts` (browser client for sign-in and Realtime); styles |
| **Backend (pane 3)** | `supabase/` except `supabase/tests/`; `src/app/api/`; `src/server/`; `src/shared/api/`; `middleware.ts` (session refresh); `.env.local` (written from `supabase status`) |
| **Tests and git (pane 4)** | `tests/` (API and end-to-end), `supabase/tests/` (SQL tests), `playwright.config.ts`, all git commands that change the repo |
| **Pane 5** | plain terminal running `npm run dev`; no Claude |

Rules (my call unless marked):
- Only the orchestrator installs libraries (they change `package.json`).
- Only the orchestrator writes `docs/tasks.md` and `docs/decisions.md`; workers report in the channel and the orchestrator records it. (Changes the owner's doc, where workers marked their own tasks done, to avoid sessions overwriting each other's saves.)
- Anyone may **read** any file. Anyone needing a change in another role's file asks in the channel.
- **Each feature starts with a contract**: the backend writes `src/shared/api/<feature>.ts` listing every route and server read function with its input and output types. Frontend and tests build against the contract while the backend implements it.

## 8. Coordination (wmux)

From the owner's setup doc (yours), with adjustments marked:
- Mission channel `teamfinder`. The orchestrator creates it (`channel_create`); workers `channel_join` and register their role with `a2a_set_skills`.
- The orchestrator hands out work with **`send_message`**, which wakes an idle worker. (`a2a_task_send` from the owner's doc doesn't exist in the installed wmux; `send_message` covers it.) A channel mention must include the worker's pane id and the orchestrator checks `droppedMentions`.
- Workers post a completion report in the channel listing **the files they changed**, then check `channel_unread` and `a2a_task_query` before going idle.
- `docs/tasks.md` is the source of truth: task, owner, status (todo, in progress, done, blocked), dependencies, attempts.

**Per-feature flow** (backend waits between features: yours)
1. Backend: contract file, migration, seed additions, `db reset`.
2. In parallel: backend implements routes and server functions; frontend builds pages against the contract; tests worker writes API tests and end-to-end tests against the contract.
3. Tests worker runs the feature's tests and the full suite. Failures caused by code go to the orchestrator, which sends them to the owner of the code.
4. When a task's tests pass, the tests worker commits **only that task's listed files** (`git add <files>`, never `git add -A`; my call) on `build/teamfinder`.
5. When the whole feature is done and committed, the orchestrator starts the next feature.

**Scaffold, built by pane 1 before the run while the owner is present** (per the owner's setup doc, Part 3 steps 3 to 7): `create-next-app` with TypeScript, the Supabase CLI as a dev dependency with npm scripts, `supabase init` and `config.toml` (email confirmation off), Playwright installed with its browsers downloaded, a first `supabase start` so the Docker images are already pulled, `CLAUDE.md`, `docs/tasks.md`, `docs/decisions.md`, `.claude/settings.json`, README, `.env.example`, and an initial commit on `main`. Doing it beforehand means `create-next-app` doesn't cut across the ownership rules, `npm run dev` in pane 5 has something to run, and the large downloads (Docker images, Playwright browsers, which install outside the project folder) happen while someone can answer a prompt.

**Feature 0, foundation** (first stage of the autonomous run, normal per-feature flow): backend writes the postgres.js connection, `requireUser()`, `middleware.ts`, `.env.local` and the base seed (roles, skills, hackathons); tests worker writes `playwright.config.ts` and a smoke test (app loads, a signed-out API call is refused); then commit.

## 9. Autonomous run rules (yours, from the setup doc)

- After plan approval nobody asks the owner anything. Ambiguities are decided and logged in `docs/decisions.md` with a one-line reason.
- All five features are built back to back.
- Only the tests and git worker changes the repo. It first runs `git switch -c build/teamfinder`. It commits after each finished task whose tests pass. No one pushes, merges, rebases or runs `reset --hard`.
- At most 3 attempts per task, then `blocked` with a reason; continue with tasks that don't depend on it.
- Never weaken, delete or skip a test to make it pass.
- A stuck worker posts in the channel rather than waiting silently.
- **Environment failures stop the run** (my call): if Docker or Supabase is down, the disk is full, or installs fail for reasons outside the code, the orchestrator stops all workers and reports, instead of using up attempts and marking everything blocked.
- **Final phase**: when all tasks are done or blocked and the full suite passes, the tests worker runs CodeRabbit on the branch against `main` (`/coderabbit:code-review` or `coderabbit review --agent --base main`). The orchestrator validates findings, skips false positives with a reason, turns critical and major findings (and cheap minor ones) into tasks. Re-test, commit, review again. At most 2 rounds.
- **Finish**: the orchestrator sends every worker "All work is finished. Stop. Don't start any new work. Reply 'stopped'.", confirms replies, sends a Claude Code push notification (wmux has no notification tool; my call), and gives the final report in pane 1: what was built, test results, branch and commit count, CodeRabbit findings fixed/skipped/open, blocked tasks, decisions logged, how to run the app.

## 10. Testing

Owned entirely by the tests and git worker.
- **API tests** (Playwright's request client, no browser): for every route, unauthenticated calls are refused, and every forbidden action is refused (non-owner accepts, accept into a full team, second team at the same hackathon, posting in a room you're not in, posting in a read-only room). Includes a race test: two simultaneous accepts into a team with one free slot, exactly one succeeds. Matching ranking is tested here against known data.
- **End-to-end tests** (browser): sign up and edit profile, attend a hackathon, create a team, request and accept, invite from suggestions, demo-user sign-in, and chat between two browser contexts (message appears live, typing indicator, online list, unread count, history on scroll).
- **SQL tests** (pgTAP via `supabase test db`): RLS on `messages` and the Realtime channel policies.
- Tests create their own users and data with unique names and never reset the database; only the backend runs `db reset` (my call).
- Playwright reuses the dev server already running in pane 5 (my call).

## 11. Permissions (`.claude/settings.json`, shared by all sessions)

The full file is shown with the plan. Its rules (yours, with adjustments marked):
- **Allow**: read/edit inside the project; `npm install`, `npm run …`, `npx` for project tools; `npx supabase start|stop|status|db reset|test db|migration new` (the `npx` form, because the CLI is a dev dependency: my adjustment); `git status|diff|log|branch|add|commit` and `git switch -c build/teamfinder`; CodeRabbit commands and plugin; wmux MCP tools `channel_*`, `send_message`, `a2a_*`, `pane_list`, `terminal_read`.
- **Not allowed**: `terminal_send` and `terminal_send_key`; the workflow doesn't need them.
- **Deny**: `git push|merge|rebase|reset --hard|clean`, `rm -rf`, global installs, anything outside the project folder, deleting the database or Docker volumes other than `supabase db reset`, and reading or editing `.env` files with real keys. **`.env.local` is allowed** (my adjustment): it holds the local Supabase keys, which are the same on every machine and not secret, and the app can't run without it.

## 12. Before the run starts

- **Location (yours)**: the project stays at `C:\Users\KK Youbissi\hackShare`; Docker's disk image is already on E:.
- **Disk space**: C: had 0.2 GB free on 2026-11-25; the owner will restart to reclaim space. The scaffold step checks that C: has **at least 5 GB free** (for `node_modules`, Playwright browsers and the npm cache) before installing anything, and stops if it doesn't.
- Docker Desktop running.
- `main` needs at least one commit (it has none yet); the scaffold step ends with it.
- CodeRabbit plugin installed and logged in by the owner.
- wmux smoke test: the orchestrator reaches every worker with `send_message` and each replies "ready".

## 13. Left to the builder

Exact table and column names, route paths, page layouts and styling, the fixed skill and role lists, seed content, the component library (if any), and how the contract files are organised, within the rules above.
