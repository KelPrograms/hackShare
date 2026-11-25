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
