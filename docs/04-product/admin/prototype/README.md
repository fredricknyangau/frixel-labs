# Admin v1 prototype

`admin-console.dc.html` is the clickable v1 prototype designed on 2026-11-08. It is a **visual and behavioural reference, not code to ship**.

- Format: a Design Component file (HTML markup with `{{hole}}` template bindings and a small `DCLogic` class). It needs the design canvas runtime (`support.js`) to render, so open the live canvas (private to Fred) or read the markup directly.
- All data in it is sample data (`example.com` addresses). No real learners, metrics or health checks.
- Screens: sign-in, TOTP, Overview, Academy access requests, invites, learners, Leads, Products, Brand, Team & access, Audit log.
- Behaviour worth keeping: confirm-with-reason dialog for every destructive action; step-up TOTP on suspend; duplicate pending invite is refused with a clear message; "already decided" on a second approval; every action writes an audit row and shows its request ID in a toast.

## Known gaps versus the build brief

- No **Submissions** screen (review, capstone defense recording). Build it with the same table + detail + confirm pattern.
- Roles in the prototype's Team screen (`owner`, `academy_manager`, `viewer`) are illustrative. The build uses the existing `learner | instructor | admin` roles with a code-level permission map (see [../README.md](../README.md) §4).
- Prototype sessions and products are hard-coded examples.

Where the prototype and [the build brief](../README.md) disagree, the brief wins.
