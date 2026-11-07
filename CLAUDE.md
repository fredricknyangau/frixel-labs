@AGENTS.md

# Claude Code operating notes

- Treat `AGENTS.md` as the canonical shared contract; do not duplicate it here.
- For non-trivial changes, begin in Plan Mode and present a concise implementation plan before editing.
- Use the scoped rules in `.claude/rules/` and invoke the relevant skill in `.claude/skills/`.
- Prefer read-only inspection and targeted commands before edits.
- Do not use broad permission bypasses or auto-approve all commands.
- Do not run `/init` over this curated configuration. If instructions need updating, edit the source deliberately and keep this file as the import entrypoint.
