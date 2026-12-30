# HT-R5 — Product depth and guided experience (2026-12-30)
Owner approved continuation after private R4 screenshots. Preserve the Living Knowledge Engine, no new provider, no public deployment or submission.

## Changes
- A first-use fictional household hospitality scenario: the guest's preference, timing, room and visit duration. The original instruction states the household's own explicitly fictional preference; a contributor can amend it for quiet guests in a busy room. No claim about a real culture.
- Existing paper sandbox continues to work using its legacy schema. New sessions start with hospitality.
- Create a separate practice from four two-value contributor-defined conditions and three action labels. The first condition maps its two values to two explicit initial actions. The third action is not authorized until a correction. The contributor writes or optionally records a source, reviews the transcript, and approves. New custom practices have no seed history. Opening a new practice creates a separate session; old session data remains until its expiry, but the UI cannot return to it. Export first if needed.
- Session-specific domain schema drives the oracle, correction, map, unseen cases and hypothetical question selector. Schema included in hash for new domains; legacy hashes retained. Corrections bind to current version in the browser. Source notes and clips are not cryptographically signed (hash is integrity evidence of the rule, not identity).
- Guided decision-first screen with source playback, step progression, clear transition to correction/teach-back, before/after impact, descriptive scenario cells, explicit approve/adjustment buttons. Text fallback retained.
- New source audio can be moved from current sandbox to new sandbox only if unreferenced; no new external provider calls outside the existing consent and gateway path. Revocation removes custom labels and context from active state.
- Synthetic solver weights remain illustrative, not actual human effort. There is no unrestricted semantic extraction, automatic cultural assessment or multi-user real identity.

## Verification
Local: 8 integrated tests PASS, 5 earlier experimental tests PASS, JS syntax PASS. HTTP tests cover welcome correction 4/16 affected, 3 previously supported attempts review-required and 1 retained; custom schema persisted across JSON storage, initial/changed oracle, unseen bridge, stale authority rejection, worker invocation and withdrawal. Local tests do not prove live gateway, scheduled Fly event or human learning. Chromium launcher exists but underlying executable missing; interactive browser/mobile QA pending. No real family data.

## Owner private preview
Pull the branch from the earlier clean clone and run scripts/preview.sh. Existing paper session can use Choose or create a practice → Open example; private/incognito new session defaults to hospitality. Export current session first if wanted. Choose Offer a quiet seat and let them settle, submit, Review with contributor, approve prepared exception, verify before/after and 3/1 counts, try new case, choose Ask where they would feel most comfortable before seating them, teach back, explicitly approve. Test unsupported case and use disposable session for withdrawal. Record a fictional non-personal English sentence with consent; check genuine gateway receipt. Schedule application cron separately per BUILD-R4.md, using one-shot first.
No public exposure until connector policy, abuse limits, live gateway, scheduled job, browser mobile and budget through judging are verified.
