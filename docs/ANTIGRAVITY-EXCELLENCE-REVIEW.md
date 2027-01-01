# Home Tongue — HT-R10 Competitive Transformation & Excellence Review

- **Date:** 2027-01-01 (America/Toronto)
- **Starting branch / commit:** `review/ht-claude-transformation` @ `b93daff`
- **Working branch:** `review/ht-antigravity-excellence`
- **Status:** Ready for **owner preview** (not deployed, not merged, no paid API calls, no live Fly mutations)

---

## 1. Cold Audit of `b93daff` (Before Changes)

Before reading `docs/TRANSFORMATION-REVIEW.md` or implementation code, an independent browser auditor opened `b93daff` cold at `http://127.0.0.1:8792` (desktop `1280×800`, reload persistence, mobile `390×844`).

- **What worked immediately:** Emotional premise (`"Nana Rose won't always be there to ask"`), warm serif/paper identity, pot SVG, and the Page 2 selective invalidation (`4 of 16 kitchens now cook differently` + `Two pots, one page`).
- **Critical weaknesses observed:**
  1. **Agent autonomy was buried & opaque (4/10):** `"The agent, meanwhile"` sat at the bottom of a long scroll with zero reasoning for why a case was chosen or which question the solver ranked #1.
  2. **Landing screen felt like a rice quiz:** The 4th escape-hatch button (`"I'm not sure — I'd ask Nana Rose"`) was pushed below the 800px desktop fold, hiding the non-quiz abstention path at first glance.
  3. **Visual/CSS defects:** Drawer & modal backdrop bleed-through behind `More` / `Nana's desk`, blank/low-contrast disabled `"Approve"` CTA, mid-word wrap on `(appro / ved)`, and singular/plural grammar bug (`1 earlier cook that still stand`).
  4. **Custom routine reusability was broken in UI copy:** Creating `"Grandpa's tea"` left lowercase `"the contributor won't always be there to ask."`, `"Cook hers"`, `"A new pot / Your turn at the stove"`, and `"Nana's desk"` hardcoded.
  5. **Internal hosting jargon on voice fallback:** `"only available when running on a Sprite"` confused cold users when `/api/narration` returned expected local 503.

### Baseline vs. Final Independent Judge Scores (1–10)

| Dimension | Baseline Cold Audit (`b93daff`) | HT-R10 Final Skeptical Review | Delta |
|---|---:|---:|---:|
| **Clarity** | 7.0 | **9.0** | +2.0 |
| **Originality** | 9.0 | **9.0** | — |
| **Visual Excellence** | 8.0 | **8.5** | +0.5 |
| **Emotional Resonance** | 8.0 | **9.0** | +1.0 |
| **Agent Autonomy** | 4.0 | **8.5** | **+4.5** |
| **Technical Depth** | 6.0 | **8.0** | +2.0 |
| **Usability** | 7.0 | **9.0** | +2.0 |
| **Hackathon Competitiveness** | 7.0 | **9.0** | **+2.0** |

*Note:* Both audits were performed by separate browser subagents that did not implement the code they evaluated.

---

## 2. Competitive Intelligence (Verified vs. Hypothesized)

- **Verified (Fly.io Hack-mas 2026 public sources via web search):**
  - Event window: December 26, 2026 – January 1, 2027; winners announced January 4–7, 2027.
  - Core qualification requirements: (1) an AI agent running on a **Fly.io Sprite** (hardware-isolated Linux microVM with checkpointing and auto-sleep), (2) using at least **one Sprites connector** (e.g., **Deepgram**), keeping credentials off the Sprite.
  - Submission items: code repo link, demo (video earns community bonus points), and a short 1–2 sentence description.
- **Unverified / Hypotheses:**
  - No public granular scoring rubric was found; judging appears execution-focused on working Sprite + connector utility, originality, and clarity.
  - Competing submissions and named PRD comparators were not re-audited live in this session; treat differentiation claims ("human-gated selective invalidation vs. generic RAG/chatbots") as design hypotheses grounded in typical agent-hackathon failure modes.

---

## 3. What Was Transformed (HT-R10)

### Backend (`app/core.py`, `app/domain.py`) — additive, `state_schema == 5` preserved
- Added **`agent_brief(s)`** and exposed it on `core.public(s)['agent']`:
  - Computes real coverage (`verified`, `review_needed`, `unseen`, `total`), `gaps`, `candidates`, and safety counters (`unapproved_active: 0`, `guesses_made: 0`).
  - Explains **why** the agent selected the current mission (`CORRECTION_TRANSFER`, `CONTRAST_CONTROL`, `TARGETED_PRACTICE`, `RECHECK`, `REHEARSAL`, `NEW_CASE`).
  - Previews the **#1 ranked follow-up question** from the exact expected-effort solver *without* mutating state or fabricating a run, including its real hypothesis split (`yes_split` vs `no_split` and synthetic effort cost).
  - Separates `cron_runs` (`cron_exec`) from `manual_runs` (`manual_ui`) honestly.
- Enriched `domain.PAPER` and `domain.WELCOME` with `persona` (`The maker`, `Auntie Mae`) and natural `phrases` so switching domains renders natively.
- All server-side authority guarantees (`403` without desk credential, tokened `/nana/<token>` link, SHA-256 rule hashes, text-keyed narration cache, CSRF, idempotency, withdrawal cleanup) remain strictly preserved.

### Frontend (`app/static/index.html`, `app/static/style.css`, `app/static/app.js` — `?r10`)
- **Above-the-fold clarity:** Compact editorial hero + 2×2 tactile decision grid keeps all 4 choices (including `"I'm not sure — I'd ask Nana Rose"`) comfortably above the 800px desktop fold (`y ≈ 596px`).
- **Living Agent Strip:** Placed directly beneath the active case card with a live pulse dot, honest receipt badge (`Scheduled Sprite` vs `Manual run` vs `Idle locally`), `manual receipts` clarity, coverage bar (CSSOM-driven, strict CSP `style-src 'self'`), exact selection rationale, and #1 ranked question preview.
- **Signature interaction — Live Rule Ripple Preview:** Inside the owner's desk drawer, adjusting any condition or action lights up a live **16-dot mini grid** showing exactly which situations shift vs. stay untouched and how many earlier decisions would require review—before clicking **`Approve — turn to Page 2`**.
- **Purposeful page-turn ripple:** Approving triggers a subtle `ripplePop` animation across shifted cells in the 16-kitchen matrix (`prefers-reduced-motion` safe) and transitions directly into the `Page 2 approved` reveal + `Two pots, one page` contrast pair.
- **True domain reusability:** Every hardcoded Nana/stove/rice string is parameterized by domain (`personaTitle()`, `deskTitle()`, `nounPlural()`, `nounSingle()`). Added a **1-click routine switcher** in `More` (`Nana Rose's Sunday rice`, `Welcome someone home`, and `Author your own routine`).
- **Bugs caught & fixed during implementation and independent review:**
  - Fixed eager top-level `isRice()` crash in `const PURPOSE` (caught immediately by skeptical reviewer).
  - Fixed `.reveal .big` vs `.btn.big` CSS collision (ensuring `"Approve — turn to Page 2"` and `"Create and start"` render crisp white text on terracotta).
  - Fixed opaque `.sheet-head` / `.sheet` layering (zero backdrop bleed-through).
  - Fixed legible disabled button colors, `white-space: nowrap` on status pills and `.preset-item .btn` (preventing `(appro / ved)` and mobile `Creat / e` wraps), singular/plural grammar (`still stands`), and friendly voice fallback wording.
  - Zero inline `style=` or `onclick=` attributes (strict CSP cleanliness).

---

## 4. Complete Regression & Browser Evidence

### Automated tests (after final CSS/copy fixes)
- `node --check app/static/app.js` → **PASS** (exit 0)
- `cd experiments && python3 -m unittest test_engine -v` → **5/5 PASS** (0.043s)
- `python3 -m unittest discover -s tests -v` (loopback HTTP tests run with `BypassSandbox: true` due to sandbox proxy) → **29/29 PASS** (13.121s), including new `test_agent_brief_reports_real_reasoning_and_honest_counts` and strengthened `test_static_assets_r9_no_roles_no_inline_style` (asserting `?r10`, no `style="`, no eager `NEW_CASE: isRice()`, `.reveal .big`, `.preset-item .btn`, and `class="skip"`).

### Browser evidence (Before `b93daff` vs. After `HT-R10`)
- **Before (`b93daff` @ `http://127.0.0.1:8792`):**
  - Desktop landing: `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_2_shot_1.png`
  - Page 2 reveal & Two pots: `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_16_shot_1.png`
  - Desk bleed-through & issues: `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_34_shot_1.png`
  - Broken custom `"Grandpa's tea"`: `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_61.png`
  - Mobile landing / matrix: `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_65_shot_1_mobile_landing.png`, `/Users/faadilboussari/.gemini/antigravity/brain/23f8f1d0-6218-4fd4-9501-c97a78058d23/browser_sandbox/screenshots/step_67_shot_1_mobile_matrix.png`
- **After (`HT-R10` @ `http://127.0.0.1:8793`):**
  - Desktop landing (all 4 choices above fold + Agent brief): `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_18_shot_1_desktop_landing.png`
  - Desk with Live Rule Ripple preview + fixed crisp `"Approve — turn to Page 2"` button: `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_91_shot_1_nana_desk_ripple_fixed.png`
  - Page 2 reveal & Two pots: `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_34_shot_2_page2_reveal.png`
  - Fixed `"Create and start"` button & clean `"Grandpa's tea"`: `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_91_shot_2_create_and_start_fixed.png`, `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_56_shot_2_grandpas_tea.png`
  - Mobile landing & desk (`390×844`): `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_74_shot_1_mobile_landing_390.png`, `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_74_shot_2_mobile_nana_desk_390.png`
  - Mobile `More` drawer (`Create` button single-line, zero wrap): `/Users/faadilboussari/.gemini/antigravity/brain/69dc34c7-2733-4ce4-b3d0-be775598bf94/browser_sandbox/screenshots/step_94_shot_1_mobile_more_drawer_390.png`
  - Final desktop with skip link focus ring & `manual receipts`: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_evidence/69dc34c7-2733-4ce4-b3d0-be775598bf94/final_step_96.png`

---

## 5. 60–90 Second Judge Demonstration Script

1. **0–10s (Hook & non-quiz signal):** Read *"Nana Rose won't always be there to ask."* Notice the illustrated pot, all 4 choices **above the fold** (including *"I'm not sure — I'd ask Nana Rose"*), and the **Agent brief** strip below explaining what the agent picked and which exception question splits 24 candidates at lowest effort.
2. **10–20s (First turn & voice note):** Tap any answer → see feedback + *"Nana Rose left a voice note"* → click **Listen & review** (or **▶ Hear Nana Rose** on Fly Sprite with Deepgram Aura-2).
3. **20–40s (Signature moment — Live Rule Ripple):** Inside **Nana's desk**, toggle any condition dropdown to watch the **16-dot ripple grid** light up live (`"Live impact: 4 of 16 kitchens shift — 12 stay untouched"`). Click **`Approve — turn to Page 2`** → watch Page 2 turn with the selective invalidation reveal (`3 need another look · 1 still stands`) and **Two pots, one page**.
4. **40–60s (Boundary transfer):** Cook the two contrasting pots (one touched by Page 2, one untouched neighbour) → watch **Two pots, one page** reach `2/2` and the **Agent brief** coverage bar update live.
5. **60–75s (Honest abstention):** In **Try to break it**, pick `"something else"` → *"Nana Rose never said. I won't guess."* → leave it for Nana (open gaps increments in Agent brief).
6. **75–90s (Reusability & async proof):** Open **⋯ (More)** → switch to **`Welcome someone home`** (Auntie Mae) or author a custom routine, or open **`Notebook`** to inspect versioned SHA-256 hashes, diff table, printable card, and honest `scheduled` vs `manual` receipts.

---

## 6. Remaining Weaknesses & Unverified Live Gates

- **Live Fly.io / Deepgram gates (not run in this session):**
  - Natural Deepgram Aura-2 narration for `RICE_TEXT` and `RICE['exception']['note']` has not yet been synthesized on the live `home-tongue` Sprite (first live call consumes existing credit, capped at 2 attempts per sentence).
  - Real scheduled execution of `python3 -m app.server cron` via `scripts/qualify-worker.sh` remains owner-unverified (only the minimal Q0 command was previously owner-reported).
  - Least-privilege Deepgram connector policy (`allow_all` restriction) remains open before any public exposure.
  - Current USD 0.75 monthly spend limit and welcome-credit continuity should be checked in Fly before judging.
- **Minor UX/scope limitations:**
  - `get private link` displays a selectable readonly URL input rather than an inline clickable `<a>` link.
  - Core rule space remains bounded to 4 binary conditions (16 situations) for exact expected-effort planning and zero hallucination.
  - Human learning efficacy, real family demand, and screen-reader (VoiceOver/NVDA) testing are unvalidated.
  - On local preview without a Fly gateway, clicking `▶ Hear Nana Rose` intentionally hits `/api/narration` and logs an expected HTTP 503 before falling back smoothly to device voice.

---

## 7. Files Changed, Deploy & Rollback (Owner-Run Only)

- **Files changed:** `app/core.py`, `app/domain.py`, `app/static/index.html`, `app/static/style.css`, `app/static/app.js`, `tests/test_product.py`, `docs/ANTIGRAVITY-EXCELLENCE-REVIEW.md`.
- **Branch:** `review/ht-antigravity-excellence` (branched from `b93daff`).

### Owner-run private preview deploy
```sh
git checkout review/ht-antigravity-excellence
./scripts/preview.sh        # asserts state_schema == 5 and exact HT_REVISION
```
Hard-refresh once after deploy (`?r10`). Optionally run `./scripts/qualify-worker.sh` once to verify the real scheduled `cron_exec` receipt on the Sprite, then pause the one-shot automation.

### Rollback
```sh
git checkout b93daff && ./scripts/preview.sh
```
No database schema migration was introduced (`state_schema` stays `5`; `agent` is computed dynamically inside `core.public(s)`), so rolling back to `b93daff` is completely non-destructive.
