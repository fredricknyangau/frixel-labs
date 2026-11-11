# Admin v2 prototype

Exported from the Claude Design canvas **Frixel Admin v2** on 2026-11-11 (live canvas, private to Fred: https://claude.ai/artifact/GRac8DdWqJfjZcUG97dTSt). A **visual and behavioural reference, not code to ship**.

| File | What it is |
|---|---|
| `Main.dc.html` | Clickable console: switcher, sidebar, ⌘K, Home, Products, Team & access, Audit log, Settings, Academy (overview, requests with drawer and batch, invites, learners, learner detail, submissions), Website leads, Brand, Connect and KukuFiti pre-launch, confirm dialogs, toasts |
| `Foundations.dc.html` | Tokens, type, controls, the seven primitives, destructive-action ladder, empty states |
| `Mobile.dc.html` | 390px triage: queue and approve sheet |
| `canvas.json` | Canvas layout index |

Notes:
- Design Component format (HTML + `{{hole}}` bindings + a `DCLogic` class). It renders only in the canvas runtime; read the markup directly for layout, spacing, copy and states.
- Images use canvas-only `/_blob/…` URLs. In code use `docs/05-design/brand-source/frixel-logo.png` and `apps/admin/src/app/icon.svg`.
- All data is sample data (`example.com`).
- Where this prototype and [the v2 brief](../README.md) disagree, the brief wins (for example "Sessions completed" becomes "Lessons completed").
