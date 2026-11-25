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
- **Resumed after the owner's restarts (10:04):** Docker's WSL memory is capped at 4 GB (`~/.wslconfig`, swap on `E:\wsl`); Windows' page file is system-managed on C: (8.7 GB) with 8.4 GB free on C: and 7 GB of virtual memory free. Because the page file can still grow on C:, the tests worker checks free space before each commit and reports if C: drops below 2 GB.
- **Playwright end-to-end tests run with 2 workers** (API tests keep 4) to keep browser memory down on this 12 GB machine.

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
