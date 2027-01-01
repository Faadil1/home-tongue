# HT-R15 — Living Knowledge Agent & competitive advantage

**Status:** local qualification, candidate branch only. Base: `a383698deff4dee8638aba865fb7625ecbbd78e6` (HT-R13). No deployment, submission, main merge, paid API call or Fly mutation. Deadline checked against [official Hack-mas](https://fly.io/hackmas/): before midnight Pacific January 1, i.e. 02:59 EST January 2, 2027. The previously qualified R13 must remain the release fallback. This report is not evidence of an R15 live deployment.

## Why this iteration
The differentiator is not a bigger dashboard or generic chatbot. It is a recipient learning to apply a family's knowledge under changing conditions, with the contributor still controlling the boundary. A missing exception becomes a specific, reviewable piece of knowledge instead of a note that sits unread. A persistent deterministic worker prepares exercises and questions; a learner can continue without waiting on a second person whenever the record covers the case.

## Competitive evidence (public entrant claims, not reproduced; incomplete field)
| Entry | Demonstrated/reported mechanism | Design implication |
|---|---|---|
| [Bus Factor](https://community.fly.io/t/bus-factor-every-night-my-agent-pretends-one-person-cant-be-reached-hack-mas/29465) | Nightly clean-checkpoint AI stand-in attempts household jobs; missing knowledge becomes a question and new Box note; author reports 4/8 to 8/8. | Strongest collision in family continuity and visibly autonomous testing. Do not claim first family agent. Our subject is the human learner, with explicit applicability scope, changed-vs-unchanged transfer, not executing jobs on behalf of a missing person. |
| [Shelf Elf](https://community.fly.io/t/shelf-elf-a-grumpy-caretaker-talks-you-warmer-and-colder-to-a-real-book-hack-mas/29445) | Voice plus camera-assisted physical book retrieval, four connectors, explicit refusal when catalogue record missing. | Stronger multimodal connector story. Home Tongue must show the approved voice causing a persistent change, not merely audio playback. |
| [Deadline Shepherd](https://community.fly.io/t/deadline-shepherd-a-money-deadline-agent-on-a-sprite-hack-mas/29474) | Scheduled deadline detection, SQLite and restricted custom connector. | Show actual worker receipt separately from manual action and speak honestly about our permission boundary. |
| [AppealClock](https://community.fly.io/t/appealclock-your-evidence-on-the-clock-hack-mas/29499) | Box evidence classification/timeline for follow-up or appeal. | Provenance needs to change actual behavior, not only appear in a timeline. |
| [SweaterDuty](https://community.fly.io/t/sweaterduty-an-ugly-sweater-duty-agent-on-a-sprite-hack-mas/29433) | GitHub-based ranking with knitted metaphor. | Textile imagery alone is not unique; tie the stitch to inference, authority and practice. |
| [Devon Canary](https://community.fly.io/t/hack-mas-without-a-credit-card/29495) | Author reports free credit exhausted and entry down. | Do not risk the already working stable deployment or treat free compute as unlimited. |

This is a directional public comparison, not a jury rubric, independent competitor runtime audit, ranking, or complete submission census. Other entrants may have similar capabilities.

## Implementation and decision boundaries
- Existing four-binary-axis table remains 16 base contexts, three authorized action labels plus ASK. R13's contributor-authored rule, conflict handling, versioning, correction ripple and contrast-transfer pair remain intact; custom template still available. No claim of unrestricted ontology or general-purpose AI.
- Learner focus: latest unresolved **non-seed**, actual failed base attempt guides mission choice and breaks otherwise equal expected-effort / entropy question scores by context distance. Cache keyed by focus. It does not override better information-gain candidates. Existing receipts preserve source labels.
- Discovery: visitor flags an exact unsupported case (one recorded unknown axis and three known values). Casefold and normalize the named unknown; duplicate questions reuse the gap. An unapproved gap never changes knowledge. A note alone remains informational; choose an explicit existing action to activate an extension. No extrapolation to neighboring contexts or entire culture.
- Contribution: existing consent-gated voice recording uses the existing Deepgram connector integration in solo sandbox; transcript may suggest an action, never authorizes it. Contributor must explicitly approve decision, note and current version. Linked contributor desk supports text approval only. Existing per-session media scope is enforced; original recording is playable on the approved source. SHA-256 binds the structured approval, version/base hash and media identifier, not the audio bytes; not a digital signature or verified contributor identity.
- Patch lifecycle: bounded per-cloth gap collection (24); exact context lookup; approved patch separate from base table; after base correction all dependent patches are historical until explicitly reapproved under new base. Withdrawal revokes and removes local gaps/clips; no external deletion guarantee. Repeated manual/scheduled runs do not duplicate pending work. Queue limits each patch to three tries; correct response completes it. Agent prepares at most one pending patch exercise per cloth, separately from existing base question/mission queue.
- Fabric: new exact-context stitch and state indicators distinguish recorded, supported and historical; base 16-cell fabric stays meaningful. The practice CTA opens a specific queued exercise; revealing its source is optional, so extension practice is learning/recall, not a blind assessment.
- Persistence: additive JSON inside existing SQLite state schema 5; no new tables/services, no additional API dependencies, no migration to run. Worker counts prepared patch exercises in its existing run receipt under the same run ID. Public projection shows patch status; stale/malformed patch is excluded. No claim of verified downgrade of R15-written DB under R13; checkpoint before any later preview.

## Evidence
Local fixture-only test suite: **64/64 product/HTTP tests (55 baseline + 9 new), 5/5 solver tests and 3/3 JavaScript syntax checks passed**. Run from repo root:
```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node --check app/static/app.js
node --check app/static/cloth.js
node --check tests/e2e/r11.js
```

R15-specific tests cover both fictional domains (Nana Rose rice and household welcome), exact patch practice, unknown-neighbor abstention, explicit approval invalidation, malformed fields, hash tampering, old version, withdrawal, normalized duplicates, note-only legacy behavior, capped retry, actual learner-history-dependent selection, unseen changed/control base contexts, private desk authority and replay, worker persistence/dedup and voice mock with retained WAV and removal on revoke. The voice test intercepts transcription with a mocked result; it does not call Deepgram. The two-domain transfer trials responding with the deterministic oracle demonstrate executable assessment logic, **not** human knowledge transfer, retention or demand.

Independent skeptical AI reviewer (not human or external product validation) ran separate probes. Findings fixed: patch practice CTA dispatch; inconsistent worker receipt counting; duplicate/normalization and reapproval behavior. Re-tested unauthorized learner/desk actions, old/stale practice IDs, normalization, worker dedup, fresh reapproval, withdrawal and old desk token rejection. Across 16 distinct real-error histories per domain, four different question indices were selected per domain. No blocker in tested safety path after the fixes; adaptive tie-break is bounded, and exact-context patch practice does not prove generalization.

Browser: added end-to-end patch flow to existing R11 suite. Not executed here: Playwright is present but Chromium executable is missing. JS parsing is not UI testing. No claim of rendered visual polish, browser behavior, live microphone, real R15 Deepgram, real R15 Fly automation, physical device/accessibility validation or human results.

## Owner decision and fallback
1. Before submission, keep R13 stable (previously owner-verified on Sprite: four cached narrations, connector loop and two scheduled runs). Existing evidence is for R13 only.
2. If time allows, use a fresh local checkout and run all tests including `node tests/e2e/r11.js` with a compatible local Chromium/Chrome installation. Inspect R15 patch UI desktop/mobile, keyboard, reload; use one fictional contribution, approve, confirm actual new exercise and sibling abstention.
3. Only after owner authorization, checkpoint the Sprite and preview privately, confirm exact revision, then qualify actual scheduled run and live voice under existing credit policy. Do not deploy R15 just to make the deadline. If any gate fails or time is tight, submit the qualified R13 instead. Public link, post and form require explicit owner action/authorization.
4. Product hypotheses after hackathon: time-to-approved-exception; whether human learner succeeds on genuinely unseen tasks versus voice notes + quiz; whether contributor can answer in under four minutes; usability and recurrence. Test real families only with informed consent. No user recruitment or paid calls in this cycle.

**Competitive recommendation:** R15 improves the load-bearing learning mechanism without replacing the distinctive textile. It is a candidate, not contest-release qualified. Do not sacrifice a functioning submission for an unverified extra feature.
