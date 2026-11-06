# Claude Code and Antigravity collaboration protocol

## Core rule

Do not let both agents edit the same Git working tree at the same time. They can overwrite each other's files, stage unrelated changes, or reason from stale state.

## Preferred modes

### One implementer, one reviewer

1. Assign implementation to one agent in the primary working tree.
2. Ask the second agent for a read-only review of the resulting diff.
3. Reviewer must not edit, stage, commit, or run destructive commands.
4. Human resolves review feedback and authorizes any follow-up changes.

### Parallel implementation

Use separate Git worktrees and branches:

```bash
git worktree add ../frixel-web-feature -b feature/web-feature
git worktree add ../frixel-api-feature -b feature/api-feature
git worktree list
```

Only use parallel worktrees for changes with clear file ownership and low coupling. Avoid two agents modifying shared manifests, lockfiles, architecture docs, or the same module.

Before integration:
- inspect both diffs;
- run tests in each worktree;
- resolve conflicts deliberately;
- verify the integrated branch;
- let the human decide when to merge or push.

Do not create worktrees or branches unless the user has asked for parallel work.
