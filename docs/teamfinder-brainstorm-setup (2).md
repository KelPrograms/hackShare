# Team Finder: Autonomous Build Setup (brainstorm prompt, worker prompts, start order)

How this works: I answer questions during brainstorming and approve the plan. After that, the orchestrator and workers build the whole app on their own, commit as they go, run a CodeRabbit review at the end, then stop and report to me.

## Part 1: Brainstorm prompt (paste into pane 1)

I want to use the Superpowers brainstorming skill to design a new project with me. Please ask me questions one at a time before writing any plan or code. Once I approve the plan, I won't be available: the rest of the build should run on its own.

### The project
A "hackathon team finder" web app for students. People create a profile with their skills and the hackathons they're attending, post or browse teams that are looking for members, request to join teams, and chat with their team in real time.

Features I have in mind (roughly easiest to hardest):
1. Sign-up/sign-in and user profiles (skills, school, GitHub/portfolio links)
2. Hackathon listings that users can mark themselves as attending
3. Team posts ("Looking for a backend dev for Hack Western") listing the roles a team still needs, with join requests the team owner can accept or decline
4. Teammate matching: suggest people whose skills fill a team's missing roles
5. Real-time team chat
6. A weekly email digest of new teams that need someone with your skills

I want this to be a real, non-trivial full-stack app, not a toy, but I'm open to cutting or reordering features for a first version.

### Tech stack
- Next.js (front end, and API routes if we use them)
- Supabase: Postgres database, Supabase Auth for sign-in, Supabase Realtime for chat, Row Level Security so users can only edit their own data
- Local Supabase (`supabase start`) during development, with all database changes saved as migration files
- Playwright for end-to-end tests of the main user flows

### How I plan to work (orchestrator + worker sessions in wmux)
I'm on Windows using wmux (openwong2kim/wmux), a terminal multiplexer built for AI agents. When Claude Code runs in a wmux pane, wmux registers MCP tools automatically, including terminal tools (terminal_read, terminal_send), pane tools, channels (Slack-style rooms with a per-agent inbox), and A2A (agent-to-agent) messaging. I want the sessions to coordinate through these tools.

Layout (all sessions in the same project folder, no git worktrees):
- Pane 1, orchestrator: this session. It holds the plan, assigns tasks, checks progress, runs the final phase, and reports to me. It does not write most of the code itself.
- Pane 2, frontend worker: pages, forms, components, and the chat screen.
- Pane 3, backend worker: Supabase migrations, tables, RLS policies, Postgres functions, and API routes if we use them.
- Pane 4, tests and git worker: writes and runs all tests (including Playwright), is the only session that makes git commits, and runs the CodeRabbit review at the end.
- Pane 5, plain terminal (no Claude): runs `npm run dev` so build errors are visible.

How coordination should work (based on wmux's delegation docs):
- A shared task file (`docs/tasks.md`) is the source of truth: each task, its owner, its status (todo, in progress, done, blocked), and what it depends on.
- The orchestrator creates one mission channel (for example `teamfinder`) with `channel_create`, and each worker joins it with `channel_join`. Workers register their role with `a2a_set_skills`.
- To hand out work, the orchestrator uses `send_message` (also called `a2a_task_send`) to the worker. This is the reliable way, because it pastes a nudge into the worker's prompt even when the worker is idle. A plain `channel_post` only shows an unread badge and does not start an idle agent's turn.
- If the orchestrator pings a worker in the channel instead, the mention must include the worker's `pane_id` (from `a2a_discover` or `pane_list`), and the orchestrator must check `droppedMentions` in the result to confirm it landed.
- Each worker posts its completion report in the mission channel and checks `channel_unread` and `a2a_task_query` before going idle. The orchestrator confirms in `docs/tasks.md` before assigning the next ready task.

### Fully autonomous run (after I approve the plan)
- Don't ask me questions or wait for my approval. If something is ambiguous, pick the most reasonable option and log it in `docs/decisions.md` with a one-line reason.
- Build every feature in the plan, one after another, without stopping between features. Independent tasks can run in parallel when their owners edit different files.
- Commits: only the tests and git worker runs git commands that change the repo. Before any work starts, it creates and switches to a branch called `build/teamfinder`, and all commits go there, never on `main`. It commits after every finished task whose tests pass, with a clear message. The other workers never run `git commit`, switch branches, push, merge, rebase, or `reset --hard`, because all sessions share one folder and one git index.
- Safeguards:
  - Each task gets at most 3 attempts. After that, mark it `blocked` in `docs/tasks.md` with the reason, and carry on with tasks that don't depend on it.
  - Never weaken, delete, or skip a test just to make it pass. If a test fails because the code is wrong, fix the code.
  - Any worker that is stuck posts in the channel instead of waiting silently.
- Final phase, CodeRabbit review: when every task is done or blocked, and the full test suite passes:
  1. The tests and git worker runs a CodeRabbit review of the whole branch against `main`, using the CodeRabbit plugin (`/coderabbit:review`) or `coderabbit review --prompt-only --base main`.
  2. The orchestrator validates each finding. It skips false positives (noting why), and turns real findings into tasks for the right owners: critical and major findings must be fixed, minor ones only if cheap.
  3. After the fixes, the tests worker re-runs the full tests, commits, and runs CodeRabbit once more. Do at most 2 review rounds. List anything still unresolved in the final report.
- Finish: when the final phase is done, the orchestrator sends each worker a `send_message`: "All work is finished. Stop. Don't start any new work. Reply 'stopped'." It confirms that every worker replied (or checks the channel), then stops and gives me a final report in pane 1, and triggers a wmux notification if wmux has a tool for one. The report covers: what was built, test results, the branch name and number of commits, CodeRabbit findings fixed, skipped, and still open, blocked tasks, decisions logged, and how to run the app.

Please design the plan and project so that:
- Each worker owns specific files and folders, listed in CLAUDE.md, so no two workers edit the same file at the same time.
- Every task in the plan is labelled with its owner and its dependencies.
- CLAUDE.md describes the stack, folder layout, coding rules, each role and its owned files, the channel name, the handoff rules, and the autonomous-run rules above (who commits, which branch, attempt limits, final phase, how to finish).
- The Claude sessions write all the code and tests; I don't write code by hand. My only jobs are to answer brainstorming questions, approve the plan, and read the final report.

Where to host the finished app isn't decided yet, so leave deployment out of the plan for now. Don't push to any remote.

### Setup notes
- Docker Desktop is installed and working, so local Supabase (`supabase start`) can be used. Ask me before installing anything else, until I approve the plan. After that, install only what the project needs.
- Install the Supabase CLI as a dev dependency, add npm scripts for starting and resetting the local database, and keep a README with setup steps and an `.env.example` file so someone new can run the project.
- Install the CodeRabbit plugin (`/plugin install coderabbit`). I'll log in to it myself before the run starts.

### Tool permissions (so nothing stops to ask me during the run)
Nobody will be there to click "allow", so a single permission prompt would stall a worker. As part of the plan, include a project-level `.claude/settings.json` with an allow-list and deny-list that every session shares, and show it to me when I approve the plan:
- Allow without asking: reading and editing files inside the project folder; `npm install`, `npm run` scripts, and `npx` for project tools (Playwright, Supabase CLI); `supabase start`, `supabase stop`, `supabase status`, and `supabase db reset`; `git status`, `git diff`, `git log`, `git branch`, `git add`, `git commit`, and `git switch -c build/teamfinder`; the CodeRabbit commands and plugin; and the wmux MCP tools the workflow needs (they appear as `mcp__wmux__<tool>`): the `channel_*` tools, `send_message`, the `a2a_*` tools, `pane_list`, and `terminal_read`.
- Allow `mcp__wmux__terminal_send` and `mcp__wmux__terminal_send_key` only if the plan really needs them. wmux marks them as higher risk because they type raw text or keys into another pane, and the workflow uses `send_message` instead.
- Deny completely: `git push`, `git merge`, `git rebase`, `git reset --hard`, `git clean`, `rm -rf`, reading or editing `.env` files with real keys, installing anything globally, anything outside the project folder, and any command that deletes the database or Docker volumes outside of `supabase db reset`.
Explain each rule briefly so I understand what I'm allowing.

### About me
- I'm a software engineering student. I know Postgres and am newer to Supabase, Next.js, and React.
- Please explain web development terms in plain language and don't assume I know them.
- I want to understand the code afterwards, so keep `README.md` and `docs/decisions.md` clear, and explain design choices briefly in them.

### What I need from you
Start the brainstorming process. Ask about anything that's unclear: who the users are, which features belong in the first version, how matching should work, the database design, where the app's rules should be enforced (in Postgres or in API routes), how join requests and permissions should behave, and how tests should be organized. Then write a design document and, once I approve it, an implementation plan broken into small, testable tasks. Ask every question you have before I approve the plan, because I won't be around after that.

---

## Part 2: Prompts for each pane (after the plan, CLAUDE.md, and permissions file exist)

### Pane 1: orchestrator (start the whole run with this)
```
You're the orchestrator. Read CLAUDE.md, the plan, and docs/tasks.md, then run the whole build on your own. I won't be available, so don't ask me questions: decide, and log the decision in docs/decisions.md. If the teamfinder channel doesn't exist, create it with channel_create. Coordinate the frontend, backend, and tests workers with wmux's tools. Hand each ready task to its owner with send_message (not a plain channel_post, which won't wake an idle worker). Wait for their report in the channel, confirm in docs/tasks.md, then assign the next unblocked task. Never give two workers tasks that edit the same files, and don't do their tasks yourself. Build every feature without stopping between them. Tasks get 3 attempts, then they're marked blocked. When every task is done or blocked and the full tests pass, run the CodeRabbit final phase from CLAUDE.md (at most 2 rounds). Then send every worker "All work is finished. Stop. Don't start any new work. Reply 'stopped'.", confirm they replied, and stop. Give me the final report in this pane.
```

### Pane 2: frontend worker
```
You're the frontend worker. Read CLAUDE.md. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message. For each one: do it, mark it done in docs/tasks.md with a one-line note of what changed, and post a short report in the teamfinder channel. Before going idle, check channel_unread and a2a_task_query for anything new. Only edit files your role owns. Never run git commit, switch branches, or run any other git command that changes the repo: the tests and git worker handles commits. If you need something from another role, post a question in the channel instead of editing their files. Nobody is available to answer you, so make reasonable decisions yourself. When the orchestrator says all work is finished, stop and reply "stopped".
```

### Pane 3: backend worker
```
You're the backend worker. Read CLAUDE.md. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message. For each one: do it, mark it done in docs/tasks.md with a one-line note of what changed, and post a short report in the teamfinder channel. Before going idle, check channel_unread and a2a_task_query for anything new. Only edit files your role owns. Use local Supabase (supabase start, supabase db reset) to apply and check your migrations. Never run git commit, switch branches, or run any other git command that changes the repo: the tests and git worker handles commits. Nobody is available to answer you, so make reasonable decisions yourself. When the orchestrator says all work is finished, stop and reply "stopped".
```

### Pane 4: tests and git worker
```
You're the tests and git worker. Read CLAUDE.md. Join the teamfinder channel with channel_join and register your role with a2a_set_skills. Tasks arrive from the orchestrator through send_message. Before going idle, check channel_unread and a2a_task_query for anything new. First, create and switch to the build/teamfinder branch. You're the only session that commits. Write and run the tests for each feature, and fix failing tests only if the test itself is wrong (report code bugs to the orchestrator instead). Never weaken, delete, or skip a test just to make it pass. When a task's tests pass, commit that work on build/teamfinder with a clear message, mark your tasks done in docs/tasks.md, and post the results in the channel. Never push, merge, rebase, or reset. During the final phase, run the CodeRabbit review of the whole branch against main (/coderabbit:review, or coderabbit review --prompt-only --base main), and post the findings in the channel. Nobody is available to answer you, so make reasonable decisions yourself. When the orchestrator says all work is finished, stop and reply "stopped".
```

### Pane 5: plain terminal
```
npm run dev
```

---

## Part 3: Order to start

1. Before you start: open Docker Desktop, keep Windows awake while plugged in, make sure the project folder is a git repo with at least one commit on `main`, and save this file in the project folder.
2. Pane 1 only: paste Part 1 and go through brainstorming. Answer every question, approve the design, and approve the plan and the permissions file. This is the last time you're needed until the final report.
3. Pane 1: ask it to create the scaffold (Next.js project, CLAUDE.md, `docs/tasks.md`, `docs/decisions.md`, `.claude/settings.json`, README, `.env.example`).
4. Install CodeRabbit and log in once yourself: in Claude Code, run `/plugin install coderabbit`, then `/coderabbit:review` so the login finishes in your browser. The plugin checks the CLI install and login the first time it's used, so do this now rather than mid-run.
5. Restart pane 1 (`/exit`, then `claude`) so it loads the permissions file.
6. Pane 1: tell it "Create the teamfinder channel with channel_create, then wait." The workers join it, so it must exist first.
7. Panes 2, 3, 4: open each, run `claude`, and paste its prompt from Part 2. Pane 5: run `npm run dev`.
8. Smoke test: ask pane 1 to run `a2a_discover` and `send_message` each worker "reply 'ready' in the channel." Make sure all three answer. If it can't reach a worker, ask how `a2a_discover` lists them, because wmux may address workers by workspace, so you might need each in its own workspace.
9. Pane 1: paste the orchestrator prompt from Part 2. The run starts.
10. Walk away. When the orchestrator finishes, it stops the workers and gives you the final report in pane 1.

---

## Tips
- Keep Docker Desktop open the whole run, or local Supabase won't start.
- If a pane hits its usage limit, wmux holds messages for it instead of typing them in, and the work resumes when the limit resets. A big unattended build can use a lot of usage, so don't start one shortly before a limit.
- Closing wmux or a pane ends those sessions, and your computer sleeping pauses everything.
- Watch wmux's Fleet view if you check in: it lists every agent, with a "Needs you" section for ones waiting on you. If a worker shows up there, a permission prompt is blocking it: add that command to the allow-list.
- Keep wmux's auto-approve off. If an agent asks wmux to start another agent with permissions bypassed, wmux asks you first and declines after 30 seconds.
- When the run ends, you'll have a local branch `build/teamfinder`. Look it over and merge or push it yourself.
- If you restart a worker, paste its prompt again. CLAUDE.md and the task file hold everything else it needs.
- Check wmux's docs for the exact channel and A2A tool names, since they can change between versions.
- wmux's own Multi Task feature splits work into separate git worktrees. This setup deliberately doesn't use it, because all sessions share one folder.
