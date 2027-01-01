# HT-R7 — transfer contrast and autonomous practice
2027-01-01 EST. Owner reported R6.1 live Aura-2 nine-second playback success; no independent audio quality evaluation.

## Product
- A contributor correction now builds a contrast pair from **unseen** contexts: one affected by the revision, one unchanged, with different current answers. Prefer same previous answer, then minimum condition distance. If no eligible pair, continue normal practice; never fabricate holdout evidence.
- Next missions exercise the changed case then the unchanged neighbour; afterwards bounded rechecks of missed pair members. Decision ledger reports current-version matches, not cultural or physical competence. New correction supersedes the prior contrast; withdrawal clears it.
- Compact welcome, prominent decision, context story for fictional welcome, natural source voice retained, visible transfer card and differing conditions, agent activity. No new service, no new external provider requests by builder. Schema 4, versioned assets.
- Worker can independently prepare the second case and question; application receipts identify worker vs manual UI, and Fly schedule metadata is required to corroborate genuine scheduled wake.

## Verification
17 product tests pass: original voice/cache and state checks, pair construction, wrong answer and retry, no eligible contrast, cron worker preparation, persisted HTTP progress, withdrawal. JS syntax, shell syntax and server-state template smoke passed. Actual Chromium executable missing in builder environment; no screenshot or interactive browser claim. Existing five experimental tests are unchanged and were previously passing, not rerun in this pass.

## Owner runtime gate
1. Pull draft branch; run scripts/preview.sh (authenticated only; existing data and cap retained).
2. Open fresh private session. Try initial answer, Contributor → approve prepared exception → Living memory → next case. Choose revised action (ask guest where comfortable); continue to unchanged neighbour (quiet seat if room calm). 2/2 only after both choices match approved version. Save solo teach-back, test unsupported case.
3. On a fresh session with a submitted case and no pending next case, run scripts/qualify-worker.sh. Wait until scheduled run, get JSON, pause it. Refresh Teach back execution evidence and Practice. Compare app receipt to Fly last_scheduled_at/last_exit_code; do not manually trigger for this proof. One wake, credit usage possible. Check spend-limit and remaining credit; ongoing daily automation only after explicit owner decision.
4. Public access, final security/budget gate, submission remain pending. No merging or publication.
