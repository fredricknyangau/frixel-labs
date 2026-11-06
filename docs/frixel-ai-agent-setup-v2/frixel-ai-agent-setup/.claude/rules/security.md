---
paths:
  - "apps/**/*"
  - "packages/**/*"
  - "infra/**/*"
  - ".github/**/*"
---

# Security rules

- Treat all external input and model-generated output as untrusted.
- Never expose secrets, tokens, credentials, private keys, or `.env` contents.
- Do not weaken authentication, authorization, validation, CORS, CSRF, rate limiting, or tenant isolation.
- Enforce authorization on the server for every protected resource.
- Avoid logging secrets or unnecessary personal data.
- Do not add telemetry that sends sensitive data to third parties.
- Report security-relevant trade-offs and do not silently suppress security tests.
