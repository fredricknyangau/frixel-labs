# Academy management: run log

The agent appends one entry per finished part (backend or frontend of a slice), newest at the bottom. On resume after a usage-limit pause, read this file first.

```text
## <YYYY-MM-DD HH:MM EAT> · slice <A|B|C|D> · <backend|frontend|pr> · <done|blocked|question>
Branch: <branch> @ <short sha>
What: <one or two lines>
Checks: <commands run and their real results>
Next: <what the next part starts with>
Needs from Fred: <none | question>
```

---

## 2026-11-12 · setup · done
Branch: n/a
What: brief, contract and build prompt written; decisions recorded in README.md.
Next: slice A backend (step 0 of build-prompt.md).
Needs from Fred: none
