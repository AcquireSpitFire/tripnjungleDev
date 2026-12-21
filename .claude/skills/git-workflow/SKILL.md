---
name: git-workflow
description: >
  Run a piece of work in Tripnjungle the way the repository's history expects: a topic branch, one
  commit per change, the checks before each commit, a merge commit back into the development branch,
  push. Use when starting a task that changes files, before committing, when finishing a topic, or
  when the user asks about branches, commits, merges, history or a clean GitHub structure.
---

# Git workflow

The rules are in `.claude/rules/workflow.md` (always loaded) and `docs/CONTRIBUTING.md` → Commits.
This is how to carry them out.

## 1. Start a topic

```
git status --short                      # clean? otherwise ask what to do with the changes
git fetch origin <dev-branch>
git checkout -b <prefix>/<area>-<NN>-<topic> origin/<dev-branch>
```

- `<dev-branch>` is the branch the session or user names (e.g. `claude/dreamy-mayer-06vt4e`).
- Number topics in order (`git branch -a | grep refactor-` shows the last NN); name the topic in
  2–4 words: `claude/refactor-13-skills`.
- One branch per topic. A second, unrelated topic gets its own branch from the dev branch.

## 2. One commit per change

A change is one idea a reviewer can follow alone (move files, add a list entry, fix a test). Before
each commit, in `cms/`:

```
npx tsc --noEmit && npm test && npm run format:check && npm run build
```

(`npm test` prints "All checks passed." twice.) Docs-only commits still run them: links and
snapshots can break.

Message format:

```
Area: what changed (imperative or noun phrase, ≤ 72 chars)

Why the change was made. What behaves differently (or "no change for
visitors"). What the reader must do, if anything.

<attribution lines the session asks for>
```

Areas in use: `Security`, `Shop`, `Refactor`, `Docs`, `Tests`, `AI`, `Data`, `SEO`, `Design`.

Stage with `git add -A` only after `git status --short` shows nothing unexpected: never `.env`,
`*.db`, `cms/data/*` (except its README), `media/`, `actual-*.snap`.

## 3. Finish the topic

```
git push -u origin <topic-branch>
git checkout <dev-branch>
git merge --no-ff <topic-branch> -m "Merge PNN: <topic in words>"
git push origin <dev-branch>
```

`git log --first-parent --oneline` must then read like a list of topics.

## Never

- No pull request unless the user asks for one.
- No force push, rebase or amend of pushed commits; no history rewrite on someone else's branch.
- No push to branches other than the dev branch and its topic branches.
- If a push is rejected because the remote has new commits: `git fetch` + `git merge`, never force.
