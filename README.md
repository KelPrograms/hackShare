# Team Finder

A web app where students find hackathon teammates: build a profile with your skills, mark the hackathons you're attending, post or browse teams that need people, request to join or get invited, see suggested teammates whose skills fill a team's open roles, and chat with your team in real time.

> This README covers setup for now. The architecture, security model, matching algorithm and real-time chat explanations are added at the end of the build.

## What you need

- **Node.js 20 or newer** (built with 22) and npm
- **Docker Desktop**, running. Local Supabase runs inside Docker.

## Setup

1. **Install the libraries**
   ```bash
   npm install
   ```
2. **Start local Supabase** (database, sign-in and real-time server). The first run downloads several GB of Docker images.
   ```bash
   npm run db:start
   ```
3. **Create your local settings file.** Copy `.env.example` to `.env.local`, then run `npm run db:status` and paste the anon (or publishable) key into `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. **Build the database** from the migration files and load the demo data:
   ```bash
   npm run db:reset
   ```
5. **Run the app**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000. Use **Try as demo user** to look around with a ready-made account.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app at http://localhost:3000 and reloads it when files change |
| `npm run typecheck` | Checks the TypeScript types without building |
| `npm run db:start` / `db:stop` | Starts or stops local Supabase |
| `npm run db:status` | Shows local URLs and keys |
| `npm run db:reset` | Rebuilds the database from `supabase/migrations/` and reloads `supabase/seed.sql` |
| `npm run db:test` | Runs the SQL security tests in `supabase/tests/` |
| `npm test` | Runs all Playwright tests (`test:api` for server tests only, `test:e2e` for browser tests) |

Local Supabase Studio (a web view of the database) is at http://127.0.0.1:54323 while Supabase is running.

## Project documents

- Design: `docs/superpowers/specs/2026-11-25-teamfinder-design.md`
- Build plan: `docs/superpowers/plans/2026-11-25-teamfinder.md`
- Task status: `docs/tasks.md`
- Decisions and why: `docs/decisions.md`
