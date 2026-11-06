## A. Browser redirects (final URL after following 308s)
- OK  http://academy.localhost:3000/services -> http://site.localhost:3000/services (statuses 308,200)
- OK  http://academy.localhost:3000/contact?x=1 -> http://site.localhost:3000/contact?x=1 (statuses 308,200)
- OK  http://academy.localhost:3000/work/kukufiti -> http://site.localhost:3000/work/kukufiti (statuses 308,200)
- OK  http://site.localhost:3000/academy -> http://academy.localhost:3000/ (statuses 308,200)
- OK  http://site.localhost:3000/academy/paths/postgresql-foundations?a=1 -> http://academy.localhost:3000/paths/postgresql-foundations?a=1 (statuses 308,200)
- OK  http://site.localhost:3000/login?next=%2Flearn -> http://academy.localhost:3000/login?next=%2Flearn (statuses 308,200)
- OK  http://site.localhost:3000/invite/abc -> http://academy.localhost:3000/invite/abc (statuses 308,200)
- OK  http://academy.localhost:3000/academy/privacy -> http://academy.localhost:3000/privacy (statuses 308,200)

## B. Learner loop on the Academy host
- invite link host: http://academy.localhost:3000
- OK  next=https://evil.example/x -> http://academy.localhost:3000/learn
- OK  next=//evil.example/x -> http://academy.localhost:3000/learn
- OK  next=/\evil.example -> http://academy.localhost:3000/learn
- OK relative ?next= honoured: http://academy.localhost:3000/learn/capstone/postgresql-foundations-capstone
- session cookie: domain=academy.localhost httpOnly=true sameSite=Lax secure=false; cookies visible to the company host: 0
- OK capstone: project created, stage 1 submitted
- OK lesson -> quiz -> complete
- Back-to-Frixel-Labs href: http://site.localhost:3000/
- header before sign-out: Dashboard Subdomain Learner Sign out | url http://academy.localhost:3000/learn/courses/relational-foundations/tables-rows-and-keys
- OK after logout /learn -> http://academy.localhost:3000/login?next=%2Flearn

## C. Link audit
- 22 unique links checked from 11 pages; problems: 0
  - 200 http://site.localhost:3000/
  - 200 http://site.localhost:3000/services
  - 200 http://academy.localhost:3000/
  - 200 http://site.localhost:3000/company
  - 200 http://site.localhost:3000/contact?engagement=general
  - 200 http://site.localhost:3000/contact?engagement=architecture-review
  - 200 http://site.localhost:3000/contact?engagement=technical-audit
  - 200 http://site.localhost:3000/contact?engagement=build
  - 200 http://site.localhost:3000/work/frixel-connect
  - 200 http://site.localhost:3000/work/kukufiti
  - 200 http://academy.localhost:3000/request-access?course=relational-foundations
  - 200 https://dev.to/fredricknyangau/modular-monolith-backend-systems-479l
  - 200 https://coderlegion.com/20040/modular-monolith-system-architecture-paradigm
  - 200 http://site.localhost:3000/contact
  - 200 http://academy.localhost:3000/login
  - 200 http://site.localhost:3000/privacy
  - 200 https://fredricknyangau.vercel.app/
  - 200 http://site.localhost:3000/contact?engagement=academy
  - 200 http://academy.localhost:3000/privacy
  - 200 http://academy.localhost:3000/request-access
  - 200 http://academy.localhost:3000/paths/postgresql-foundations
  - 200 http://academy.localhost:3000/courses/relational-foundations
