# 11 - Research, Positioning and Market Gaps

**Status:** Accepted product direction (decided by Fred, 2026-11-06)
**Priority:** P0. This document supersedes earlier Academy docs wherever they conflict.
**Source of the feature list:** Fred's handwritten list, `assets/fred-feature-list-2026-11-06.jpg`.
**Design reference:** `.handoff-reference/academy/concept/study-session-concept.dc.html`, a clickable concept Fred approved. It's an HTML prototype file; the visual spec is in section 4.

## 1. The product in one sentence

> Frixel Academy teaches you how to study like an engineer, then makes you prove it by shipping a real system and defending every decision.

## 2. Fred's 11 features: decisions

| # | Feature | Decision | Evidence |
|---|---|---|---|
| 1 | Read aloud | First release. Read one paragraph at a time with the device voice; highlight the spoken paragraph; play button per section | Read-aloud tools helped comprehension for struggling readers (d = 0.35; Wood et al. 2017). Browser voice lists are unreliable, and Chrome has a bug with utterances over ~14 s (Readium notes) |
| 2 | Assessment after each lesson | First release. Hint first; the answer appears after a second attempt or on request | Practice testing is rated high utility (Dunlosky et al. 2013) |
| 3 | Lesson summary | First release, as a recap (sticky note) | Summarising rates low as a standalone technique |
| 4 | Pomodoro | First release. 25/5 by default; 12/3 and 50/10 available; server timestamps | Systematic breaks cut fatigue and distraction with the same output (Biwer et al. 2023) |
| 5 | roadmap.sh-style map | First release, as a radial mind map plus a list view, and "add a twig in your own words" | Concept maps g = 0.58; building your own g = 0.72 vs studying one g = 0.43 (Schroeder et al. 2017) |
| 6 | Pick a learning method | First release. Six evidence-based methods; a 3-session trial; "did it help?" shown next to quiz results; "make it my default" | Learning styles have no evidence (Pashler et al. 2008) |
| 7 | Handwritten UI | First release. Kalam for lesson body text, Caveat for titles and notes, JetBrains Mono for code; Plain reading (Inter) offered at onboarding and saved per account | Fonts don't improve memory (Geller & Peterson 2021); italic/slanted fonts slow dyslexic readers (Rello & Baeza-Yates 2013) |
| 8 | Intro for people new to tech | First release. "Start here" setup checklist; laptop needed for setup and capstone | Most learners use phones (52.3M smartphones on Kenyan networks, CA via Citizen Digital, Oct 2026) |
| 9 | AI as an assistant | First release, as a curriculum module: ask precisely, verify, know when not to use it, disclose use | Unguarded GPT-4 raised practice scores 48% but cut exam scores 17%; a hint-only tutor caused no harm (Bastani et al., PNAS 2025) |
| 10 | Chatbot / AI summaries / 1:1 | Later. A hint-only, rationed course tutor first (CS50 Duck model); human office hours when capacity exists | CS50 Duck: 50,000+ users at ~$1.90/student/month, with guardrails and human review (Liu et al. 2024) |
| 11 | Plan → Pomodoro → quiz → journal | First release, as the core study session; every step skippable | Self-regulated learning cycle: forethought → performance → reflection |

## 3. Market gaps Frixel addresses (first release)

| Gap | Evidence | Frixel response |
|---|---|---|
| G1 Lack of experience | Graduates wait 11.6 months on average for a first job; 25.3% find work within 6 months (Rio Times, Kenya ICT skills gap 2026) | Capstone on a realistic client-style brief, reviewed like client work |
| G2 Can't work without supervision | Employers: "a degree alone is not the test" (same source) | Self-directed habits taught on purpose: study system, debugging scenarios, doc-reading tasks, verifying AI output |
| G3 Skills mismatch | Employers "can't find the right people" (KPC/PLP fellowship, TechTrends KE, Sep 2026) | Every lesson outcome maps to a real engineering task (competency map) |
| G4 Breadth over depth | Software engineering tops engineering demand; 1 in 5 firms have unfilled vacancies (FKE survey of 521 firms) | Production depth in every path: data integrity, testing, failure handling, security basics, operations |
| G5 Self-paced dropout | Low MOOC completion with "no improvement over six years" (MIT, The MOOC Pivot) | Session structure, weekly study plan, spaced review queue, a gentle "welcome back" re-entry; no streak penalties |
| G6 Cost barrier | ALX about $5/month vs bootcamps KES 75K–200K | The Academy is free during the pilot. No pricing, payments or willingness-to-pay questions until Fred decides otherwise |
| G7 Communication and problem-solving | Named by employers as missing | Capstone defence, written decision records, "explain it" journal and quiz prompts |
| G8 AI-era judgement | Programmes ban AI or let it do the work | AI module now; tutor later; AI-use disclosure in the capstone |
| G9 Credentials employers can't trust | Certificates show attendance, not ability | Opt-in public proof portfolio: shipped system, rubric results, decision records |
| G10 Outcomes nobody can check | Selective stats; no public vacancy data | Public outcomes page with real aggregate pilot metrics and small-number suppression |
| G11 Access off laptops | 40.5% internet use; phones dominate | Phone-first reading/quiz/journal, light pages, drafts survive bad connections |

**Out of scope:** job placement at scale, large-scale free training, basic computer literacy, and any pricing or payments (the Academy is free while in pilot; decided by Fred 2026-11-06).

## 4. Visual spec: the engineering notebook

- Notebook paper: cream (#F4F0E4) with ruled lines every 32 px (#C7D3EC) and a red margin line (#E7A3A3); blue ink (#1F2A5C); red-pen margin notes (#B4361F); lime highlighter (rgba(198,241,21,.7)) as a marker stroke behind words. Alternative theme: dark graph paper (#121212, 24 px grid, white ink, lime margin notes).
- App chrome stays Frixel: canvas #000/#0A0A0A, accent #C6F115, Inter UI text.
- Fonts: Caveat (titles, margin notes, sticky notes, journal); Kalam (lesson body, 19–20 px, 32 px line height on the rules); JetBrains Mono (code, commands); Inter (UI and Plain reading).
- Elements: hand-drawn boxes for definitions (irregular border radii), dashed "Think first" boxes with reveal, a rotated yellow sticky note (#F7F3A6) for the summary, slightly rotated margin notes, numbered session tabs (00 Start here, 01 Map, 02 Plan, 03 Method, 04 Study, 05 Quiz, 06 Journal), a focus timer in the header.
- Mind map: course in a hand-drawn bubble at the centre; topic branches on curved lines; lesson twigs; the active branch in lime, optional topics dotted, completed topics crossed out; "you are here" note; a list view always available.

## 5. Measures for the pilot

First-attempt vs one-week-delayed quiz results; session-flow use vs delayed results; methods kept vs scores; Plain reading adoption; capstone explanation and change task; dropout point per learner. Never report engagement or completion alone as learning.

## Sources

Dunlosky et al. 2013 (APS summary) · Pashler et al. 2008 · Biwer et al. 2023 · Geller & Peterson 2021 · Urry et al. 2021 · Rello & Baeza-Yates 2013 · Schroeder et al. 2017 · Nesbit & Adesope 2006 · Wood et al. 2017 · Readium speech notes · Bastani et al. 2025 · Liu et al. 2024 · Zindua School comparison · McTaba Labs guide · DataReportal Digital 2026 Kenya · Citizen Digital (CA data, Oct 2026) · Rio Times Kenya ICT skills gap 2026 · TechTrends KE (Sep 2026) · MIT The MOOC Pivot. Full links in Fred's research report.
