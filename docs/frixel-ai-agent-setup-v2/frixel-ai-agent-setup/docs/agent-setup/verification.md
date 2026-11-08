# Agent configuration verification

Run from the repository root after installation.

## 1. Check files and Git state

```bash
git status --short
find .agents .claude -maxdepth 3 -type f -print | sort
```

Confirm existing `apps/web/AGENTS.md`, `apps/web/CLAUDE.md`, Academy files, and unrelated user work remain intact.

## 2. Verify Claude Code

Start a fresh Claude Code session in the repository root and ask:

> Do not edit anything. Explain which repository instructions you loaded, identify the Next.js-specific instruction file, summarize the actual application structure, and list only verification commands that exist in package manifests. Report any conflicting instructions.

Expected:
- Root `CLAUDE.md` imports root `AGENTS.md`.
- `apps/web/CLAUDE.md` imports `apps/web/AGENTS.md`.
- The Next.js generated guidance remains present.
- No guessed test/build scripts are reported.

Check `/memory` or Claude Code's context/status UI if available in the installed version. Do not rely only on the agent's claim; inspect the files yourself.

## 3. Verify Antigravity

Open the repository root as the workspace and start a fresh conversation. Ask:

> Do not edit anything. Identify the workspace instructions and available skills. Summarize the current repository structure and distinguish implemented components from target architecture.

Expected:
- Antigravity discovers root `AGENTS.md`.
- It discovers skills under `.agents/skills/`.
- It does not claim the NestJS backend (`apps/api`) has a capability unless the repository contains it.

Use the Customizations / Skills interface or `/skills` where supported by your installed Antigravity version to confirm discovery.

## 4. Validate configuration files

```bash
git diff --check
```

Review every new file and confirm no secrets, local paths outside the repo, or unapproved permissions were added.

## 5. Re-test after upgrades

After Next.js or agent-tool upgrades, verify generated instructions, skill discovery, permission behavior, and available package scripts again.
