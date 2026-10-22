# Running several Claude Code sessions at once

Each of the 5 apps lives in its own folder (`apps/admin`, `apps/web`,
`apps/customer`, `apps/pos`, `apps/delivery`) plus the shared backend
(`apps/api`). That makes this repo a good fit for working on several apps in
parallel, one Claude Code session per app.

## What a worktree does and doesn't protect you from

A **git worktree** gives each session its own full checkout of the repo on
its own branch, in its own folder on disk. Two sessions can never overwrite
the same file at the same moment, because they're physically different
folders — that part is fully safe.

What it does **not** prevent:
- Two branches changing the **same file** in different ways. You'll get an
  ordinary merge conflict when you combine them later — normal and
  resolvable, just don't expect zero conflicts.
- One branch assuming an API response shape that another branch then
  changes. The API is shared by every app, so treat its request/response
  shapes as a contract: don't rename or remove a field a frontend worktree
  is relying on without telling that session first.

## Recommended split (5-6 sessions)

| Session | Branch | Worktree folder | Works in |
|---|---|---|---|
| 1 | `feat/api` | main repo (no worktree needed) | `apps/api`, `packages/shared` |
| 2 | `feat/admin` | `.worktrees/admin` | `apps/admin` |
| 3 | `feat/web` | `.worktrees/web` | `apps/web` |
| 4 | `feat/customer` | `.worktrees/customer` | `apps/customer` |
| 5 | `feat/pos` | `.worktrees/pos` | `apps/pos` |
| 6 | `feat/delivery` | `.worktrees/delivery` | `apps/delivery` |

Keep the API session as the "main" one, working directly in this folder
(no worktree needed for it) since it's the one every other session depends on.

All worktrees live inside `vegetables/.worktrees/`, which is listed in
`.gitignore` — the main repo's `git status` and diffs never see them, even
though they're physically nested inside the project folder.

## Setting up the worktrees

```bash
# from the main vegetables/ folder, after your first commit exists
git worktree add .worktrees/admin -b feat/admin
git worktree add .worktrees/web -b feat/web
git worktree add .worktrees/customer -b feat/customer
git worktree add .worktrees/pos -b feat/pos
git worktree add .worktrees/delivery -b feat/delivery
```

Each `.worktrees/<app>` folder is a complete, independent checkout. Open a
separate VS Code window (and a separate Claude Code session) in each one.

In each session's first message, tell it to stay in its lane, e.g.:

> "Only work inside apps/admin and packages/shared if needed for shared
> types. Don't modify apps/api, apps/web, apps/customer, apps/pos or
> apps/delivery. The backend API is already built — see SETUP.md for how to
> run it and PLAN.md for the data model."

## Running them together locally

Give each app its own dev server port so you can run all five at once
against the one API:

| App | Suggested port |
|---|---|
| api | 3000 |
| admin | 5173 |
| web | 5174 |
| customer | 5175 (or Expo's own port if React Native) |
| pos | 5176 |
| delivery | 5177 (or Expo's own port if React Native) |

## Merging worktrees back

From the main folder, once a worktree's app is in a good state:

```bash
git merge feat/admin
```

Merge **often, in small batches** rather than all five at the very end —
small merges rarely conflict; five big ones at once usually do.

When a worktree is done and merged, remove it:

```bash
git worktree remove .worktrees/admin
```

## Usage note

Running N sessions in parallel uses roughly N× the usage of running one.
Budget for that before opening all five at once.
