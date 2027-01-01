# Home Tongue — living PRD v0.2
**Project:** HACKMAS-001 | **Date:** 2026-12-30 EST | **Status:** owner Concept Lock approved; integrated local candidate, private preview pending. **Owner:** Faadil Boussari. **Repo:** Faadil1/home-tongue. Internal deadline 2027-01-01 20:00 EST, official before 2027-01-02 03:00 EST. No deployment or submission authorization implied.

## Problem & intended users
People can remember a relative's description of a practice without knowing what to do when conditions change. The contributor repeatedly explains exceptions, while recordings and checklists don't expose the gaps or revise outdated conclusions. Home Tongue helps adults apply and retransmit a specific person's conditional know-how and seeks to reduce repetitive contributor questions. First wedge: one low-risk personally authored practical routine, finite condition/exception space. French or English explanation; Yoruba anchor optional, permission and transcription verification first. No universal cultural claims. Learner JTBD: try a routine in a new situation, identify rules and why, ask when uncertain. Contributor JTBD: correct once and see which practice outcomes need revisiting. Baseline WhatsApp audio + shared checklist. Benefit/demand unvalidated. Competitors Bus Factor, Efie, Vocamily, ShadowBox; delta selective version invalidation plus contributor effort, not generic voice learning.

## Promise & experience
"Learn to carry someone's knowledge forward, even when the situation changes." In <15s a judge chooses fictional demo, listens to source, and answers an unseen case without signup. Explicit fixture-only solo role-switch. One condition changes the answer; Ask option. Contributor reviews attempt, records correction and approves structured meaning. Immediately show what changed, what remains supported and new challenge. After actual scheduled wake, agent picks a useful unresolved question, benefit versus estimated effort. Learner explains corrected principle in new situation and receives contributor review. No claim transcript proves physical competence.

## Mechanism
Versioned contributor assertions, finite rule domains, provenance to consented source, explicit conditions and exceptions, human approval (not cryptographic identity), historical evidence with current status. SQLite transaction changes current pointer, dependent evidence and pending missions; evaluate affected context against old/new; preserve unaffected evidence with original version; invalidate changed outcomes; schedule bridge challenges. Missing/unknown/contradictory/unapproved/revoked source -> abstain. Hypothesis space may guide one question by expected effort/information gain; identified hypothesis is proposal, never authorized truth. Persist question history, responses and provenance. No repeated notification flood. Cap candidates and use bounded entropy fallback. No estimate of real minutes saved. Corrections/revocation explicit; event idempotency; outbox retries; last-good state.

## Product surfaces
Workshop: short capture/import, transcript with uncertainty, edit and approve condition/exception, provenance/revoke.
Practice: situation, source audio, answer/why/ask, optional voice, correction status.
Living memory: version diff, linked evidence, review affected claims; unchanged items preserved.
Handoff: next useful question, teach-back review, export and activity timeline. Four connected views, not general LMS. Start directly in mission, mobile-first English judge UI, French if feasible.

## Scope
MUST: one actual Sprite 2, actual Deepgram Sprites gateway, durable SQLite, approval, attempt/oracle, changed/unchanged evidence, new contrast mission, integrated persistent question selector, provenance, abstention, consent/revoke and local derived data cleanup, actual cron exec separate from manual trigger, fixture-only isolated judge sessions, abuse caps, retry/pending state, README/evidence. 
SHOULD: voice both roles, source snippets, accessible JSON export, fixture paths, cost-aware question policy, evidence timeline.
MAY: second low-risk fixture; multilingual anchor or visual evidence.
MUST NOT: Box dependency in current scope, paid LLM needed for core, culture/pronunciation grading, fake family memories, minor data, high-risk instructions, auto cultural rule activation, public personal recordings, unbounded generation, external posting/submission without approval.

## Architecture
Single Sprite 2, Python standard-library core and lightweight HTTP frontend, SQLite durable disk, private fixture media, short requests and auto-sleep. Deepgram discovered inside sprite using sprite-env; prerecorded HTTP POST /v1/listen, validate audio size/duration/language and provider retention opt-out if verified; credentials remain in gateway, no WebSocket assumption. Restrict grant to one Sprite and required paths. Transcript supports draft/re-reading, not skill verification. Record status without secrets/audio in logs. Actual scheduled exec, after sleep_if_woken, timestamped receipts; manual trigger never labeled cron. Revoke immediately blocks derived missions and removes local content subject to snapshots/provider retention; no guaranteed external/physical erasure. GitHub governance only; Box deferred.

## Safety, privacy & cost
Owner-authored or licensed fixture audio only; no real personal recordings public mode by default. Isolated sessions, private role tokens checked server-side; solo judge role switch explicitly fixture only. Escape text; no arbitrary paths or untrusted code execution, cap input/rate; recordings not publicly accessible via predictable URLs. Consent to provider transfer, manual text fallback. One Sprite, proposed initial spend cap 0.75 USD list price (confirm availability and sufficient credit); verify January reset and 7-day credit expiry. Spend cap excludes some costs and can cause 503. No card, payment, plan upgrade, paid API without separate authorization including micro-test consuming provider credit. Short job, no busy-wake. Monitor until notification window Jan 4–7.

## Acceptance gates
Q0 (core PASS; least-privilege connector policy still open): flyctl >=0.5.34, login, Sprite 2 availability, credit and spend limit visible. Real gateway Deepgram test on synthetic permitted clip and real cron exec receipt. Costs separately approved. No credential sharing.
Q1: 48 fixture contexts / 32 unseen fixture contexts verified; selective invalidation, no stale missions, persistent IDs, conflict/unknown/revoked abstention, tamper/replay tests.
Q2: compare cost-aware and entropy baselines, preserve strict-median failure; no invented answers; persist author response and idempotent jobs. No universal superiority claim.
Q3: under 15s first action; under 90s solo success → failure → correction diff → unseen challenge → abstain → persisted state; genuine cron independently shown. On transcript failure honest pending/manual fallback.
Q4: real Sprite URL, real connector and cron, sleep restart, fixture isolation, no secrets in repo/logs, abuse limits, mobile/desktop, budget/recovery.
Q5: clean commit, CI, README, fixture provenance, code and demo link, honest limits, solo judge run, post/form separately approved. 
Metrics: zero revoked/unapproved rule use or duplicate replay; 100% fixture oracle fidelity; compare changed-case coverage with rule-aware/static baseline; report ties; synthetic effort not human time. Human benefit and demand need later testing, no recruitment prerequisite. DoD: all MUST and gates verified or explicitly unmet with owner decision. No promotion as complete if runtime missing.

## Delivery & ownership
Faadil: accounts, credentials entered in official console, grants, content approvals, budget, final Lock, submission. ChatGPT/build agents: specs, tests, branch PRs, local build, runtime plan/evidence, no spending authority. Dec 30 Q0 and end-to-end slice, integrate state and questions; Dec 31 four surfaces, live/negative/boundary/recovery tests; Jan 1 freeze and verification before deadline. Behind: cut second domain, embellishments, keep rule approval/correction/new scenario/consent/connector/cron. If Q0 fails and no authorized route, hold claims; backup Living Edition.
## Version history
v0.1: proposed after HT-R1 and HT-R2 tests; Box deferred due to signup; Fly and Deepgram welcome balances visible in screenshots. Not concept-locked; no runtime claims.


v0.2: owner approved GO BUILD after Q0 core runtime qualification. First wedge locked to fictional paper-parcel routine in English; actual contributor/learner role isolation is sandbox session isolation only, not real-user identities. Fixture audio device speech and optional consented voice recording. Application candidate and local tests in docs/BUILD-R4.md; actual remote and browser verification pending. Box and Yoruba deferred; no public promotion authorized.

v0.3: HT-R5 preserves the mechanism and expands the bounded authoring schema to four binary conditions and three contributor-defined actions, with a fictional household welcome example as default and legacy paper compatibility. Custom authoring uses a separate session and no seed attempts; no real identity or unrestricted cultural inference. Product gates unchanged.

### R6 — Independent practice and bounded human requests
Independent learner practice is the default after a contributor-approved source exists. A wrong decision creates targeted practice, not a required human review; new cases first, explicitly labelled rehearsals/rechecks afterwards. Teach-back can remain self-practice or be voluntarily sent to the contributor. A pending human question/review does not block the next eligible case. New custom practices opt in to exploratory questions; the fictional demo starts enabled. Human authority remains mandatory for new rules and corrections. A fixed fictional English welcome narration may be synthesized using the existing Deepgram gateway only on explicit request, cached, max three attempts per database; original recordings always take precedence. No replacement family voice, no new spend authorization, no claim of live TTS until verified. Health schema 3 and versioned frontend assets reduce stale-preview mismatch.

### R7 — contrast-based transfer
A correction should produce a pair of unseen contrasting contexts where possible: one changed and one unchanged, with different expected choices. Prefer the same previous answer and minimum changed conditions; do not label repeats as new. Track both choices separately, preserve version, bounded rechecks and withdrawal. The pair measures consistency with approved rules only, not actual transfer of human competence. The scheduled worker can prepare the next case without contributor feedback.
