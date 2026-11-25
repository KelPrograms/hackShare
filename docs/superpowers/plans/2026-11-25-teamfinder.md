# Team Finder Implementation Plan

> **For agentic workers:** this plan is run by the four-session wmux setup described in `CLAUDE.md` (Appendix A), not by a single session. The orchestrator hands out tasks by ID; each worker does only the tasks whose **Owner** is its role, step by step, and reports in the `teamfinder` channel. Steps use checkbox (`- [ ]`) syntax for tracking. Tasks marked **Pre-run** are done by pane 1 while the owner is present.

**Goal:** Build the Team Finder web app (profiles, hackathons, teams with requests and invites, teammate matching, real-time chat) on branch `build/teamfinder`, autonomously, with every server rule proven by tests.

**Architecture:** Next.js App Router. All reads and writes go through backend code in `src/server/` (read functions called by Server Components; API routes in `src/app/api/` for writes), which connects directly to Postgres with postgres.js, checks the caller with `requireUser()`, and runs multi-step actions in transactions. The browser talks to Supabase only for sign-in and for receiving chat through Realtime, guarded by RLS.

**Tech Stack:** Next.js (latest, TypeScript, App Router), React, Supabase CLI (local, dev dependency), Supabase Auth via `@supabase/ssr` and `@supabase/supabase-js`, `postgres` (postgres.js), `zod` for request validation, Playwright (`@playwright/test`), pgTAP via `supabase test db`.

**Spec:** `docs/superpowers/specs/2026-11-25-teamfinder-design.md`. Read it before any task. Where this plan and the spec disagree, the spec wins; log the conflict in the channel.

## Global Constraints

- Project folder: `C:\Users\KK Youbissi\hackShare`. Nothing is written outside it during the run.
- Branch: all run commits on `build/teamfinder`; never commit on `main` during the run. No push, merge, rebase, `reset --hard`, `clean`.
- Only the tests and git worker runs git commands that change the repo. It stages only the files the finished task lists (`git add <files>`), never `git add -A` or `git add .`.
- Only the orchestrator installs libraries and edits `package.json`, `docs/tasks.md`, `docs/decisions.md`, `CLAUDE.md`, `README.md`.
- Each worker edits only the files its role owns (Appendix A table). Reading anything is fine.
- Every API route and every `src/server` read function starts by establishing the caller (`requireUser()` or an explicit `viewerId` parameter that came from it).
- Error responses always have the body `{ "error": { "code": ErrorCode, "message": string } }` (Task F0.1).
- Never weaken, delete or skip a test to make it pass. Max 3 attempts per task, then `blocked`.
- Never run `npm run build` during the run (it fights the dev server in pane 5 over `.next/`). Use `npm run typecheck`.
- Shell: use the Bash tool for commands (the permission allow-list is written for it). Use npm scripts (Task S2) rather than raw `npx supabase …` where a script exists.
- Matching ranking: covered open roles desc → matching skills desc → total skills desc → display name asc.
- Chat page size: 30 messages. Message body: 1–2000 characters after trimming.
- Out of scope: email digest, deployment, read receipts, uploads, message edit/delete, AI matching.

## Review Focus

These are the failure modes the spec implies but a feature's main tests could miss. Each has a test added to the task named.

1. **Two owners accept the same candidate into two different teams at the same hackathon at the same moment.** Exactly one succeeds; the other gets 409 `already_on_team`, never a 500. Test: F3.2 `accept race across teams`.
2. **A message sent while a listener is offline.** It appears after they reconnect, with no duplicate. Test: F5.5 `catch-up after reconnect`.
3. **Whitespace-only, over-long, or emoji message bodies.** Whitespace-only and over 2000 characters give 400 `invalid`; emoji survive the round trip. Test: F5.2 `message body validation`.
4. **The owner removes an open role while requests for it are pending.** Accepting one gives 409 `role_filled`. Test: F3.2 `accept after role removed`.
5. **Signed-out visit to a signed-in page** (`/teams/new`, `/chat`, `/inbox`, `/profile/edit`). It redirects to `/signin`, never an error page. Test: F1.5 `signed-out redirects`.

---

## File Structure

```
src/
  app/                       frontend (pages, layouts), except api/
    api/                     backend (route handlers)
  components/                frontend
  lib/supabase-browser.ts    frontend: browser Supabase client (sign-in, Realtime)
  server/                    backend
    db.ts                    postgres.js client (single shared instance)
    auth.ts                  getCurrentUser(), requireUser()
    http.ts                  ApiError, route() wrapper, error → JSON
    validate.ts              zod helpers
    profiles.ts  hackathons.ts  teams.ts  joinRequests.ts  matching.ts  chat.ts
  shared/api/                backend: contracts (types + route list), imported by frontend and tests
    core.ts  profiles.ts  hackathons.ts  teams.ts  matching.ts  chat.ts
middleware.ts                backend (named proxy.ts if the installed Next.js uses that name)
supabase/
  config.toml  seed.sql  migrations/*.sql     backend
  tests/*.sql                                 tests worker (pgTAP)
tests/
  helpers/  api/  e2e/                        tests worker
playwright.config.ts                          tests worker
docs/tasks.md  docs/decisions.md              orchestrator
```

Route handlers stay thin: parse input with zod, call one function in `src/server/<area>.ts`, return JSON. All rules live in `src/server/<area>.ts`.

---

# Part 1: Pre-run (pane 1, owner present)

### Task S1: Disk check and Next.js scaffold

**Owner:** orchestrator (pre-run) · **Depends on:** nothing

**Files:**
- Create: Next.js project files at the repo root (`package.json`, `tsconfig.json`, `next.config.*`, `src/app/layout.tsx`, `src/app/page.tsx`, `.gitignore`, ESLint config)

- [ ] **Step 1: Check free space**
Run: `Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" | Select FreeSpace`
Expected: at least 5 GB. If not, stop and tell the owner.

- [ ] **Step 2: Check Docker**
Run: `docker info --format '{{.ServerVersion}}'`
Expected: a version number within a few seconds. If it hangs or errors, stop and tell the owner.

- [ ] **Step 3: Scaffold into the existing folder**
Run: `npx create-next-app@latest . --ts --app --src-dir --eslint --tailwind --import-alias "@/*" --use-npm --yes` (move `docs/` aside first if the tool refuses a non-empty folder, then move it back).
Expected: `npm run dev` serves the starter page at http://localhost:3000.

- [ ] **Step 4: Install runtime and dev dependencies**
Run: `npm install @supabase/ssr @supabase/supabase-js postgres zod` and `npm install -D supabase @playwright/test`
Expected: all in `package.json`; `npx supabase --version` prints a version.

- [ ] **Step 5: Record versions**
Write the installed Next.js, Supabase CLI and Playwright versions in `docs/decisions.md` (created in S3). Note whether this Next.js version calls the request hook `middleware.ts` or `proxy.ts`.

### Task S2: Supabase, Playwright browsers, npm scripts

**Owner:** orchestrator (pre-run) · **Depends on:** S1

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), empty `supabase/seed.sql`
- Modify: `package.json` scripts

- [ ] **Step 1: Initialise Supabase**
Run: `npx supabase init`. In `supabase/config.toml` set `[auth.email] enable_confirmations = false` and confirm `[db.seed] sql_paths` includes `./seed.sql`.

- [ ] **Step 2: Add npm scripts**
```json
"dev": "next dev",
"typecheck": "tsc --noEmit",
"db:start": "supabase start",
"db:stop": "supabase stop",
"db:status": "supabase status",
"db:reset": "supabase db reset",
"db:test": "supabase test db",
"test": "playwright test",
"test:api": "playwright test --project=api",
"test:e2e": "playwright test --project=e2e"
```

- [ ] **Step 3: First start (pulls Docker images, several GB, onto E:)**
Run: `npm run db:start`
Expected: prints API URL `http://127.0.0.1:54321`, DB URL `postgresql://postgres:postgres@127.0.0.1:54322/postgres`, and the anon/publishable key.

- [ ] **Step 4: Download Playwright's browser**
Run: `npx playwright install chromium`
Expected: completes; this writes outside the project folder, which is why it happens now.

### Task S3: Shared instructions, permissions, docs

**Owner:** orchestrator (pre-run) · **Depends on:** S2

**Files:**
- Create: `CLAUDE.md` (Appendix A, verbatim), `.claude/settings.json` (Appendix B), `docs/tasks.md` (Appendix C, every task in this plan), `docs/decisions.md` (header + S1 versions), `README.md` (setup steps only; the full README is Task R1), `.env.example`

- [ ] **Step 1: Write the files above.** `.env.example`:
```
# Local Supabase values: run `npm run db:status` and copy them in. Save as .env.local.
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon or publishable key from db:status>
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
NEXT_PUBLIC_DEMO_EMAIL=demo@teamfinder.dev
NEXT_PUBLIC_DEMO_PASSWORD=demo-password
```
- [ ] **Step 2: Confirm `.gitignore` ignores** `.env*.local`, `node_modules`, `.next`, `test-results`, `playwright-report`, `supabase/.temp`.
- [ ] **Step 3: Check the permissions file loads.** Run `/permissions` in Claude Code; expected: the allow and deny lists from Appendix B appear with no syntax errors.

### Task S4: Initial commit on main

**Owner:** orchestrator (pre-run, with the owner's go-ahead) · **Depends on:** S3

- [ ] **Step 1: Commit**
```bash
git add -A
git commit -m "chore: scaffold Next.js + Supabase project, design, plan, agent setup"
```
Expected: `git log --oneline` shows one commit on `main`.

### Task S5: Owner start-up checklist

**Owner:** the owner, with pane 1 · **Depends on:** S4

- [ ] Install CodeRabbit (`/plugin install coderabbit`) and log in once with `/coderabbit:code-review`.
- [ ] Restart pane 1 (`/exit`, then `claude`) so it loads `.claude/settings.json`.
- [ ] Pane 1: "Create the teamfinder channel with channel_create, then wait."
- [ ] Panes 2, 3, 4: run `claude` and paste the matching prompt from Appendix D. Pane 5: `npm run dev`.
- [ ] Smoke test: pane 1 runs `a2a_discover`, then `send_message` to each worker: "reply 'ready' in the teamfinder channel". All three reply. Any permission prompt that appears now gets added to the allow-list before the run.
- [ ] Pane 1: paste the orchestrator prompt from Appendix D. The run starts.

---

# Part 2: The autonomous run

Per-feature flow (spec §8): **X.1 backend contract + migration + seed** → in parallel **X.2 tests: API tests**, **X.3 backend: server code + routes**, **X.4 frontend: pages**, **X.5 tests: end-to-end tests** → the feature is done when all its tasks are committed. The next feature starts only then.

The first task of the run is the tests worker's `git switch -c build/teamfinder`.

## Feature 0: Foundation

### Task F0.1: Server core, auth helper, base schema and seed

**Owner:** backend · **Depends on:** S5

**Files:**
- Create: `src/server/db.ts`, `src/server/auth.ts`, `src/server/http.ts`, `src/server/validate.ts`, `src/shared/api/core.ts`, `src/app/api/health/route.ts`, `src/app/api/me/route.ts` (returns `{ user }` only until F1), `src/proxy.ts` (Next.js 16's name for middleware), `.env.local`, `supabase/migrations/<ts>_base.sql`
- Modify: `supabase/seed.sql`

**Interfaces:**
- Produces:
```ts
// src/shared/api/core.ts
export type ErrorCode =
  | 'unauthorized' | 'forbidden' | 'not_found' | 'invalid' | 'read_only'   // 401, 403, 404, 400, 403
  | 'team_full' | 'role_filled' | 'already_on_team' | 'duplicate_pending'
  | 'not_attending' | 'not_pending' | 'on_team_for_hackathon'              // all 409
export type ApiErrorBody = { error: { code: ErrorCode; message: string } }

// src/server/http.ts
export class ApiError extends Error { constructor(public code: ErrorCode, message: string) }
export function route<T>(handler: (req: Request, ctx: { params: Promise<Record<string,string>> }) => Promise<T>):
  (req: Request, ctx: …) => Promise<Response>   // 200 JSON (201 for POST that creates; 204 for null), ApiError → status + ApiErrorBody, anything else → 500 with code 'invalid' hidden message logged

// src/server/auth.ts
export type AuthUser = { id: string; email: string }
export async function getCurrentUser(req?: Request): Promise<AuthUser | null>
  // 1) `Authorization: Bearer <access token>` header if present, 2) else the @supabase/ssr cookie session; verified with supabase.auth.getUser()
export async function requireUser(req?: Request): Promise<AuthUser>   // throws ApiError('unauthorized')

// src/server/db.ts
export const sql: postgres.Sql   // one instance reused across hot reloads (stored on globalThis in dev)

// src/server/validate.ts
export function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T>   // throws ApiError('invalid', first issue message)
```
- Routes: `GET /api/health` → `{ ok: true }` (no auth). `GET /api/me` → `{ user: AuthUser }`, 401 signed out.
- Base tables (migration): `roles(id smallint identity pk, name text unique)`, `skills(id smallint identity pk, name text unique, role_id → roles)`, `hackathons(id uuid pk default gen_random_uuid(), name, starts_on date, ends_on date, location text, url text null, max_team_size smallint check between 2 and 8 default 4)`.
- Seed: roles Frontend, Backend, Mobile, Design, Data/ML, DevOps; 6 to 8 skills each (Backend includes Node, Python, Postgres, Go, Java; Frontend includes React, TypeScript, CSS, Vue; Design includes Figma, UX Research). 6 hackathons with real-sounding names, upcoming dates, `max_team_size` 4 (one with 5), one named "Hack Western".

- [ ] **Step 1:** Write `.env.local` from `npm run db:status` using the `.env.example` keys.
- [ ] **Step 2:** Write the migration and seed. Run `npm run db:reset`. Expected: completes; `select count(*) from hackathons` = 6.
- [ ] **Step 3:** Implement the files above. Bearer support exists so API tests can authenticate without cookies (log in `decisions`).
- [ ] **Step 4:** Run `npm run typecheck`. Expected: no errors. Report files changed.

### Task F0.2: Playwright setup and test helpers

**Owner:** tests · **Depends on:** S5 (parallel with F0.1)

**Files:**
- Create: `playwright.config.ts`, `tests/helpers/users.ts`, `tests/helpers/api.ts`, `tests/api/health.spec.ts`

**Interfaces:**
- Consumes: `ApiErrorBody`, `ErrorCode` from `src/shared/api/core.ts`; env from `.env.local`.
- Produces:
```ts
// playwright.config.ts: projects 'api' (testDir tests/api) and 'e2e' (testDir tests/e2e, chromium);
// baseURL http://localhost:3000; webServer { command: 'npm run dev', url, reuseExistingServer: true }; workers 4; loads .env.local
// tests/helpers/users.ts
export type TestUser = { id: string; email: string; password: string; token: string; displayName: string }
export async function createTestUser(name?: string): Promise<TestUser>   // signUp with anon key, unique email t-<uuid>@test.local
// tests/helpers/api.ts
export async function api(user: TestUser | null): Promise<APIRequestContext>   // sets Authorization: Bearer
export async function expectError(res: APIResponse, status: number, code: ErrorCode): Promise<void>
export async function signInUI(page: Page, user: TestUser): Promise<void>
```

- [ ] **Step 1:** Write `tests/api/health.spec.ts`: `health is public` (200 `{ ok: true }`), `me requires sign-in` (`expectError(…, 401, 'unauthorized')`), `me returns the bearer user` (200, `user.id === testUser.id`).
- [ ] **Step 2:** Run `npm run test:api`. Expected: FAIL until F0.1 lands, then PASS.
- [ ] **Step 3: Commit** (after both F0 tasks pass): `git switch -c build/teamfinder` first if not done; `git add` the F0.1 and F0.2 files; `git commit -m "feat: server core, auth helper, base schema, test harness"`.

---

## Feature 1: Sign-in and profiles

### Task F1.1: Profiles contract, migration, seed users

**Owner:** backend · **Depends on:** F0 committed

**Files:**
- Create: `src/shared/api/profiles.ts`, `supabase/migrations/<ts>_profiles.sql`
- Modify: `supabase/seed.sql`

**Interfaces:**
- Produces:
```ts
export type Role = { id: number; name: string }
export type Skill = { id: number; name: string; roleId: number; roleName: string }
export type Profile = { id: string; displayName: string; school: string | null; githubUrl: string | null;
  portfolioUrl: string | null; bio: string | null; skills: Skill[] }
export type ProfileInput = { displayName: string; school?: string | null; githubUrl?: string | null;
  portfolioUrl?: string | null; bio?: string | null; skillIds: number[] }
export type Me = { user: { id: string; email: string }; profile: Profile | null }
// GET /api/me → Me · PUT /api/profile ProfileInput → Profile · GET /api/profiles/:id → Profile (signed-in)
// GET /api/skills → Skill[] · GET /api/roles → Role[]
// server reads: getMe(user: AuthUser): Promise<Me> · getProfile(id: string): Promise<Profile | null>
//               listSkills(): Promise<Skill[]> · listRoles(): Promise<Role[]>
```
- Validation (values for F1.2 and F1.3): `displayName` trimmed 1–60; `school` ≤ 100; URLs must be `http(s)://`, ≤ 300; `bio` ≤ 500; `skillIds` unique, ≤ 20, all existing.
- Tables: `profiles(id uuid pk → auth.users on delete cascade, display_name, school, github_url, portfolio_url, bio, created_at)`, `profile_skills(profile_id, skill_id, pk both)`.
- Seed: 18 students in `auth.users` + `auth.identities` (password `demo-password`, emails `<first>@demo.teamfinder.dev`), plus `demo@teamfinder.dev`, each with a profile and 2–6 skills. Include Amira (Node, Postgres, Docker) and Ben (Python).

- [ ] **Step 1:** Write the contract, migration and seed. Run `npm run db:reset` and `npm run typecheck`. Expected: both succeed; `select count(*) from profiles` = 19. Report files.
- [ ] **Step 2: Commit** (tests worker): `git add` the listed files; `git commit -m "feat(db): profiles schema and seed users"`.

### Task F1.2: Profile API tests

**Owner:** tests · **Depends on:** F1.1 · **Files:** Create `tests/api/profiles.spec.ts`

- [ ] **Step 1: Write tests**
  - `new user has no profile`: `GET /api/me` → `profile === null`.
  - `save and read profile`: `PUT /api/profile` with two Backend skill ids → 200; `GET /api/me` shows them; `GET /api/profiles/:id` from another user shows the same.
  - `profile validation`: empty displayName, `githubUrl: 'javascript:alert(1)'`, unknown skill id, 21 skills → each `expectError(400, 'invalid')`.
  - `profiles need sign-in`: `PUT /api/profile` and `GET /api/profiles/:id` signed out → 401.
  - `skills list grouped by role`: `GET /api/skills` includes `{ name: 'Postgres', roleName: 'Backend' }`.
- [ ] **Step 2:** Run `npm run test:api -- profiles`. Expected: FAIL (routes missing) until F1.3.

### Task F1.3: Profile server code and routes

**Owner:** backend · **Depends on:** F1.1 · **Files:** Create `src/server/profiles.ts`, `src/app/api/profile/route.ts`, `src/app/api/profiles/[id]/route.ts`, `src/app/api/skills/route.ts`, `src/app/api/roles/route.ts`; Modify `src/app/api/me/route.ts`

- [ ] **Step 1:** Implement the contract's functions and routes. `PUT /api/profile` upserts the caller's own profile and replaces their skills in one transaction.
- [ ] **Step 2:** Run `npm run test:api -- profiles`. Expected: PASS. Report files.
- [ ] **Step 3: Commit** (tests worker): F1.2 + F1.3 files; `git commit -m "feat: profile API"`.

### Task F1.4: Sign-in and profile pages

**Owner:** frontend · **Depends on:** F1.1

**Files:** Create `src/lib/supabase-browser.ts`, `src/app/signin/page.tsx`, `src/app/signup/page.tsx`, `src/app/profile/edit/page.tsx`, `src/app/u/[id]/page.tsx`, `src/components/NavBar.tsx`, `src/components/SkillPicker.tsx`, `src/components/DemoSignInButton.tsx`; Modify `src/app/layout.tsx`, `src/app/page.tsx`

- Sign-up and sign-in use the browser client (`signUp`, `signInWithPassword`). After sign-up, go to `/profile/edit`. After sign-in, go to `/hackathons` (exists from F2; until then `/`).
- **Try as demo user** signs in with `NEXT_PUBLIC_DEMO_EMAIL` / `NEXT_PUBLIC_DEMO_PASSWORD`.
- Signed-in-only pages call `getCurrentUser()` from `src/server/auth.ts` in the Server Component and `redirect('/signin')` when it's null.
- `SkillPicker`: search-as-you-type over `listSkills()`, chips grouped by role.
- Use these test ids: `signin-email`, `signin-password`, `signin-submit`, `signup-submit`, `demo-signin`, `profile-display-name`, `profile-save`, `skill-search`, `nav-signout`.

- [ ] **Step 1:** Build the pages. Run `npm run typecheck`. Expected: no errors; pages render at `/signin`, `/signup`. Report files.

### Task F1.5: Sign-in and profile end-to-end tests

**Owner:** tests · **Depends on:** F1.1 (write now), F1.3 + F1.4 (to pass) · **Files:** Create `tests/e2e/profiles.spec.ts`

- [ ] **Step 1: Write tests:** `sign up and build a profile` (sign up → lands on `/profile/edit` → pick Postgres via `skill-search` → save → `/u/<id>` shows "Postgres"); `demo user sign-in` (`demo-signin` → nav shows the demo name); `signed-out redirects` (visiting `/profile/edit`, `/teams/new`, `/inbox`, `/chat` lands on `/signin`; add the last three paths to this test in the features that create them).
- [ ] **Step 2:** Run `npm run test:e2e -- profiles`. Expected: PASS once F1.3 and F1.4 are in.
- [ ] **Step 3: Commit:** F1.4 + F1.5 files; `git commit -m "feat: sign-in and profile pages"`.

---

## Feature 2: Hackathons and attendance

### Task F2.1: Hackathons contract and migration

**Owner:** backend · **Depends on:** F1 committed · **Files:** Create `src/shared/api/hackathons.ts`, `supabase/migrations/<ts>_attendance.sql`; Modify `supabase/seed.sql`

**Interfaces:**
```ts
export type Hackathon = { id: string; name: string; startsOn: string; endsOn: string; location: string;
  url: string | null; maxTeamSize: number; attendeeCount: number; attending: boolean }
export type HackathonDetail = Hackathon & { attendees: { id: string; displayName: string; onTeam: boolean }[] }
// GET /api/hackathons → Hackathon[] (ordered by startsOn) · GET /api/hackathons/:id → HackathonDetail
// POST /api/hackathons/:id/attendance → Hackathon · DELETE /api/hackathons/:id/attendance → Hackathon
// server reads: listHackathons(viewerId: string) · getHackathon(id: string, viewerId: string)
```
- Rules: attending twice is a no-op (200). Leaving while on a team for that hackathon → 409 `on_team_for_hackathon`. Leaving cancels the caller's pending requests and invites for that hackathon (from F3 on; F3.3 adds this).
- Table: `attendance(profile_id, hackathon_id, created_at, pk both)`. `onTeam` is `false` until F3. Seed: every seeded student attends 1–3 hackathons; at least 12 attend Hack Western.

- [ ] **Step 1:** Write the contract, migration and seed; `npm run db:reset`; `npm run typecheck`. Report files.
- [ ] **Step 2: Commit:** `git commit -m "feat(db): attendance"`.

### Task F2.2: Hackathon API tests

**Owner:** tests · **Depends on:** F2.1 · **Files:** Create `tests/api/hackathons.spec.ts`

- [ ] **Step 1: Write tests:** `list shows six hackathons with attending=false for a new user`; `attend and leave` (POST → `attending: true`, `attendeeCount` +1; POST again → still +1; DELETE → back); `unknown hackathon` → 404 `not_found`; `attendance needs sign-in` → 401.
- [ ] **Step 2:** Run `npm run test:api -- hackathons`. Expected: FAIL until F2.3.

### Task F2.3: Hackathon server code and routes

**Owner:** backend · **Depends on:** F2.1 · **Files:** Create `src/server/hackathons.ts`, `src/app/api/hackathons/route.ts`, `src/app/api/hackathons/[id]/route.ts`, `src/app/api/hackathons/[id]/attendance/route.ts`

- [ ] **Step 1:** Implement. Run `npm run test:api -- hackathons`. Expected: PASS. Report files.
- [ ] **Step 2: Commit:** F2.2 + F2.3; `git commit -m "feat: hackathon API"`.

### Task F2.4: Hackathon pages

**Owner:** frontend · **Depends on:** F2.1 · **Files:** Create `src/app/hackathons/page.tsx`, `src/app/hackathons/[id]/page.tsx`, `src/components/AttendButton.tsx`

- List with dates, location, attendee count and an attend toggle. The detail page shows attendees, with a "Teams" section added in F3. Test ids: `hackathon-card`, `attend-toggle`, `attendee-count`.

- [ ] **Step 1:** Build. `npm run typecheck`. Report files.

### Task F2.5: Hackathon end-to-end test

**Owner:** tests · **Depends on:** F2.1; passes after F2.3 + F2.4 · **Files:** Create `tests/e2e/hackathons.spec.ts`

- [ ] **Step 1:** `mark attending`: sign in → `/hackathons` → toggle on Hack Western → count goes up by 1 → reload → still attending.
- [ ] **Step 2:** Run; PASS. **Commit:** F2.4 + F2.5; `git commit -m "feat: hackathon pages"`.

---

## Feature 3: Teams, requests and invites

### Task F3.1: Teams contract, migration, seed

**Owner:** backend · **Depends on:** F2 committed · **Files:** Create `src/shared/api/teams.ts`, `supabase/migrations/<ts>_teams.sql`; Modify `supabase/seed.sql`

**Interfaces:**
```ts
export type Direction = 'request' | 'invite'
export type JoinStatus = 'pending' | 'accepted' | 'declined' | 'cancelled'
export type OpenRole = { id: string; roleId: number; roleName: string }          // one row per needed slot
export type TeamMember = { profileId: string; displayName: string; roleId: number; roleName: string; isOwner: boolean }
export type TeamSummary = { id: string; hackathonId: string; hackathonName: string; name: string; ownerId: string;
  memberCount: number; maxTeamSize: number; openRoles: OpenRole[] }
export type JoinRequest = { id: string; teamId: string; teamName: string; hackathonId: string; candidateId: string;
  candidateName: string; roleId: number; roleName: string; direction: Direction; status: JoinStatus; createdAt: string }
export type Team = TeamSummary & { description: string; members: TeamMember[];
  viewer: { isOwner: boolean; isMember: boolean; pending: JoinRequest | null } }
export type TeamInput = { hackathonId: string; name: string; description: string; ownerRoleId: number; openRoleIds: number[] }
export type TeamUpdate = { name?: string; description?: string; openRoleIds?: number[] }
export type Inbox = { incoming: JoinRequest[]; outgoing: JoinRequest[] }        // incoming = waiting on my decision
// POST   /api/teams                      TeamInput → Team (201)
// GET    /api/teams/:id                  → Team
// PATCH  /api/teams/:id                  TeamUpdate → Team            (owner)
// DELETE /api/teams/:id                  → 204                        (owner; cancels pending)
// GET    /api/hackathons/:id/teams       → TeamSummary[]
// POST   /api/teams/:id/requests         { roleId } → JoinRequest (201)
// POST   /api/teams/:id/invites          { candidateId, roleId } → JoinRequest (201)   (owner)
// POST   /api/join-requests/:id/accept | decline | cancel → JoinRequest
// POST   /api/teams/:id/leave            → 204                        (member, not owner)
// GET    /api/inbox                      → Inbox
// server reads: getTeam(id, viewerId) · listTeamsForHackathon(hackathonId) · getInbox(viewerId)
```
- Tables: `teams(id uuid, hackathon_id, owner_id, name 1–60, description ≤ 1000, created_at)`; `team_open_roles(id uuid, team_id, role_id)`; `team_members(team_id, profile_id, role_id, hackathon_id, joined_at, pk(team_id, profile_id), unique(profile_id, hackathon_id))`; `join_requests(id uuid, team_id, candidate_id, role_id, direction, status, created_at, decided_at)` with a partial unique index on `(team_id, candidate_id) where status = 'pending'`.
- Seed: 4 teams at Hack Western and 2 elsewhere. The demo user owns one team at Hack Western with 2 open roles, has 2 pending incoming requests and 1 pending invite received from another team.

- [ ] **Step 1:** Write the contract, migration and seed; `npm run db:reset`; `npm run typecheck`. Report files.
- [ ] **Step 2: Commit:** `git commit -m "feat(db): teams, members, join requests"`.

### Task F3.2: Team API tests

**Owner:** tests · **Depends on:** F3.1 · **Files:** Create `tests/api/teams.spec.ts`, `tests/helpers/teams.ts` (`makeTeam(owner, { hackathon, openRoles, ownerRole }) → Team`, `attend(user, hackathonId)`)

- [ ] **Step 1: Write tests** (each its own `test`):
  - `create team`: owner attending → 201; owner is a member; open roles listed. Not attending → 409 `not_attending`. Already on a team at that hackathon → 409 `on_team_for_hackathon`. Open roles + 1 > max size → 400 `invalid`.
  - `request and accept`: candidate requests Backend → 201 pending; owner accepts → member with role Backend, open role gone, status accepted.
  - `only the right side decides`: candidate can't accept own request (403); owner can't accept an invite they sent (403); a stranger can't decline (403); owner can cancel their own invite; candidate can cancel their own request.
  - `one team per hackathon`: candidate with pending requests to teams A and B at the same hackathon; A accepts → B's request becomes `cancelled`; B accepting it → 409 `not_pending`.
  - `full team`: team at size limit; accepting → 409 `team_full`.
  - `duplicate pending`: second request to the same team → 409 `duplicate_pending`.
  - `accept race`: team with 1 free slot, two pending requests, both accepted concurrently with `Promise.all` → exactly one 200, one 409 (`team_full` or `role_filled`).
  - `accept race across teams` (Review Focus 1): candidate has pending requests at teams A and B (same hackathon); both owners accept concurrently → exactly one 200, the other 409 `already_on_team` or `not_pending`; never 500.
  - `accept after role removed` (Review Focus 4): pending request for Backend; owner PATCHes open roles without Backend; accept → 409 `role_filled`.
  - `leave reopens role`: member leaves → 204; their role is open again; owner leave → 403.
  - `leaving hackathon cancels pending`: candidate with a pending request leaves the hackathon → request `cancelled`.
  - `delete team`: owner DELETE → 204; pending requests to it become `cancelled`; a member who isn't the owner → 403.
  - `inbox`: owner's incoming has the request; candidate's outgoing has it.
  - `teams need sign-in`: POST `/api/teams` signed out → 401.
- [ ] **Step 2:** Run `npm run test:api -- teams`. Expected: FAIL until F3.3.

### Task F3.3: Team server code and routes

**Owner:** backend · **Depends on:** F3.1 · **Files:** Create `src/server/teams.ts`, `src/server/joinRequests.ts`, route files for every path in F3.1; Modify `src/server/hackathons.ts` (leaving cancels pending; `onTeam`)

- Accept is one `sql.begin` transaction, in this order:
```
lock the request row FOR UPDATE; must be pending (else not_pending)
check actor: request → team owner; invite → candidate (else forbidden)
lock the team row FOR UPDATE
member count < max_team_size (else team_full)
an open-role row for request.role_id exists (else role_filled); delete one such row
insert team_members (unique (profile_id, hackathon_id) violation → already_on_team)
mark request accepted, decided_at = now()
cancel the candidate's other pending join_requests at this hackathon
```
- PATCH `openRoleIds` replaces the open-role rows; members + open roles must be ≤ max size (else `invalid`).

- [ ] **Step 1:** Implement. Run `npm run test:api -- teams`. Expected: PASS. Report files.
- [ ] **Step 2: Commit:** F3.2 + F3.3; `git commit -m "feat: teams, requests, invites API"`.

### Task F3.4: Team pages and inbox

**Owner:** frontend · **Depends on:** F3.1 · **Files:** Create `src/app/teams/new/page.tsx`, `src/app/teams/[id]/page.tsx`, `src/app/inbox/page.tsx`, `src/components/TeamCard.tsx`, `src/components/RequestRow.tsx`, `src/components/RoleSelect.tsx`; Modify `src/app/hackathons/[id]/page.tsx` (Teams section), `src/components/NavBar.tsx` (Inbox link with pending count)

- Team page: members, open roles, "Request to join as <role>" for an eligible viewer, and for the owner a panel of incoming requests with Accept/Decline. Show server error messages inline (e.g. "Team is full").
- Test ids: `team-name`, `team-create`, `open-role`, `request-join`, `request-accept`, `request-decline`, `inbox-item`, `team-member`.

- [ ] **Step 1:** Build. `npm run typecheck`. Report files.

### Task F3.5: Team end-to-end tests

**Owner:** tests · **Depends on:** F3.1; passes after F3.3 + F3.4 · **Files:** Create `tests/e2e/teams.spec.ts`; Modify `tests/e2e/profiles.spec.ts` (add `/teams/new`, `/inbox` to `signed-out redirects`)

- [ ] **Step 1:** `owner accepts a request`: two browser contexts. The owner creates a team needing Backend; the candidate (attending) requests to join; the owner sees it in `/inbox`, accepts; the candidate's team page lists them as a member and Backend is no longer open.
- [ ] **Step 2:** Run; PASS. **Commit:** F3.4 + F3.5; `git commit -m "feat: team pages and inbox"`.

---

## Feature 4: Teammate matching

### Task F4.1: Matching contract

**Owner:** backend · **Depends on:** F3 committed · **Files:** Create `src/shared/api/matching.ts`

**Interfaces:**
```ts
export type Suggestion = { profileId: string; displayName: string; school: string | null;
  coveredRoles: { roleId: number; roleName: string; skills: string[] }[];
  matchingSkillCount: number; totalSkillCount: number; pending: Direction | null }
// GET /api/teams/:id/suggestions → Suggestion[]   (owner only; others 403)
// server read: suggestTeammates(teamId: string, viewerId: string): Promise<Suggestion[]>
```
- Candidates: attending the team's hackathon, on no team there, not the owner, covering at least one open role. `pending` shows an existing pending request or invite with this team. Order: `coveredRoles.length` desc, `matchingSkillCount` desc, `totalSkillCount` desc, `displayName` asc.

- [ ] **Step 1:** Write the contract; `npm run typecheck`. Report. **Commit:** `git commit -m "feat: matching contract"`.

### Task F4.2: Matching API tests

**Owner:** tests · **Depends on:** F4.1 · **Files:** Create `tests/api/matching.spec.ts`

- [ ] **Step 1: Write tests** (compare order among this test's own users only, since other users share the hackathon):
  - `ranks by roles covered, then matching skills, then total`: team needs Backend + Frontend. U1 = Node + React (2 roles); U2 = Node, Postgres, Go (1 role, 3 matching); U3 = Python, Figma, UX Research (1 role, 1 matching, 3 total); U4 = Python (1 role, 1 matching, 1 total) → order U1, U2, U3, U4.
  - `the Amira/Ben case`: Backend open; Amira = Node, Postgres, Docker; Ben = Python → Amira before Ben; Amira's `coveredRoles[0].skills` = `['Node','Postgres']`.
  - `excludes`: non-attendee, someone already on a team at that hackathon, the owner, and someone with only Design skills when Design isn't open → none appear.
  - `shows pending`: after the owner invites U1, U1's `pending` = `'invite'`.
  - `owner only`: a member who isn't the owner → 403; signed out → 401.
- [ ] **Step 2:** Run; FAIL until F4.3.

### Task F4.3: Matching query and route

**Owner:** backend · **Depends on:** F4.1 · **Files:** Create `src/server/matching.ts`, `src/app/api/teams/[id]/suggestions/route.ts`

One SQL query (shape below; the builder may restructure):
```sql
with open as (select distinct role_id from team_open_roles where team_id = $team),
cand as (select a.profile_id from attendance a
         where a.hackathon_id = $hackathon and a.profile_id <> $owner
           and not exists (select 1 from team_members m where m.profile_id = a.profile_id and m.hackathon_id = $hackathon)),
hits as (select ps.profile_id, s.role_id, r.name role_name, array_agg(s.name order by s.name) skills
         from profile_skills ps join skills s on s.id = ps.skill_id join roles r on r.id = s.role_id
         where ps.profile_id in (select profile_id from cand) and s.role_id in (select role_id from open)
         group by ps.profile_id, s.role_id, r.name)
select … count(distinct hits.role_id) covered, sum(cardinality(hits.skills)) matching,
       (select count(*) from profile_skills where profile_id = p.id) total
… order by covered desc, matching desc, total desc, p.display_name asc
```

- [ ] **Step 1:** Implement. Run `npm run test:api -- matching`. Expected: PASS. Report files.
- [ ] **Step 2: Commit:** F4.2 + F4.3; `git commit -m "feat: teammate matching"`.

### Task F4.4: Suggestions panel

**Owner:** frontend · **Depends on:** F4.1 · **Files:** Create `src/components/SuggestionList.tsx`; Modify `src/app/teams/[id]/page.tsx`

- Owner-only panel: `Amira K. · Covers Backend · Node, Postgres  [Invite]`. If the person covers several roles, Invite opens a role choice. A `pending` value shows "Invited" or "Requested" instead of the button. Test ids: `suggestion`, `suggestion-invite`, `suggestion-covers`.

- [ ] **Step 1:** Build. `npm run typecheck`. Report files.

### Task F4.5: Matching end-to-end test

**Owner:** tests · **Depends on:** F4.1; passes after F4.3 + F4.4 · **Files:** Create `tests/e2e/matching.spec.ts`

- [ ] **Step 1:** `invite from suggestions`: the owner's team needs Backend; Amira-like user attends; the owner sees them first with "Covers Backend · Node, Postgres", clicks Invite → row shows "Invited"; the candidate's `/inbox` shows the invite; accepting makes them a member.
- [ ] **Step 2:** Run; PASS. **Commit:** F4.4 + F4.5; `git commit -m "feat: suggestions panel"`.

---

## Feature 5: Real-time chat

### Task F5.1: Chat contract, migration, RLS, seed

**Owner:** backend · **Depends on:** F4 committed · **Files:** Create `src/shared/api/chat.ts`, `supabase/migrations/<ts>_chat.sql`; Modify `supabase/seed.sql`

**Interfaces:**
```ts
export type RoomKind = 'team' | 'direct'
export type RoomSummary = { id: string; kind: RoomKind; teamId: string; title: string; unreadCount: number;
  lastMessageAt: string | null; readOnly: boolean }
export type Message = { id: number; roomId: string; senderId: string; senderName: string; body: string; createdAt: string }
// GET  /api/rooms                                   → RoomSummary[]   (most recent activity first)
// GET  /api/rooms/:id/messages?before=<id>&limit=30 → Message[] newest first (no `before` = latest page)
// GET  /api/rooms/:id/messages?after=<id>           → Message[] oldest first (reconnect catch-up)
// POST /api/rooms/:id/messages { body }            → Message (201)
// POST /api/rooms/:id/read                          → 204 (last_read_at = now())
// POST /api/teams/:id/direct-room { candidateId? }  → { roomId: string }  (get-or-create; owner passes candidateId, candidate omits it)
// server reads: listRooms(viewerId) · getRoom(roomId, viewerId) → RoomSummary & { participants: { id, displayName }[] }
// Realtime topic for a room: `room:${roomId}` (private channel)
```
- Tables: `chat_rooms(id uuid, kind, team_id, candidate_id null, created_at)` with unique `(team_id) where kind='team'` and unique `(team_id, candidate_id) where kind='direct'`; `messages(id bigint identity pk, room_id, sender_id, body text check length 1–2000, created_at default now())` indexed `(room_id, id)`; `room_reads(room_id, profile_id, last_read_at, pk both)`. Backfill a team room for every existing team.
- Participants: team room = current `team_members`; direct room = team owner + candidate, only while a `join_requests` row exists between them (any status). Read-only: direct room whose latest join request is `declined` and the candidate isn't a member.
- RLS: enable on `chat_rooms`, `messages`, `room_reads`. `security definer` function `is_room_participant(room uuid) returns boolean` using `auth.uid()`. SELECT policy on `messages` and `chat_rooms` = participant. No INSERT/UPDATE/DELETE policies (writes go through the server connection). `alter publication supabase_realtime add table messages`.
- Realtime Authorization: policies on `realtime.messages` allowing SELECT and INSERT (for broadcast and presence) when `realtime.topic() = 'room:' || id` and `is_room_participant(id)`.
- Seed: the demo team's room has 12 messages over two days; the demo user has a direct room with a candidate who requested to join, with 4 messages.

- [ ] **Step 1:** Write; `npm run db:reset`; `npm run typecheck`. Report files.
- [ ] **Step 2: Commit:** `git commit -m "feat(db): chat rooms, messages, RLS, realtime policies"`.

### Task F5.2: Chat API and SQL tests

**Owner:** tests · **Depends on:** F5.1 · **Files:** Create `tests/api/chat.spec.ts`, `supabase/tests/chat_rls.test.sql`

- [ ] **Step 1: Write API tests:**
  - `team room on create`: a new team's owner sees one `team` room in `/api/rooms`.
  - `members only`: a non-member posting → 403 `forbidden`; reading messages → 403.
  - `direct room needs a request`: owner opening a direct room with a stranger → 403; after the candidate requests → 200 `{ roomId }`; the same call again returns the same id.
  - `declined is read-only`: owner declines → candidate posting → 403 `read_only`; messages still readable.
  - `stays after joining`: candidate accepted → direct room still listed and postable.
  - `leaver loses access`: member leaves → reading team room → 403.
  - `pagination`: post 35 → latest page 30 newest first; `before=<oldest id>` → remaining 5; `after=<id of #33>` → #34, #35 oldest first.
  - `unread counts`: B posts 3 → A's `unreadCount` 3; A POST `/read` → 0.
  - `message body validation` (Review Focus 3): `'   '` → 400 `invalid`; 2001 characters → 400; `'ship it 🚀'` round-trips unchanged.
- [ ] **Step 2: Write pgTAP tests** (`supabase/tests/chat_rls.test.sql`): set `request.jwt.claims` to each role; a participant can select the room's messages; a non-participant selects 0 rows; a third party can't see a direct room; a former member selects 0 rows; `realtime.messages` policy allows topic `room:<id>` only for participants.
- [ ] **Step 3:** Run `npm run test:api -- chat` and `npm run db:test`. Expected: API FAIL until F5.3; pgTAP PASS (RLS is in F5.1).

### Task F5.3: Chat server code and routes

**Owner:** backend · **Depends on:** F5.1 · **Files:** Create `src/server/chat.ts`, route files for every chat path; Modify `src/server/teams.ts` (createTeam also creates the team room, in the same transaction)

- Posting trims the body and checks participant and read-only status before inserting.

- [ ] **Step 1:** Implement. Run `npm run test:api -- chat`. Expected: PASS. Report files.
- [ ] **Step 2: Commit:** F5.2 + F5.3; `git commit -m "feat: chat API"`.

### Task F5.4: Chat screen

**Owner:** frontend · **Depends on:** F5.1 · **Files:** Create `src/app/chat/page.tsx`, `src/app/chat/[roomId]/page.tsx`, `src/components/chat/RoomList.tsx`, `src/components/chat/MessageList.tsx`, `src/components/chat/Composer.tsx`, `src/components/chat/useRoomChannel.ts`; Modify `src/app/teams/[id]/page.tsx` and `src/components/RequestRow.tsx` ("Message owner" / "Message candidate" buttons → direct-room call → `/chat/<id>`), `src/components/NavBar.tsx` (Chat link with total unread)

**Interfaces:**
```ts
// useRoomChannel(roomId: string, me: { id: string; name: string }) →
//   { messages: Message[]; online: { id: string; name: string }[]; typing: string[];
//     sendTyping(): void; loadOlder(): Promise<void>; hasOlder: boolean }
```
- One private channel `room:<id>` (`{ config: { private: true } }`) carrying `postgres_changes` (INSERT on `messages`, filter `room_id=eq.<id>`), `broadcast` event `typing`, and `presence`. Realtime rows are snake_case and lack `senderName`: map them using the room's participants.
- On every `SUBSCRIBED` after the first, fetch `?after=<last id>` and merge by id (no duplicates).
- Typing: send at most once per 2 s while typing; hide a name 3 s after their last typing event.
- Sending: POST, then rely on the Realtime echo (dedupe by id). Mark read on open and on new messages while visible.
- Mockup from the spec: room list on the left with unread counts; messages, online line, typing line and composer on the right.
- Test ids: `room-item`, `room-unread`, `message`, `composer-input`, `composer-send`, `online-list`, `typing-indicator`, `load-older`.

- [ ] **Step 1:** Build. `npm run typecheck`. Report files.

### Task F5.5: Chat end-to-end tests

**Owner:** tests · **Depends on:** F5.1; passes after F5.3 + F5.4 · **Files:** Create `tests/e2e/chat.spec.ts`; Modify `tests/e2e/profiles.spec.ts` (add `/chat` to `signed-out redirects`)

- [ ] **Step 1: Write tests** (two browser contexts, A and B on the same team):
  - `live message`: B sends "hello" → appears for A within 5 s, no reload.
  - `typing and presence`: B types → A sees "B is typing…"; both online → A's `online-list` includes B; B closes the page → B disappears within 15 s.
  - `unread badge`: A on another page; B sends 2 → A's `room-unread` shows 2; A opens the room → badge gone.
  - `history on scroll`: seed 40 messages through the API → 30 shown; `load-older` → 40.
  - `catch-up after reconnect` (Review Focus 2): A `context.setOffline(true)`; B sends "while you were away"; A `setOffline(false)` → message appears exactly once within 10 s.
  - `candidate chats with owner before joining`: candidate requests, clicks "Message owner", sends → owner sees it in that direct room; candidate can't open the team room.
- [ ] **Step 2:** Run `npm run test:e2e -- chat`. PASS. **Commit:** F5.4 + F5.5; `git commit -m "feat: real-time chat"`.

---

## Wrap-up and final phase

### Task R1: README

**Owner:** orchestrator · **Depends on:** F5 committed · **Files:** Modify `README.md`, `docs/decisions.md`

- [ ] **Step 1:** Write the README sections: what the app does; screenshots placeholder list; architecture (the two-paths diagram from the spec, plain language); security model (`requireUser`, transactions and `FOR UPDATE`, RLS for chat, which tests prove what); matching algorithm; how real-time chat works; setup (Docker, `npm install`, `npm run db:start`, copy `.env.example` → `.env.local`, `npm run db:reset`, `npm run dev`, demo login); running tests; hosting note (connection pooler). Tidy `docs/decisions.md` so each line has a reason.
- [ ] **Step 2: Commit** (tests worker): `git commit -m "docs: README and decisions"`.

### Task Q1: Full suite and CodeRabbit round 1

**Owner:** tests · **Depends on:** R1

- [ ] **Step 1:** Run `npm run typecheck`, `npm run db:test`, `npm run test`. Expected: all pass. If not, the failures go to the orchestrator as fix tasks before review.
- [ ] **Step 2:** Run `/coderabbit:code-review` (or `coderabbit review --agent --base main`). Post the findings in the channel, numbered, each with file and severity.

### Task Q2: Triage and fixes

**Owner:** orchestrator (triage), the file's owner (fix) · **Depends on:** Q1

- [ ] **Step 1:** For each finding, decide real or false positive. Log skipped ones in `docs/decisions.md` with the reason. Turn critical and major findings, and cheap minor ones, into tasks `Q2.<n>` in `docs/tasks.md` with an owner.
- [ ] **Step 2:** Owners fix. The tests worker re-runs the full suite and commits each fix (`fix: <finding>`).

### Task Q3: CodeRabbit round 2

**Owner:** tests → orchestrator · **Depends on:** Q2

- [ ] **Step 1:** Run the review again, then triage and fix as in Q2. This is the last round; anything left goes into the report as open.

### Task Z1: Stop and report

**Owner:** orchestrator · **Depends on:** Q3 (or Q1 if round 1 had nothing to fix)

- [ ] **Step 1:** `send_message` each worker: "All work is finished. Stop. Don't start any new work. Reply 'stopped'." Confirm all three replied in the channel.
- [ ] **Step 2:** Send a Claude Code push notification: "Team Finder build finished".
- [ ] **Step 3:** Final report in pane 1: what was built, test counts (API, e2e, pgTAP) and results, branch `build/teamfinder` and `git log --oneline main..build/teamfinder | wc -l` commits, CodeRabbit findings fixed/skipped/open, blocked tasks with reasons, decisions logged, how to run the app.

---

# Appendix A: `CLAUDE.md`

```markdown
# Team Finder

Hackathon team finder for students: profiles, hackathons, teams with requests and invites,
teammate matching, real-time chat. Portfolio piece. Design: docs/superpowers/specs/2026-11-25-teamfinder-design.md.
Plan: docs/superpowers/plans/2026-11-25-teamfinder.md. Task status: docs/tasks.md.

## Stack
Next.js (App Router, TypeScript) · Supabase local (Auth, Postgres, Realtime) · postgres.js · zod · Playwright · pgTAP.

## How the app is built (option B)
- All data goes through backend code in src/server/. Server Components call its read functions;
  the browser calls API routes in src/app/api/ for writes. Route handlers are thin: parse with zod,
  call src/server, return JSON.
- src/server connects straight to Postgres (postgres.js). That connection bypasses RLS, so every
  route and read function establishes the caller with requireUser()/getCurrentUser() first.
- Multi-step actions run in sql.begin transactions; lock rows with FOR UPDATE before checking limits.
- The browser talks to Supabase only for sign-in and for receiving chat via Realtime. RLS on chat
  tables and Realtime Authorization policies guard that path.
- Errors: { error: { code, message } } with codes from src/shared/api/core.ts.
- Each feature starts with a contract in src/shared/api/<feature>.ts. Build against it; change it only
  through the backend worker.

## Roles and owned files
| Role | Pane | Owns |
|---|---|---|
| orchestrator | 1 | CLAUDE.md, README.md, .env.example, package.json + lockfile, tsconfig.json, next.config.*, .claude/settings.json, docs/** |
| frontend | 2 | src/app/** except src/app/api/, src/components/, src/lib/supabase-browser.ts, styles |
| backend | 3 | supabase/** except supabase/tests/, src/app/api/, src/server/, src/shared/api/, middleware.ts (or proxy.ts), .env.local |
| tests | 4 | tests/**, supabase/tests/, playwright.config.ts, every git command that changes the repo |
Pane 5 runs `npm run dev` (no Claude).

Edit only files your role owns. Read anything. Need a change elsewhere? Ask in the channel.

## Coordination
- Channel: `teamfinder`. Workers join with channel_join and register with a2a_set_skills.
- The orchestrator assigns tasks by ID with send_message. Mentions in the channel include the pane id;
  check droppedMentions.
- When a task is done, post in the channel: task ID, result, verification command output (one line),
  and the exact list of files you changed. Then check channel_unread and a2a_task_query before going idle.
- Only the orchestrator edits docs/tasks.md and docs/decisions.md. Report decisions in the channel
  and the orchestrator logs them.
- Only the orchestrator installs libraries. Ask in the channel.
- Features run one at a time: the next feature starts only when every task of the current one is committed.

## Autonomous run rules
- The owner is not available. Don't ask them anything. Decide reasonably; post the decision in the channel.
- Max 3 attempts per task, then the orchestrator marks it blocked with the reason; continue with tasks
  that don't depend on it.
- Never weaken, delete or skip a test to make it pass. Fix the code. The tests worker changes a test only
  if the test itself is wrong, and says so in the channel.
- Stuck? Post in the channel. Don't wait silently.
- Environment failure (Docker or Supabase down, disk full, installs failing for reasons outside the code):
  the orchestrator stops all workers and reports. Don't burn attempts on it.
- Git: only the tests worker. Branch build/teamfinder. Commit after each task whose tests pass, staging
  only that task's reported files (never git add -A / git add .). Never push, merge, rebase, reset --hard,
  clean, or switch to another branch.
- Don't run npm run build during the run (it conflicts with the dev server). Use npm run typecheck.
- Use the Bash tool for shell commands and the npm scripts in package.json.
- Final phase: full tests → CodeRabbit review vs main → triage (critical/major fixed, cheap minor fixed,
  false positives logged) → re-test, commit, review again. Max 2 rounds.
- Finish: orchestrator sends every worker "All work is finished. Stop. Don't start any new work.
  Reply 'stopped'.", confirms replies, sends a push notification, writes the final report.

## Coding rules
- TypeScript strict. No `any` in src/server or src/shared.
- SQL only through the `sql` tagged template (parameters are escaped). Never build SQL by string concatenation.
- Validate every request body and query parameter with zod.
- Server Components by default; "use client" only where needed (forms, chat).
- Keep files small and named after what they do. Add data-testid values listed in the plan.
- Explain non-obvious choices in one comment line; the owner is learning Next.js and Supabase.
```

# Appendix B: `.claude/settings.json`

```json
{
  "permissions": {
    "allow": [
      "Read(./**)",
      "Edit(./**)",
      "Bash(npm install)",
      "Bash(npm install:*)",
      "Bash(npm ci)",
      "Bash(npm run:*)",
      "Bash(npx playwright test:*)",
      "Bash(npx playwright show-report:*)",
      "Bash(npx tsc:*)",
      "Bash(npx supabase start)",
      "Bash(npx supabase stop)",
      "Bash(npx supabase status:*)",
      "Bash(npx supabase db reset)",
      "Bash(npx supabase test db:*)",
      "Bash(npx supabase migration new:*)",
      "Bash(npx supabase migration list:*)",
      "Bash(git status:*)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(git show:*)",
      "Bash(git branch)",
      "Bash(git branch --show-current)",
      "Bash(git add:*)",
      "Bash(git commit:*)",
      "Bash(git switch -c build/teamfinder)",
      "Bash(coderabbit review:*)",
      "Bash(coderabbit auth status)",
      "PowerShell(npm install)",
      "PowerShell(npm install *)",
      "PowerShell(npm ci)",
      "PowerShell(npm run *)",
      "PowerShell(npx playwright test *)",
      "PowerShell(npx tsc *)",
      "PowerShell(npx supabase status *)",
      "PowerShell(npx supabase test db *)",
      "PowerShell(npx supabase migration new *)",
      "PowerShell(git status *)",
      "PowerShell(git diff *)",
      "PowerShell(git log *)",
      "PowerShell(git show *)",
      "PowerShell(git add *)",
      "PowerShell(git commit *)",
      "PowerShell(coderabbit review *)",
      "Skill(coderabbit:code-review)",
      "Skill(coderabbit:code-review *)",
      "mcp__wmux__channel_*",
      "mcp__wmux__a2a_*",
      "mcp__wmux__send_message",
      "mcp__wmux__pane_list",
      "mcp__wmux__terminal_read"
    ],
    "deny": [
      "Bash(git push:*)",
      "Bash(git merge:*)",
      "Bash(git rebase:*)",
      "Bash(git reset --hard:*)",
      "Bash(git clean:*)",
      "Bash(git checkout:*)",
      "Bash(rm -rf:*)",
      "Bash(rm -r:*)",
      "Bash(npm install -g:*)",
      "Bash(npm install --global:*)",
      "Bash(npm i -g:*)",
      "Bash(npx supabase link:*)",
      "Bash(npx supabase db push:*)",
      "Bash(npx supabase stop --no-backup:*)",
      "Bash(docker volume rm:*)",
      "Bash(docker volume prune:*)",
      "Bash(docker system prune:*)",
      "Read(./.env)",
      "Edit(./.env)",
      "Read(./.env.production)",
      "Edit(./.env.production)",
      "Read(./.env.production.local)",
      "Edit(./.env.production.local)",
      "PowerShell(git push *)",
      "PowerShell(git merge *)",
      "PowerShell(git rebase *)",
      "PowerShell(git reset --hard *)",
      "PowerShell(git clean *)",
      "PowerShell(git checkout *)",
      "PowerShell(Remove-Item *)",
      "PowerShell(npm install -g *)",
      "PowerShell(npm install --global *)",
      "PowerShell(npm i -g *)",
      "PowerShell(npx supabase link *)",
      "PowerShell(npx supabase db push *)",
      "PowerShell(docker volume *)",
      "PowerShell(docker system prune *)",
      "mcp__wmux__terminal_send",
      "mcp__wmux__terminal_send_key"
    ]
  }
}
```

**What each rule does, in plain words**
- **`Read(./**)`, `Edit(./**)`**: read and change any file inside the project folder. Claude Code still asks before touching anything outside it, and since nobody will be there to say yes, `CLAUDE.md` tells agents not to try.
- **`npm install`, `npm ci`, `npm run …`**: install the project's libraries and run its scripts (dev server, tests, database start/reset, typecheck). Global installs (`-g`) are denied, so nothing lands outside the project.
- **`npx playwright test`, `npx tsc`, `npx supabase …` (start, stop, status, db reset, test db, migration new/list)**: the project's own tools. `npx` runs the copy installed in the project. Only these Supabase commands are allowed, and `link`, `db push` and `stop --no-backup` are denied, because those would touch a remote project or throw away the local database.
- **`git status/diff/log/show/branch/add/commit` and `git switch -c build/teamfinder`**: look at changes, stage, commit, and create the one build branch. `push`, `merge`, `rebase`, `reset --hard`, `clean` and `checkout` are denied, because they could publish code, rewrite history, or throw away work all sessions share. (Only the tests worker uses even the allowed ones; that rule is in `CLAUDE.md`.)
- **`coderabbit review`, `coderabbit auth status`, `Skill(coderabbit:code-review …)`**: run the final code review (as a command or through the plugin) and check you're still logged in.
- **`PowerShell(…)` rules**: on Windows, Claude can run commands through PowerShell as well as Bash, and Claude Code checks the two separately. So the main allow rules and every deny rule are repeated for PowerShell. `Remove-Item` (PowerShell's delete) is denied outright; agents change files with their edit tools instead.
- **wmux `channel_*`, `a2a_*`, `send_message`, `pane_list`, `terminal_read`**: let sessions talk to each other, find each other, and read (not type into) another pane.
- **Deny always wins**: Claude Code checks deny rules first, and no allow rule can override one.
- **`terminal_send` and `terminal_send_key` denied**: they type raw keys into another pane. The workflow uses `send_message` instead, so they aren't needed.
- **`rm -rf`, `rm -r` denied**: no deleting folders in bulk.
- **`docker volume rm/prune`, `docker system prune` denied**: the only allowed way to wipe the database is `supabase db reset`, which rebuilds it from the migrations and seed.
- **`.env`, `.env.production*` denied; `.env.local` allowed**: real secret keys would live in those files. `.env.local` holds only the local Supabase keys, which are the same on every computer, and the app can't run without it.

# Appendix C: `docs/tasks.md` format

```markdown
# Tasks

Status: todo · in progress · done · blocked. Only the orchestrator edits this file.

| ID | Task | Owner | Depends on | Status | Attempts | Commit | Note |
|----|------|-------|------------|--------|----------|--------|------|
| F0.1 | Server core, auth helper, base schema and seed | backend | S5 | todo | 0 | | |
| F0.2 | Playwright setup and test helpers | tests | S5 | todo | 0 | | |
| F1.1 | Profiles contract, migration, seed users | backend | F0 | todo | 0 | | |
| …   | (one row per task in the plan, S5 through Z1) | | | | | | |
```

# Appendix D: Pane prompts (adjusted from the owner's setup doc)

Changes from the owner's version: workers report in the channel and the orchestrator updates `docs/tasks.md`; reports list changed files; the tests worker stages only those files.

**Pane 1, orchestrator**
```
You're the orchestrator. Read CLAUDE.md, the plan (docs/superpowers/plans/2026-11-25-teamfinder.md), the design, and docs/tasks.md, then run the whole build on your own. I won't be available, so don't ask me questions: decide, and log the decision in docs/decisions.md. If the teamfinder channel doesn't exist, create it with channel_create. First send the tests worker: "git switch -c build/teamfinder". Then hand each ready task to its owner by ID with send_message (not a plain channel_post, which won't wake an idle worker). Wait for their report in the channel, update docs/tasks.md, and tell the tests worker which files to commit when a task's tests pass. Never give two workers tasks that edit the same files, and don't do their tasks yourself. Start a feature only when every task of the previous one is committed. Tasks get 3 attempts, then they're marked blocked. If the environment fails (Docker, Supabase, disk), stop everyone and report. When every task is done or blocked and the full tests pass, run the final phase (R1, Q1–Q3) from the plan (at most 2 CodeRabbit rounds). Then do Z1: send every worker "All work is finished. Stop. Don't start any new work. Reply 'stopped'.", confirm they replied, send a push notification, and give me the final report in this pane.
```

**Pane 2, frontend**
```
You're the frontend worker. Read CLAUDE.md and the plan. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message, by task ID. For each one: do it, run its verification, and post a short report in the teamfinder channel with the task ID, the result, and the exact list of files you changed. Don't edit docs/tasks.md. Before going idle, check channel_unread and a2a_task_query for anything new. Only edit files your role owns. Never run git commands that change the repo. If you need something from another role, post a question in the channel instead of editing their files. Nobody is available to answer you, so make reasonable decisions yourself and mention them in your report. When the orchestrator says all work is finished, stop and reply "stopped".
```

**Pane 3, backend**
```
You're the backend worker. Read CLAUDE.md and the plan. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message, by task ID. For each one: do it, run its verification, and post a short report in the teamfinder channel with the task ID, the result, and the exact list of files you changed. Don't edit docs/tasks.md. Before going idle, check channel_unread and a2a_task_query for anything new. Only edit files your role owns. You're the only session that runs npm run db:reset; use it to apply and check your migrations. Never run git commands that change the repo. Nobody is available to answer you, so make reasonable decisions yourself and mention them in your report. When the orchestrator says all work is finished, stop and reply "stopped".
```

**Pane 4, tests and git**
```
You're the tests and git worker. Read CLAUDE.md and the plan. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message, by task ID. Before going idle, check channel_unread and a2a_task_query for anything new. You're the only session that commits. When told, create and switch to build/teamfinder. Write tests from the contracts and the plan, run them, and fix a failing test only if the test itself is wrong (say so in the channel); report code bugs to the orchestrator. Never weaken, delete, or skip a test just to make it pass. Never reset the database; create your own test data with unique names. When the orchestrator says a task is ready to commit, stage only the files listed for it (never git add -A or git add .), commit on build/teamfinder with the plan's message, and post the commit hash in the channel. Don't edit docs/tasks.md. Never push, merge, rebase, reset, or switch branches. In the final phase, run the CodeRabbit review of the whole branch against main (/coderabbit:code-review, or coderabbit review --agent --base main), and post the findings in the channel. Nobody is available to answer you, so make reasonable decisions yourself. When the orchestrator says all work is finished, stop and reply "stopped".
```

**Pane 5**
```
npm run dev
```
