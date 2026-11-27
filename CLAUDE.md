# Team Finder

Hackathon team finder for students: profiles, hackathons, teams with requests and invites,
teammate matching, real-time chat. Portfolio piece. Design: docs/superpowers/specs/2026-11-25-teamfinder-design.md.
Plan: docs/superpowers/plans/2026-11-25-teamfinder.md. Task status: docs/tasks.md.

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

## Multi-agent build
Roles, owned files, the teamfinder channel, protocol v2 and the autonomous run rules live in the
`multi-agent-build` skill (.claude/skills/multi-agent-build/SKILL.md). Load it whenever you work as a pane
in a wmux run.

## Safety rules (always)
- Git: branch build/teamfinder. Stage only the files you changed (never git add -A / git add .).
  Never push, merge, rebase, reset --hard, clean, or switch to another branch.
- Never weaken, delete or skip a test to make it pass. Fix the code; change a test only if the test
  itself is wrong, and say so.
- Don't run npm run build while the dev server is running (they conflict). Use npm run typecheck.
- One Playwright run at a time (one shared dev server; parallel runs crash each other).
- Use the Bash tool for shell commands and the npm scripts in package.json.

## Coding rules
- TypeScript strict. No `any` in src/server or src/shared.
- SQL only through the `sql` tagged template (parameters are escaped). Never build SQL by string concatenation.
- Validate every request body and query parameter with zod.
- Server Components by default; "use client" only where needed (forms, chat).
- Keep files small and named after what they do. Add data-testid values listed in the plan.
- Explain non-obvious choices in one comment line; the owner is learning Next.js and Supabase.
