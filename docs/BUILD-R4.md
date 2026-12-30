# HT-R4 — owner Concept Lock and first integrated product candidate
2026-12-30 EST. Owner explicitly approved GO BUILD after Q0 runtime qualification. Product lock: Home Tongue — Living Knowledge Engine. One safe fictional adult paper-parcel routine; English voice explanation. No generalized cultural, pronunciation, or physical competence claims. No Box, paid model, or real family data. Product preview only; no public promotion/submission authorized.

## Implemented locally
- Four connected views: Practice, Workshop, Living memory, Handoff. Initial seed activity marked synthetic. Finite 16-context oracle; version/hash provenance, explicit correction approval; stale missions invalidated, only changed previously supported attempts marked review required; next unseen changed case prioritized. Unsupported cases abstain.
- Contributor-approved corrections from a condition/action editor and source note; optional voice input transcribed via the real Sprites gateway when deployed; source and learner clips stored scoped to the session. Initial source playback uses clearly labeled device speech, not a real elder.
- Handoff teach-back and human review; explicit hypothetical exception models, bounded exact expected-effort question selection with entropy/effort fallback; answer narrows hypothesis candidates but never activates a knowledge rule. Real application cron entrypoint, manual UI explicitly distinct. Daily spacing and pending-question guard. Application cron still needs verification on Sprite.
- SQLite serial mutation transactions, random session + CSRF, idempotent request IDs, approval gates, finite input/audio quotas, 25-second PCM WAV validation, gateway discovery with no API key, fixture consent, local audio/derived-text withdrawal. Explicit privacy limitation: snapshots and external copies not guaranteed erased. The sandbox has no real contributor identity verification; its role switching is deliberately fictional.
- Text fallback when live provider unavailable. No claims about actual learner learning or cultural validation.

## Tests & known limitations
Local: 6 integrated unittest cases PASS (including real local HTTP request/session/replay and worker invocation); 5 original engine tests PASS; JS syntax PASS. G2 strict median failure preserved, G3 synthetic solver results preserved. Browser environment Chromium executable missing; visual and interactive browser acceptance NOT run. App's provider path and cron not yet executed on Sprite; Q0 primitives tested by owner separately. Tests call the worker locally and do not establish a genuine remote schedule. Preview health endpoint does not test provider.

Before public: verify restricted connector policy, public threat/abuse hardening (session cap 200 and per-session action limit are basic, not IP admission control), audio recording and consent on actual phone/browser, sleep and restart, live cron, max quota and failure recovery, correct mobile rendering, real cost headroom and judging window. One fixture only. User-created rules limited to four declared fields. No real-family auth/production GDPR readiness. No real human benefits validated. No API tokens are stored in the repository.

## Owner-run private preview
Use the exact candidate branch/commit. `bash scripts/preview.sh` from a clean clone; command uploads only tracked app files to existing Sprite, registers authenticated HTTP service on 8080, performs local health request. Never sets public URL. Verify Fly credit/sleep/usage. The workflow's service is standard library Python; no package installation required.

Then open the existing authenticated Sprite URL in a browser. Run this judge sequence: initial case → choose guide crease → submit → Workshop → approve default stiff-patterned correction → Living memory (4 changed contexts, seeded prior affected and unaffected) → try next case → choose reverse face → submit → unsupported case → Handoff teach-back and review. For voice use only a synthetic original phrase and explicit consent; verify Deepgram LIVE indicator or honest failure fallback. Separate incognito session should start v1 when URL is later approved public. Revoke a disposable sandbox and verify access blocked.

Real scheduled application job (after owner accepts preview):
```
fly sprites automations create home-tongue ht-consolidation --cron '*/15 * * * *' --timezone America/Toronto --exec --after sleep_if_woken --timeout 30s -- /bin/sh -c 'cd /home/sprite/home-tongue && HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite python3 -m app.server cron'
```
Open a fresh session or approve a correction, do not press manual, close browser, wait for scheduled time. `fly sprites automations get home-tongue ht-consolidation --json`; reopen Handoff and verify cron_exec receipt. Reassess frequency after demo; use pause to stop unnecessary consumption. Do not claim a manual worker invocation is a scheduled run. No automatic user notifications.
