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

## Working without the owner (protocol v2, 2026-11-26 — overrides anything above that conflicts)
- **The owner is not in the loop.** Never ask them, never wait for them, never leave work that needs them (a keypress, a relay). Only the orchestrator's final report goes to them.
- **Read everything addressed to you, fully.** Open each task with `a2a_task_query task_id:<id>` (the whole history, not the preview). Drain the channel from your cursor (`channel_read since_seq=<lastReadSeq+1>`, then `channel_ack`). Act on every question, heads-up or request; reply even if only "noted — doing X".
- **Close the loop on tasks.** The receiver sets a task to `working` when starting and `completed` (with evidence: commands run + files) when done, or `input-required` with a one-line reason. Reply on the same task (`send_message` with `task_id`) instead of opening new ones. Open, unclosed tasks make wmux nag the owner.
- **Before ending every turn:** `a2a_task_query` (status `submitted` and `input-required`) + `channel_unread`; handle all of it; only then go idle. Never leave text sitting in your prompt.
- **Self-start.** When a feature starts, the orchestrator posts "Feature N started" in the channel AND sends each worker a `send_message` (a channel post alone does not wake an idle pane). Each worker then takes its own tasks for that feature from the plan as soon as their dependency exists (normally the backend's contract post).
- **Hand off directly.** Tests → backend/frontend for failures (send_message to the owner pane), with a channel post so the orchestrator sees it.
- **The tests worker commits on its own.** When a task's owner has posted its exact file list and that task's tests pass, commit exactly those files (plus `docs/tasks.md` / `docs/decisions.md` if modified) with the plan's message, then post the hash. The orchestrator only gates starting the next feature.
- **Only the tests worker runs Playwright** (one shared dev server; parallel runs crash each other). Others verify with `npm run typecheck` / psql and ask the tests worker to run tests.
- **After a restart:** re-read this file, `docs/tasks.md`, `docs/decisions.md`, your open tasks and the channel from your cursor, then resume where you were. Don't wait for a briefing.
- **Orchestrator check-in every ~10 minutes:** reads all tasks and the channel, closes reports, updates `docs/tasks.md`/`docs/decisions.md`, starts the next feature when the current one is committed, and unsticks stalled workers.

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
