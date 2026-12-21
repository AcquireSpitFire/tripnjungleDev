# Branches and commits

- One branch per topic, branched off the current development branch and named after the topic
  (e.g. `claude/refactor-11-repo-structure`).
- One commit per change, subject `Area: what changed` (e.g. `Docs: …`, `Shop: …`, `Refactor: …`);
  the body says why and lists behaviour changes.
- A finished topic branch is merged back with a merge commit (`git merge --no-ff`), so
  `git log --first-parent` reads like a list of topics.
- No pull request unless asked for.
- Never commit `.env`, databases (`*.db`) or the local data in `cms/data/` (only its README).
- Ask before adding a package or an external service. Never run `npm audit fix --force`.
- Code, comments and documentation are in English.
