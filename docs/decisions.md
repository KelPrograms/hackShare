# Decisions

One line per decision, with the reason. Only the orchestrator edits this file; workers report decisions in the `teamfinder` channel.

## Scaffold (2026-11-25, pane 1, owner present)

- **Versions installed:** Next.js 16.4.6, React 19.3.0, Supabase CLI 3.4.0, Playwright 1.65.1, postgres.js 4.1.1, zod 4.6.7, Tailwind CSS 4.3.3, Node 22.18.0. Recorded so later agents know what they're working with.
- **The request hook is `src/proxy.ts`, not `middleware.ts`.** Next.js 16 renamed the `middleware` file convention to `proxy` (see `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`).
- **Next.js 16 differs from older versions.** Agents read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. `AGENTS.md` is written by `next dev` and says the same.
- **`cacheComponents: true` is left on** (the starter's default). Pages that read cookies or the signed-in user are dynamic and may need a `<Suspense>` boundary; check the docs when Next.js reports this.
- **Tailwind CSS is included** (the starter's default) for styling, so no separate component library is needed.
- **The project was generated in a temporary `teamfinder/` folder and moved up**, because npm package names can't contain capital letters and the folder is `hackShare`. The package is named `teamfinder`.
- **Supabase config is `supabase/config.jsonc`** (the CLI 3 format, not `config.toml`). Email confirmation is already off by default there, which the design needs. The CLI's experimental "new local stack" was not switched on; the standard stack is the documented one.
- **Playwright's Chromium was downloaded before the run** (to `%LOCALAPPDATA%\ms-playwright`, outside the project), so no worker needs to write outside the project folder.
- **`CLAUDE.md` and `.claude/settings.json` are copied verbatim from the plan's Appendices A and B** (owner's instruction). The Next.js 16 notes above live here, not in `CLAUDE.md`.
- **CodeRabbit's skill is `coderabbit:code-review`** (plugin 1.3.4), not `coderabbit:review`, and its agent output flag is `--agent`, not `--prompt-only`. Fixed in the design, the plan (incl. Appendix B) and `.claude/settings.json`. The CLI is at `%LOCALAPPDATA%\Programs\coderabbit\coderabbit.exe` (signed by CodeRabbit Inc.) and is logged in.
- **`.gitignore` allows `.env.example`** (the starter's `.env*` rule would have hidden it) and ignores Playwright output folders.

## Run (orchestrator, autonomous)

- **Panes:** orchestrator `#w3-10`, frontend `#w3-11`, tests `#w3-12`, backend `#w3-13`, dev server `#w3-15`. S5 smoke test counted as passed: all three workers joined the channel and posted "ready" on their own.
- **Workers report back with `send_message` to `#w3-10` (replying to the task) as well as posting in the channel.** A plain channel post doesn't wake an idle orchestrator, so reports could sit unread.
- **Orchestrator doc edits (`docs/tasks.md`, `docs/decisions.md`) are committed with the next task commit** the orchestrator lists, since only the tests worker commits.

- **Run paused during Feature 1 (environment failure):** C: filled up (0 GB free) because the machine ran out of RAM and Windows grew `C:\pagefile.sys` to ~14.7 GB. All workers stopped; nothing was committed on the full disk. With the owner's approval, the orchestrator cleared npm's cache and switched off the unused Supabase services `storage`, `edge_runtime` and `analytics` (which also stops `vector`) in `supabase/config.jsonc` to save memory. Data survived the Supabase restart.
- **Resumed after the owner's restarts (10:04):** Docker's WSL memory is capped at 4 GB (`~/.wslconfig`, swap on `E:\wsl`); Windows' page file is system-managed on C: (8.7 GB) with 8.4 GB free on C: and 7 GB of virtual memory free. (An earlier "stop below 2 GB free on C:" commit rule was dropped by the owner on 2026-11-26.)
- **E: is an external USB drive** (only C: is internal), so Windows can't keep a page file there and anything on E: may not be ready at boot. The orchestrator's earlier advice to move the page file to E: was wrong. `~/.wslconfig` now has `swap=0` (no swap file on E:), keeping the 4 GB memory cap. Docker's data on E: is why Docker can fail at startup until the USB drive is ready.
- **Owner's rule from 2026-11-26: keep coding until the machine can't, and minimize memory per session.** Workers: no subagents; no `npm run build`; no ad-hoc browser smoke scripts (the tests worker's Playwright runs cover it); run only the current feature's tests during a feature (the full suite once per feature, before its last commit); end-to-end tests run with 1 worker; `typecheck` once per task, not repeatedly; backend runs `db:reset` only when the schema or seed changed; keep long command output out of the conversation (`| tail`).
### Feature 2 (hackathons)
- **Attending a hackathon requires a saved profile** (backend, accepted by orchestrator): `POST /api/hackathons/:id/attendance` without a profile → 409 `profile_required`, a new error code in `core.ts`. Attendee lists show display names, and teams (F3) and matching (F4) need profiles. The UI links to `/profile/edit` on this error; tests give attending users a profile first.
- **`attendance.profile_id` references `profiles`** (on delete cascade); the API answers `profile_required` before the foreign key is hit. The seed fails the reset if a hackathon name is misspelled (expects exactly 35 attendance rows: Hack Western 15).
- **`leaveHackathon` already runs in a transaction** with a marked spot where F3.3 adds the "on a team" check and cancels pending requests.
- **Attendee count and toggle are one client component** (`AttendButton`), so the count updates without a reload; the toggle uses `aria-pressed`. Sign-in and "Try as demo user" now land on `/hackathons`.
- **Tests reserve hackathons for exact counts:** only the e2e test attends Hack Western; only the API attend/leave test uses Prairie Build Weekend; later API tests (teams, matching, chat) use Maple Hacks, Pacific Code Jam, HackMontréal and Atlantic Hack Sprint (`tests/helpers/hackathons.ts`).
- **Hackathon dates are `YYYY-MM-DD` strings**; lists are ordered by start date, then name; attendees by display name. All hackathon routes need sign-in; an unknown or malformed id → 404. Attending twice and leaving when not attending are both 200 no-ops.
- **Dev-server reload loop (intermittent):** once, the long-running dev server got stuck reloading every ~1.5 s, which made every browser test time out. The owner closed that pane; fresh servers were fine. If e2e times out in sign-in, look for repeating `[Fast Refresh] rebuilding` in the browser console and restart the server.
- **Known warning, not fixed yet:** the dev log reports `Date.now()` used while prerendering `/hackathons` (from supabase-js inside the session read, not our code). Non-blocking; to revisit in the CodeRabbit phase.

### Feature 3 (teams, requests, invites)
- **Inbox:** `incoming` = pending items waiting on my decision (requests to teams I own + invites to me), newest first. `outgoing` = items I started (my requests + invites my teams sent), any status, pending first then newest.
- **Deleting a team is a soft delete** (`teams.deleted_at`): the team 404s afterwards, members are freed, pending items become `cancelled` but keep the team's name so they still show in the candidate's outgoing list.
- **Error codes:** on a team at that hackathon → `on_team_for_hackathon` (create/request/invite); already a member of this team, or the accept hits the one-team-per-hackathon index → `already_on_team`; role not open → `role_filled`; full → `team_full`; unknown role id → 400 `invalid`; no profile → `profile_required`; not attending → `not_attending`; deciding a non-pending item → `not_pending`.
- **Who decides:** requests are accepted/declined by the owner, invites by the candidate; requests are cancelled by the candidate, invites by the owner; anyone else → 403.
- **Creating a team cancels the owner's other pending items at that hackathon** (one team per hackathon). Open roles may repeat (`[2,2]` = two Backend slots), max 7. Leaving: not a member or the owner → 403.
- **Seed teams:** 4 at Hack Western (the demo user owns one), 1 at Maple Hacks (it invites the demo user), 1 at Prairie Build Weekend. Seeded teams don't change attendee counts.
  - Hack Western: Sunday Shippers (demo owner + Chloé; open Backend + Design; pending requests from Amira/Backend and Emma/Design), Data Wranglers (Farhan + Lena; open Backend; Ben's pending request), Cloud Nine (Daniel + Kenji; open Frontend + Design; pending invite to Isla, declined request from Jamal), Pocket Builders (Grace + Hugo; open Backend).
  - Maple Hacks: Maple Makers (Priya + Mateo; open Backend + Design; pending invite to the demo user for Backend). Prairie Build Weekend: Prairie Pixels (Emma + Isla; open Backend).
  - Fixed ids: teams `00000000-0000-4000-9000-<n>`, requests `00000000-0000-4000-a000-<n>`.
- **Schema safety nets:** `team_members` has foreign keys to `(teams.id, hackathon_id)` and `(attendance.profile_id, hackathon_id)`, so a member must attend the team's hackathon; `join_requests` checks its direction and status and that `decided_at` is empty exactly while pending.
- **Team pages (frontend):** the create form's name input is `team-name` and the team page heading is `team-title`; the owner's request rows on the team page are `team-request` (so `inbox-item` stays `/inbox`-only); the owner panel is the inbox filtered to that team; `/teams/new?hackathon=<id>` preselects the hackathon and only lists hackathons the viewer attends. Editing open roles (PATCH) has no UI yet (not in the plan's F3.4 list).
- **Accept avoids deadlocks across teams** (backend): it locks the candidate's attendance row first, so two owners accepting the same person at once queue instead of deadlocking; transactions also retry once on a deadlock. Shared rule checks live in `src/server/teamRules.ts`.
- **Playwright API tests: traces off, 60 s timeout** (tests worker): two concurrent runs were deleting each other's trace files, and one test makes ~30 requests to the on-demand-compiling dev server.
- **Protocol v2 (owner's request, 2026-11-26):** reports were going unread (including two to the orchestrator) and work stalled waiting on the owner. `CLAUDE.md` now has "Working without the owner": read every task in full, close every task, drain the channel before going idle, self-start each feature's tasks from the contract post, hand off directly, the tests worker commits on its own once a task's files are reported and its tests pass, only the tests worker runs Playwright, resume from the docs after a restart, and the orchestrator checks in every ~10 minutes.
- **The dev server in pane 5 stays off** to save memory; Playwright's `webServer` (`reuseExistingServer: true`) starts it for each test run.
- **Playwright end-to-end tests run with 2 workers** (API tests keep 4) to keep browser memory down on this 12 GB machine.
- **End-to-end tests allow 60 s per test and 10 s per assertion** (tests worker), because the dev server compiles each page on first visit and was slow after the restart. No assertion was removed or loosened; signed-out redirect tests wait for the URL.

### Feature 0 (foundation)
- **Sign-in check order:** `getCurrentUser()` reads an `Authorization: Bearer` token first (verified with `supabase.auth.getUser(token)`), else the `@supabase/ssr` cookie session, cached per request with React `cache()`. The token path exists so API tests can sign in without a browser.
- **RLS is on with no policies for every table except chat** (roles, skills, hackathons so far). The public anon key can't read or write them through Supabase's REST API; only the server's direct connection can. Chat tables get read policies in F5.
- **postgres.js returns camelCase columns** (`transform: postgres.camel`) so rows match the contracts; counts are cast to `int` and dates to `text` in SQL.
- **`route()` helper:** `route(handler, { status: 201 })` for creating POSTs, a `null` result → 204, unexpected errors → 500 with a generic message (details logged on the server only).
- **Extra shared exports:** `core.ts` has `ERROR_STATUS` (code → HTTP status), `AuthUser`, `HealthResponse`; `validate.ts` has `parseBody`, `parseQuery`, `parseParams`, `parseIdParam` (a malformed uuid → 404 `not_found`, same as a missing row).
- **Seeded hackathon dates are relative to the reset day**, so they're always upcoming. Six hackathons, max team size 4 except Atlantic Hack Sprint (5). Docker counts as a DevOps skill, not Backend, for matching.
- **`src/proxy.ts` only refreshes the sign-in cookie** (and skips requests without one). It doesn't protect pages; each signed-in page calls `getCurrentUser()` and redirects itself.
- **`server-only` installed** (orchestrator): server files import it so a browser component that accidentally imports `src/server` fails loudly instead of shipping database code to the browser.
- **`.env.local` uses the legacy anon JWT key** from `db:status` for `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
### Feature 1 (sign-in and profiles)
- **Seeded users have fixed ids:** demo user `00000000-0000-4000-8000-000000000000` ("Alex Rivera": React, TypeScript, Next.js, Node); students `…0001` to `…0018` (Amira Khalil `…0001`: Node, Postgres, Docker; Ben Okafor `…0002`: Python, Pandas). Emails `<first>@demo.teamfinder.dev`, password `demo-password`. Fixed ids keep later seed sections (teams, requests, chat) readable.
- **Seed users are inserted straight into `auth.users` + `auth.identities`** with bcrypt passwords and confirmed emails, so normal password sign-in works for them.
- **The seed script fails the reset if a skill name is misspelled**, so a typo can't silently drop a skill.
- **`profiles` has database check constraints mirroring the zod limits** as a safety net, plus `updated_at`; RLS on, no policies.
- **Ben has Python + Pandas**, two skills, to meet the 2–6 rule; the matching tests create their own users, so this doesn't change them.
- **Profile form contract:** empty optional text and URL fields are saved as `null`; URLs must start with `http://` or `https://`; unknown skill ids (even ones too big for the column) are 400 `invalid`, never 500.
- **`GET /api/skills` and `/api/roles` require sign-in** like every other data route; saving a profile and its skills is one transaction; `getProfile()` with a non-uuid id returns `null` (→ 404).
- **Every page section that reads the session sits inside `<Suspense>`** (required by `cacheComponents`): the NavBar in the root layout and the bodies of `/profile/edit` and `/u/[id]`. A signed-out redirect is therefore streamed (HTTP 200, then the browser is sent to `/signin`), so tests wait for the URL instead of checking a 307.
- **Sign-in, sign-up, demo sign-in and sign-out finish with a full page load**, so the NavBar picks up the new sign-in cookie.
- **Saving a profile goes to `/u/<id>`**; a malformed id there shows a 404 page.
- **The browser fetch helper is `src/components/apiFetch.ts`**, because the frontend owns only `src/lib/supabase-browser.ts` inside `src/lib`. Shared Tailwind classes (`.input`, `.btn-primary`, `.chip`, …) live in `globals.css`.
- **UI test ids beyond the plan** (frontend, agreed with tests; also `profile-school`, `profile-github`, `profile-portfolio`, `profile-bio`): `/signup` reuses `signin-email`/`signin-password` with `signup-submit`; skill search results are `skill-option`, chosen skills `skill-chip`; profile page `profile-name` and `profile-skill`; nav shows `nav-user`; form errors `form-error` (role=alert). `/u/[id]` requires sign-in.
- **Playwright waits on `/api/health`, not the home page** (tests worker, F1), so one broken page doesn't stop the API tests from running.
- **Tests harness:** `.env.local` is loaded with Node 22's `process.loadEnvFile` (no extra library); tests run fully parallel with 4 workers; traces kept on failure; test display names are `<name> <8-char id>` so they stay unique.
