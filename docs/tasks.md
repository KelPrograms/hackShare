# Tasks

Status: todo · in progress · done · blocked. Only the orchestrator edits this file.

| ID | Task | Owner | Depends on | Status | Attempts | Commit | Note |
|----|------|-------|------------|--------|----------|--------|------|
| S1 | Disk check and Next.js scaffold | orchestrator | — | done | 1 | initial | Next.js 16.4.6; C: had 4.96 GB free at the check |
| S2 | Supabase, Playwright browsers, npm scripts | orchestrator | S1 | done | 1 | initial | config is supabase/config.jsonc |
| S3 | Shared instructions, permissions, docs | orchestrator | S2 | done | 1 | initial | CLAUDE.md and settings.json copied from plan Appendices A and B |
| S4 | Initial commit on main | orchestrator | S3 | done | 1 | initial | |
| S5 | Owner start-up checklist | owner + orchestrator | S4 | done | 1 | | all three workers joined and posted ready |
| F0.1 | Server core, auth helper, base schema and seed | backend | S5 | done | 1 | 4b8650e | |
| F0.2 | Playwright setup and test helpers | tests | S5 | done | 1 | 4b8650e | 3 API tests pass |
| F1.1 | Profiles contract, migration, seed users | backend | F0 | done | 1 | 05df74f | |
| F1.2 | Profile API tests | tests | F1.1 | done | 1 | d8138c9 | 8 API tests pass (paused once: disk full) |
| F1.3 | Profile server code and routes | backend | F1.1 | done | 1 | d8138c9 | |
| F1.4 | Sign-in and profile pages | frontend | F1.1 | done | 1 | 34e8823 | |
| F1.5 | Sign-in and profile end-to-end tests | tests | F1.1; passes after F1.3, F1.4 | done | 1 | 34e8823 | full suite 11 passed |
| F2.1 | Hackathons contract and migration | backend | F1 | done | 1 | fe91ec7 | attendance 35 rows, Hack Western 15 |
| F2.2 | Hackathon API tests | tests | F2.1 | done | 1 | 8f40803 | 5 passed |
| F2.3 | Hackathon server code and routes | backend | F2.1 | done | 1 | 8f40803 | |
| F2.4 | Hackathon pages | frontend | F2.1 | done | 1 | 06f392e | |
| F2.5 | Hackathon end-to-end test | tests | F2.1; passes after F2.3, F2.4 | done | 1 | 06f392e | full suite 17 passed (once blocked by a looping dev server in pane 5; owner closed it) |
| F3.1 | Teams contract, migration, seed | backend | F2 | done | 1 | 6b87083 | 6 teams, 12 members, 9 open slots, 5 pending + 1 declined |
| F3.2 | Team API tests | tests | F3.1 | done | 1 | d5693fa | 15/15 incl. both race tests |
| F3.3 | Team server code and routes | backend | F3.1 | done | 1 | d5693fa | |
| F3.4 | Team pages and inbox | frontend | F3.1 | done | 1 | 3924d8d | |
| F3.5 | Team end-to-end tests | tests | F3.1; passes after F3.3, F3.4 | done | 1 | 3924d8d | full suite 33/33 |
| F4.1 | Matching contract | backend | F3 | done | 1 | 7888189 | |
| F4.2 | Matching API tests | tests | F4.1 | done | 1 | ad00581 | 6 passed (×2) |
| F4.3 | Matching query and route | backend | F4.1 | done | 1 | ad00581 | |
| F4.4 | Suggestions panel | frontend | F4.1 | done | 1 | 59ea574 | self-started |
| F4.5 | Matching end-to-end test | tests | F4.1; passes after F4.3, F4.4 | done | 1 | 59ea574 | full suite 40/40 |
| F5.1 | Chat contract, migration, RLS, seed | backend | F4 | done | 1 | 8c91364 | 7 rooms, 16 messages; RLS checked per role |
| F5.2 | Chat API and SQL tests | tests | F5.1 | done | 1 | 5ab582e | chat API 10/10, pgTAP 27/27 |
| F5.3 | Chat server code and routes | backend | F5.1 | done | 1 | 5ab582e | |
| F5.4 | Chat screen | frontend | F5.1 | done | 1 | aed3e84 | Realtime worked first try |
| F5.5 | Chat end-to-end tests | tests | F5.1; passes after F5.3, F5.4 | done | 1 | aed3e84 | chat e2e 6/6 ×2; full suite 56/56 Playwright + 27/27 pgTAP |
| D1 | Frontend redesign (owner's request, off-plan): landing page + app-wide look and motion with the taste-skill system | frontend (tests re-run, then commit) | F5 | done | 1 | 8f81e16 | full suite 56/56 Playwright + 27/27 pgTAP, no test edits | picks made: hero "triptych", palette card-pastels, type Host Grotesk + JetBrains Mono, radius soft; keep every data-testid and behaviour |
| R1 | README | orchestrator | F5 | done | 1 | 3a5c1c9 | architecture, security model with the tests that prove it, matching, chat, setup, tests |
| Q1 | Full suite and CodeRabbit round 1 | tests | R1 | done | 1 | | suite green on 8f81e16; 115 files reviewed: 0 critical, 2 major, 18 minor |
| Q2 | Triage and fixes | orchestrator (triage), file owners (fix) | Q1 | done | 1 | 2670581, 193b9ec, e44321f | 19 of 20 fixed; #19 skipped with a reason; full suite 56/56 + 27/27 |
| Q2.1 | CodeRabbit #1, #2, #4–#17, #20 (chat composer/catch-up, chips, forms, lists, a11y, sign-out) | frontend | Q2 | done | 1 | 2670581, 193b9ec | 14 files |
| Q2.2 | CodeRabbit #18 (reconnect test really closes the socket); #19 (dispose API contexts) skipped | tests | Q2 | done | 1 | 2670581 | #19 not cheap (see decisions) |
| Q2.3 | CodeRabbit #3 (README Node version) | orchestrator | Q2 | done | 1 | e44321f | |
| Q2.4 | Catch-up `after=0` rejected in empty rooms (found by the fixed #18 test) | backend | Q2.2 | done | 1 | 2670581 | real bug |
| Q3 | CodeRabbit round 2 | tests → orchestrator | Q2 | done | 1 | 002ac7f | 115 files, 1 major + 2 minor, all 3 fixed; full suite 56/56 + 27/27, catch-up e2e 3/3 (once interrupted by a Docker crash) |
| Z1 | Stop and report | orchestrator | Q3 | done | 1 | | 22 commits on build/teamfinder (main untouched); workers stopped; final report in pane 1 |
