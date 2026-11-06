# 05 - Developer Environment Onboarding

**Status:** Proposed  
**Priority:** P1 for courses that require local development; otherwise P2

## 1. Purpose

A learner who is new to technology should be able to prepare a development machine without guessing which tools to install or blindly pasting commands.

This capability is a guided setup curriculum, not remote device management. Frixel must never execute installation commands on a learner's machine.

## 2. Setup-guide structure

Each setup guide should contain:

1. **Who this guide is for:** target course, learner level, and expected result.
2. **Supported operating systems:** exact OS releases tested.
3. **Prerequisites:** hardware, permissions, internet, and required accounts.
4. **What will be installed:** tool name, purpose, version, and official download source.
5. **Step-by-step instructions:** one action at a time, with commands shown separately.
6. **Why the step exists:** a short explanation of the tool or configuration.
7. **Expected output:** what success should look like.
8. **Verification:** commands or UI checks that confirm installation.
9. **Common failures:** symptoms, likely cause, and safe recovery.
10. **Cleanup / uninstall:** only where relevant and safe.
11. **Last verified date and tested versions.**

## 3. Supported environment policy

Do not promise support for every operating system and distribution at launch. Start with the environments required by the first courses and the environments the team can actually test.

For example, a course might initially support:

- Ubuntu LTS, with exact tested release stated;
- Windows 10/11 through native Windows or WSL2, depending on the course;
- macOS only when a maintainer has validated the guide.

These are candidate targets, not an assertion that all are already supported. Add a platform only after a maintainer has tested every required step.

## 4. Safe command presentation

- Prefer official installers and upstream documentation.
- Pin tool versions when reproducibility matters.
- Explain commands that use `sudo`, modify shell configuration, change firewall/network settings, delete files, or alter partitions.
- Separate inspection commands from commands that make changes.
- Never place opaque one-line scripts that download and execute remote code as the default beginner path.
- Never ask learners to paste secrets, passwords, API keys, or private tokens into the Academy.
- Provide copy buttons, but require the learner to run commands locally and inspect the output.
- Show expected output and a clear stop condition after each meaningful step.

For destructive or high-impact operations, present a warning and a manual verification checkpoint. Do not automate disk partitioning, bootloader changes, firmware changes, or OS removal as part of course onboarding.

## 5. Environment readiness checklist

A guide should finish with a small validated checklist, such as:

- terminal opens;
- required runtime reports expected version;
- package manager works;
- Git is installed and configured;
- editor opens the project;
- required database or container runtime responds;
- a small test command succeeds.

A learner's checklist completion means they followed the guide. It is not proof that every later project will work on their machine.

## 6. Guide maintenance

Each guide needs an owner and review date. Review when an upstream installer, supported OS, major tool version, or shell default changes. Commands should be tested in a clean environment rather than only on an instructor's long-lived workstation.

Course lessons should link to a specific guide version or a stable guide page. If a setup change breaks an active course, publish a correction and notify affected learners where appropriate.

## 7. Acceptance criteria

- Learners can choose a supported OS/environment before starting.
- Every command has an explanation and expected result.
- Risky commands are isolated and explained.
- A learner can stop when output differs from the guide and find a troubleshooting path.
- Guides display tested versions and last-verified dates.
- No setup process requires Frixel to access the learner's machine or secrets.
---

## 10. Strategic update — November 2026

### Environment setup as an engineering capability

Onboarding should teach learners to select, install, configure, verify, and troubleshoot their development tools. It is not merely a list of download links.

Each guide should state:

- supported operating systems and tested versions;
- hardware and storage assumptions where relevant;
- installation commands and their source;
- how to verify successful installation;
- common failure modes and recovery steps;
- how to update or uninstall safely;
- security guidance, including secrets and trusted package sources;
- the expected final environment state.

Use OS-specific paths where required. Do not assume all learners use Windows or that all use Linux. Prioritise the environment required by the course and avoid making optional tools mandatory.

### Platform literacy

Teach the learner why a tool is used, what alternatives exist, how to evaluate trade-offs, and how to leave or migrate a platform. A course may prescribe one supported path for reproducibility while explaining the decision and listing viable alternatives.

The platform catalogue and selection rubric are defined in [10 - Engineering tools and platform selection](10-engineering-tools-and-platform-selection.md).
