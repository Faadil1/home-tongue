# Home Tongue — Independent Product Rescue Review (`HT-R8`)

- **Date:** 2027-01-01 (America/Toronto)
- **Branch:** `review/ht-independent-final`
- **Base commit:** `b8c2b1e2f79f345a907df80e1c16604dbda4306f` (mandate commit `88ebd65`)
- **Status:** Ready for **owner preview** (not production, not merged, no cloud mutations or live paid calls executed)

---

## 1. Cold First Impression & Five Most Consequential Issues

Before reading `docs/PRD.md`, `docs/STATE.md`, or `docs/BUILD-R7.md`, the baseline app was run locally on a disposable SQLite DB (`http://127.0.0.1:8765`) and explored cold in a real browser across desktop (`1280×800`), reload persistence, and mobile (`390×844`).

- **Initial hypothesis:** For a household/family learner and contributor. The strongest moment is the **`v1 → v2` selective invalidation diff + 4×4 scenario grid + paired Transfer Challenge (`room: busy` vs `room: calm`)**—it immediately proves the core thesis that one human-approved exception propagates deterministically without rewriting unaffected evidence.
- **Five most consequential issues observed:**
  1. **Broken primary landing CTA:** The brightest hero button on initial landing was `"Try natural AI voice"`, which immediately returned `HTTP 503` in local/unconfigured environments instead of foregrounding the rule and first decision.
  2. **Backwards pedagogy & hidden rule:** `"Read the approved instruction · v1"` was collapsed *below the fold* under the quiz options, forcing a cold judge to answer a scenario before seeing the rule.
  3. **Dead / static interactions & fake role separation:** `"View agent activity"` was a no-op (duplicate `#to-handoff` IDs in DOM); `"Try unsupported case"` revealed a static notice card instead of an interactive abstention test; and the sidebar claimed *"Only the contributor can change an approved instruction"* while inline `Approve` / `Needs adjustment` buttons let the same view self-approve teach-backs.
  4. **Overwhelming telemetry & jargon on the main surface:** Four competing top-level tabs plus phrases like `"Information gain 0.811 bits · effort 1 units · exact expected effort"`, `"Candidate patterns: 24"`, `"synthetic effort weights"`, `"manual_ui"`, and raw SHA-256 hashes cluttered the calm editorial UI.
  5. **State/reload inconsistencies & minor polish bugs:** Reloading dropped the active tab back to `Practice`, hero audio buttons changed appearance after `v2`, badges mixed `NEEDS REVIEW` vs `REVIEW REQUIRED`, and `Save my practice` / `Save & request contributor review` had mismatched button widths on desktop and mobile.

---

## 2. Product Decisions (Removed, Retained, Redesigned)

| Area | Decision | Rationale & Tradeoff |
|---|---|---|
| **Navigation** | Consolidated 4 tabs (`Practice`, `Contributor`, `Living memory`, `Teach back`) → **3 views**: `Practice`, `Rule & Impact`, `Teach & Agent` (plus secondary `Create a practice` link) | Eliminates competing navigation and unites a rule edit with its immediate `v1 → v2` blast radius and 4×4 matrix on one screen. |
| **Role separation** | Added explicit **Sandbox Role Switch** (`Learner` / `Contributor`) in the header with `sessionStorage` persistence | Preserves single-judge solo usability while making sandbox role-switching honest and explicit. Learner mode is read-only for rule edits, reviews, and follow-up question answers. |
| **Practice landing** | Placed **Approved instruction (`v1`/`v2`) visibly above the scenario** with inline `Device voice` + `AI demo voice` controls and `"Submit decision"` as the single primary CTA | First-time judge understands the rule, voice options, and first action in <10s without hitting a 503-prone hero button. |
| **Abstention test** | Replaced the static `"Try unsupported case"` card with an **interactive, dismissible** boundary tester (`unknown` condition & `missing` condition) | Demonstrates genuine server-backed `ASK` abstention without polluting the screen after the user continues practicing. |
| **Navigation bindings** | Replaced duplicate `#to-*` ID bindings with `data-nav="..."` event delegation and `#hash` view sync | Fixes the dead `"View agent activity"` button permanently and preserves the active view across `page.reload()`. |
| **Progressive disclosure** | Moved ML/eval telemetry (`information gain`, `synthetic effort`, `candidate patterns`, SHA-256 hashes, `manual_ui`/`cron_exec` receipts, `Export session JSON`) into a collapsible **`Audit & technical details`** drawer | Keeps the core product humane and plain-English for judges while preserving deep verifiable engineering evidence one click away. |
| **CSP cleanliness** | Removed all inline `style="..."` attributes from `app/static/app.js` and replaced them with CSS classes in `app/static/style.css` | Eliminates the `style-src 'self'` CSP console error found during browser verification. |
| **Backend invariants** | **Retained unchanged** (`app/core.py`, `app/domain.py`, `app/server.py`, `state_schema: 4`, Deepgram gateway contract, SQLite transactional integrity, bounded narration cache) | Preserves every tested backend guarantee, API endpoint, and security invariant without introducing risk. |

Tradeoff: Combining `Contributor` and `Living memory` into `Rule & Impact` means a Contributor editing a rule scrolls past the impact summary first when `v2` is active—deliberate, because the `v1 → v2` impact and contrast pair are the product's strongest proof.

---

## 3. Actual Test & Verification Evidence

### Automated suites (after final polish edits)
- `node --check app/static/app.js` → **PASS** (exit 0)
- `cd experiments && python3 -m unittest test_engine -v` → **5/5 PASS** (0.044s)
- `python3 -m unittest discover -s tests -v` (with `BypassSandbox: true` for loopback HTTP tests; sandbox sets `HTTP_PROXY` pointing to an internal proxy that returns 400 on direct `127.0.0.1` urllib requests) → **19/19 PASS** (5.777s):
  - All 17 original tests preserved untouched and passing.
  - Added `test_static_assets_r8_and_no_duplicate_nav_ids` (checks `?r8`, role switch, 3-view `data-nav`, no duplicate `#to-handoff`, no inline `style="` in `app.js`).
  - Added `test_full_solo_judge_journey_regression` (fresh session → attempt → boundary abstention → `v2` correction → contrast pair → `manual_ui` vs `cron_exec` receipts → teach-back + review → reload persistence → withdrawal).

### Live browser verification (`http://127.0.0.1:8791`)
- *Note:* Port `8766` had an unrelated host `uvicorn` process; verification ran against a clean disposable SQLite DB (`/tmp/ht-rescue-verify.sqlite`) on port `8791`.
- **Desktop (`1280×800`) — PASS:**
  - `Approved instruction · v1` visible above scenario; primary CTA is `Submit decision`; header shows `Learner`/`Contributor` switch and 3 tabs.
  - `AI demo voice` failed gracefully on expected local 503 with fallback copy (wording cleaned up after browser run to avoid repeated `"device voice"`).
  - Decision submission updated session progress (`1/16 · Supported by v1`) while clearly separating `"3 seeded demo decisions shown separately in Rule & Impact"`.
  - Both unsupported-case buttons (`unknown` and `missing`) displayed `"Outside the approved record"`, and `"Dismiss"` hid the result cleanly.
  - `"Open Teach & Agent"` navigated cleanly to `#handoff`.
  - `Rule & Impact` rendered read-only in Learner mode; switching to Contributor and approving `v2` showed `"4 of 16 scenarios changed"`, Before/Now diff, 4×4 matrix (12 green / 4 amber), Transfer check (`Case A` / `Case B`), and unified badges.
  - Completed `Case A` and `Case B` in Practice → Transfer check updated to `Both supported` (`2/16 · Supported by v2`).
  - `Teach & Agent` buttons matched widths (`223.05px` desktop); Learner mode showed `"Switch to Contributor to review"` (no self-approve buttons); Contributor approved teach-back to `v2 · APPROVED`; manual question surfaced in plain English; `Audit & technical details` drawer revealed telemetry, receipts, SHA-256 hashes, and JSON export.
- **Returning session (`page.reload()` on `#handoff`) — PASS:** Preserved both `#handoff` route and full session state (`Contributor` role, `v2`, approved teach-back, queued question, `2 worker receipts`, `Both supported`).
- **Mobile (`390×844`) — PASS:** `html`/`body`/`main` widths all measured `390px` (zero horizontal overflow); 3-tab nav bar (`119.3px × 36px` each); balanced stacked buttons (`328px × 43px` for both `Save my practice` and `Save & request review`).
- **Captured screenshots (final rescued build):**
  - Desktop landing (`#practice` v1): `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_10_shot_1_desktop_landing.png`
  - Desktop `v1 → v2` Rule & Impact: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_26_shot_1_desktop_rule_impact_v2.png`
  - Desktop `v1 → v2` 4×4 matrix: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_28_shot_1_desktop_rule_impact_matrix.png`
  - Desktop Teach & Agent with Audit drawer expanded: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_47_shot_1_desktop_teach_agent_drawer.png`
  - Mobile Practice: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_51_shot_1_mobile_practice.png`
  - Mobile Rule & Impact: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_51_shot_2_mobile_rule_impact.png`
  - Mobile Teach & Agent: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_sandbox/screenshots/step_51_shot_3_mobile_teach_agent.png`
- *Post-verification polish applied:* Removed the 5 inline `style="..."` attributes flagged by CSP `style-src 'self'`, simplified the AI voice fallback text, and mapped `SELF_PRACTICE` / `AWAITING_CONTRIBUTOR` / `APPROVED` / `NEEDS_ADJUSTMENT` in `statusLabel()`. Automated tests re-verified green after these edits; a second browser pass was not re-run purely for the CSS-class move (verified statically by `assertNotIn('style="', js)`).

---

## 4. 60–90 Second Judge Flow (English)

1. **0–15s (`#practice`, Learner):** Read the visible `Approved instruction · v1` (optionally click `Device voice` or `AI demo voice` when live on Fly), pick an action for the first scenario, and click **`Submit decision`**.
2. **15–25s (Abstention check):** Click **`Test unsupported case`** → try an unknown or missing condition → observe **`Outside the approved record — ask the contributor`** → click **`Dismiss`**.
3. **25–45s (`#impact`, switch to Contributor):** Click **`Rule & Impact →`**, switch the header toggle to **`Contributor`**, check the approval box, and click **`Approve & see what changes`**. Immediately see **`4 of 16 scenarios changed`**, the `Before` / `Now` diff, the 4×4 green/amber matrix, and the `Two contrasting cases` (`Case A · Changed` vs `Case B · Unchanged`).
4. **45–65s (Contrast transfer):** Return to **`Practice`**, solve `Case A` (updated rule) and `Case B` (unchanged neighbour) → Transfer check turns **`Both supported`**.
5. **65–90s (`#handoff`, Teach & Agent):** Save a short teach-back with **`Save & request review`**, approve it as **`Contributor`**, optionally click **`Prepare question now (manual)`**, and open **`Audit & technical details`** to inspect information gain, execution receipts (`manual_ui` vs `cron_exec`), SHA-256 integrity hashes, and JSON export.

### Live vs. Seeded Boundaries & Fly Gates
- **Seeded / fictional:** Default hospitality routine (`Welcome someone into our home`), 3 seeded prior decisions labeled separately from session attempts, synthetic effort weights (not measured minutes), and the solo demo `Learner`/`Contributor` role switch.
- **Verified locally:** Deterministic rule engine, selective invalidation, contrast pair selection, boundary abstention, CSRF/replay isolation, PCM WAV narration contract (mocked provider), `manual_ui` vs `cron_exec` separation, desktop/reload/mobile UX.
- **Previously owner-reported (not re-run in this session):** Live Deepgram STT & Aura-2 narration via Fly gateway on the private `home-tongue` Sprite, and minimal Fly scheduled-exec qualification.
- **Still unverified / open for owner:** Least-privilege Deepgram connector scoping (`allow_all` restriction), live scheduled run of `python3 -m app.server cron` via `scripts/qualify-worker.sh`, post-deploy browser smoke test of `?r8` on the private Fly preview, and January spend/credit continuity check.

---

## 5. Files Changed, Deploy & Rollback (Owner-Run Only)

- **Files changed:**
  - `app/static/index.html` (`?r8` cache-busters, 3-tab nav, header Role Switch)
  - `app/static/style.css` (responsive design system, role switch, balanced button groups, CSP-safe utility classes)
  - `app/static/app.js` (rule-above-scenario layout, `data-nav` delegation, `#hash` persistence, interactive boundary tester, collapsible Audit drawer, no inline styles, friendly status labels)
  - `tests/test_product.py` (2 new regression tests; 19/19 passing)
  - `docs/INDEPENDENT-REVIEW.md` (this report)
- **Commit / Branch:** Committed and pushed to `review/ht-independent-final` (see `git log -n 1` on branch for the exact SHA).

### Owner-run private preview deploy
```sh
git checkout review/ht-independent-final
./scripts/preview.sh
```
`scripts/preview.sh` archives `app` at `HEAD`, registers and restarts the `http` service on `HT_SPRITE` (default `home-tongue`) with `HT_REVISION=$REV`, and polls `http://127.0.0.1:8080/health` asserting `revision == $REV` and `state_schema == 4`. Because static assets are bumped from `?r7` to `?r8`, hard-refresh once after deploy if needed.

### Owner-run one-shot worker qualification
```sh
./scripts/qualify-worker.sh
# Wait for next_run_at, verify JSON receipt, then pause the one-shot automation.
```

### Rollback
```sh
git checkout b8c2b1e2f79f345a907df80e1c16604dbda4306f
./scripts/preview.sh
```
No database migration was introduced (`state_schema` remains `4`), so rolling back to `b8c2b1e` is completely non-destructive.
