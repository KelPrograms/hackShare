# Team Finder

A web app where students find hackathon teammates. You build a profile with your skills, mark the hackathons you're attending, create or browse teams that still need people, ask to join or get invited, see **suggested teammates** whose skills fill a team's open roles, and **chat in real time** with your team or with a team owner before you join.

Built with **Next.js 16**, **Supabase** (Postgres, Auth, Realtime) and **Playwright**, by a team of four Claude Code sessions working in one repository (see [How it was built](#how-it-was-built)).

## What you can do

- **Profiles** — sign up with email and password, pick your skills from a fixed list (each skill belongs to a role: Frontend, Backend, Mobile, Design, Data/ML, DevOps), add your school and links.
- **Hackathons** — browse upcoming hackathons and mark the ones you're attending.
- **Teams** — create a team for a hackathon you attend and list the roles you still need. Others request to join *for a role*; owners invite people *for a role*. Accept, decline or cancel from the team page or your **Inbox**. One team per person per hackathon, and teams have a size limit.
- **Teammate matching** — a team's owner sees ranked suggestions: people attending the same hackathon, on no team yet, who cover the team's open roles. Each suggestion explains itself ("Covers Backend · Node, Postgres") and has an **Invite** button.
- **Real-time chat** — a team room for members, and a private room between a candidate and the team owner (it opens once a request or invite exists, and becomes read-only if declined). Messages appear instantly, with a typing indicator, who's online, unread counts and history as you scroll up.
- **Try as demo user** — signs you in as a seeded student who already owns a team with pending requests, an invite from another team and chat history.

## Architecture

```
Browser ──► API route / Server Component ──► Postgres   (profiles, hackathons, teams, requests, matching, sending messages)
Browser ──► Supabase                     ──► Postgres   (sign-in, and receiving chat through Realtime)
```

- **Rules live in the API layer.** Every page reads through server functions in `src/server/`; every change goes through an API route in `src/app/api/`. Route handlers are thin: validate the input with **zod**, call one server function, return JSON. Errors always look like `{ "error": { "code", "message" } }`.
- **The server talks to Postgres directly** with [postgres.js](https://github.com/porsager/postgres) — plain SQL with safe placeholders, no ORM. That connection bypasses Row Level Security, so every route and server read starts by establishing the caller with `requireUser()` / `getCurrentUser()`, which verifies the Supabase sign-in cookie (or a `Bearer` token, used by the API tests).
- **Multi-step actions are transactions.** Accepting a join request locks the candidate's attendance row, the request and the team (`SELECT … FOR UPDATE`, always in that order) before checking the size limit and the open role, then adds the member, removes the open role and cancels the candidate's other pending requests at that hackathon — all or nothing. Deadlocks and serialization failures are retried, so two owners clicking "accept" at the same moment never produce an error page or an over-full team.
- **The browser talks to Supabase only for sign-in and live chat.** For that path, **Row Level Security** on the chat tables and **Realtime Authorization** policies decide who receives which messages, typing signals and presence.

### Folder layout

| Path | What's there |
|---|---|
| `src/app/` | pages (App Router) |
| `src/app/api/` | API routes |
| `src/server/` | server-only code: database connection, auth, rules, queries |
| `src/shared/api/` | the contracts: request/response types and zod schemas shared by pages, routes and tests |
| `src/components/` | UI components (`chat/` for the chat screen) |
| `supabase/migrations/` | the database schema, one SQL file per change |
| `supabase/seed.sql` | demo data loaded on every reset |
| `supabase/tests/` | pgTAP tests of the database security rules |
| `tests/api/`, `tests/e2e/` | Playwright API tests and browser tests |
| `docs/` | design, plan, task log, and every decision with its reason |

## Security model

| Rule | Where it's enforced | Proven by |
|---|---|---|
| You must be signed in for any data | `requireUser()` at the start of every route and server read | API tests: every route without a token → 401 |
| Only the owner decides requests; only the candidate decides invites | `src/server/joinRequests.ts` | API test "only the right side decides" |
| One team per person per hackathon | transaction + a unique index on `team_members (profile_id, hackathon_id)` | API tests incl. two owners accepting the same person concurrently |
| A full team can't accept anyone | locked size check inside the accept transaction | API "accept race": two accepts for one free slot → exactly one succeeds |
| Only participants read a chat room | RLS `SELECT` policies + a `security definer` participant check shared with the API | pgTAP `supabase/tests/chat_rls.test.sql` (signed-in as each user) + chat API tests |
| Only participants join a room's live channel | Realtime Authorization policies on `realtime.messages` for topic `room:<id>` | pgTAP |
| A declined candidate can't keep messaging | read-only check before every insert | API test "declined is read-only" |

## How matching works

Matching is **one SQL query** (`src/server/matching.ts`), not AI, so it's free, deterministic and testable:

1. Take the team's open roles.
2. Candidates: people attending the team's hackathon who aren't on any team there (and aren't the owner).
3. For each candidate, find their skills that belong to an open role.
4. Rank by **roles covered**, then **matching skills**, then **total skills**, then name.

Example from the design: a team needs a Backend developer. Amira (Node, Postgres, Docker) ranks above Ben (Python) because she has two Backend skills; Docker counts as DevOps.

## How real-time chat works

- Sending a message is a normal `POST` to the API, which checks you're a participant and inserts the row.
- Supabase **Realtime** reads Postgres's change log and pushes the new row to everyone subscribed to that room whose RLS allows them to read it.
- The same private channel carries **Broadcast** (typing — never stored) and **Presence** (who's online — dropped automatically when a tab closes).
- When a connection comes back after a drop, the app fetches every message newer than the last one it has and merges them by id, so nothing is lost or duplicated.

## Setup

You need **Node.js 20.12 or newer** (built and tested with Node 22; Next.js 16 needs 20.9+ and the test setup uses `process.loadEnvFile`, added in 20.12) and **Docker Desktop** (running).

```bash
npm install
npm run db:start          # local Supabase in Docker (first run downloads several GB of images)
cp .env.example .env.local   # then paste the anon/publishable key from: npm run db:status
npm run db:reset          # build the database from the migrations and load the demo data
npm run dev               # http://localhost:3000
```

Open http://localhost:3000 and click **Try as demo user**. Seeded users all use the password `demo-password` (e.g. `amira@demo.teamfinder.dev`). Local Supabase Studio is at http://127.0.0.1:54323 and caught emails at http://127.0.0.1:54324.

## Tests

```bash
npm run typecheck   # TypeScript
npm run db:test     # pgTAP database security tests
npm run test:api    # Playwright API tests (no browser)
npm run test:e2e    # Playwright browser tests
npm test            # all Playwright tests
```

At the last full run: 56 Playwright tests and 27 pgTAP tests passing. Tests create their own users with unique names and never reset the database.

## Useful commands

| Command | What it does |
|---|---|
| `npm run db:status` | local URLs and keys |
| `npm run db:stop` | stop local Supabase |
| `npm run db:reset` | rebuild the database from `supabase/migrations/` and reload `supabase/seed.sql` |

## Hosting note

Not deployed yet. On a host that starts many short-lived server instances, point `DATABASE_URL` at Supabase's **connection pooler** rather than the database directly, or the server can run out of connections.

## How it was built

The app was designed with the owner, then built mostly autonomously by four Claude Code sessions in one folder, each owning its own files: an orchestrator (planning, task log, decisions), a backend worker (database, security rules, API), a frontend worker (pages and chat UI) and a tests-and-git worker (all tests and every commit, on branch `build/teamfinder`). Each feature started with a written contract in `src/shared/api/`, so pages, routes and tests were built in parallel against it.

- Design: [`docs/superpowers/specs/2026-11-25-teamfinder-design.md`](docs/superpowers/specs/2026-11-25-teamfinder-design.md)
- Plan: [`docs/superpowers/plans/2026-11-25-teamfinder.md`](docs/superpowers/plans/2026-11-25-teamfinder.md)
- Task log: [`docs/tasks.md`](docs/tasks.md)
- Every decision and why: [`docs/decisions.md`](docs/decisions.md)
