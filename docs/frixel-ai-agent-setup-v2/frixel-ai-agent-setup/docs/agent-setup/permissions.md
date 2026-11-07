# Agent permission policy

These are recommended operating settings, not a script that changes workstation permissions.

## Google Antigravity

- Prefer the Default or Request Review permission mode.
- Keep sandboxing enabled.
- Keep non-workspace filesystem access approval-gated.
- Do not use Turbo or unrestricted execution for ordinary development.
- Review commands that access the network, credentials, package registries, Docker daemon, or paths outside the repository.
- Do not grant production credentials to an agent workspace.

## Claude Code

- Use the normal permission workflow and review command/file access requests.
- Keep permission allowlists narrow and project-specific.
- Avoid `--dangerously-skip-permissions` and equivalent bypass modes.
- Do not blanket-allow shell, network, credential, or destructive Git/database commands.
- Use Plan Mode for substantial work and read-only review mode for audits.

## Both

Agent configuration is not a security boundary. Keep secrets out of prompts and repository files, use least-privilege accounts, and inspect commands before approving them.
