# Working on Tripnjungle

The app is in `cms/` (Payload CMS + Next.js); the documentation is in `docs/`.
Run the app's commands from `cms/`.

Read these first:

- [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md): structure, data model, layers, extension points,
  where to change what
- [docs/CONTRIBUTING.md](../docs/CONTRIBUTING.md): security checklist, schema changes, tests,
  commits

Before every commit, in `cms/`: `npx tsc --noEmit`, `npm test` (unit tests, access checks, page
snapshots), `npm run build` and `npm run format:check`.

## Where instructions for AI assistants go

Everything that tells an AI assistant how to work on this repository lives in `.claude/` at the
repository root, nowhere else (not in the root, not in `cms/` or `docs/`). The only exception is
`AGENTS.md` in the root: it is read by other assistants (Codex, Cursor, Copilot …) and only points
here, so keep it that short.

| What | Where |
| --- | --- |
| Instructions for the whole repository | this file, `.claude/CLAUDE.md` |
| Rules on one topic | `.claude/rules/<topic>.md` (loaded at start; frontmatter `paths:` limits a rule to matching files) |
| Skills | `.claude/skills/<name>/SKILL.md` (with its scripts and files in the same folder) |
| Subagents | `.claude/agents/<name>.md` |
| Shared settings (permissions, hooks) | `.claude/settings.json`; personal ones in `.claude/settings.local.json` (not committed) |

Start Claude Code in the repository root, so it finds this folder.
Documentation for people goes in `docs/`, not here.
