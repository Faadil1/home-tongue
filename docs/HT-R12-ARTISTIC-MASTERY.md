# HT-R12 — Artistic Mastery & Living Memory

- **Date:** 2027-01-01 (America/Toronto)
- **Starting branch / commit:** `review/ht-r11-creative-leap` @ `ba81bcf07a7a60717139444318fe30a4342fa12c`
- **Working branch:** `review/ht-r12-artistic-mastery`
- **Status:** Ready for **owner preview** (not deployed, not merged, no paid API calls, no live Fly mutations; `/classic` fallback preserved)

---

## 1. Artistic Direction & Rationale

The woven cloth in HT-R11 was already an original invention: 16 situations laid in mirrored Gray-code order so folding away an irrelevant condition physically stacks its two sides together. However, our cold "before" audit (`http://127.0.0.1:8794`) confirmed the owner's critique:

- Flat vector edges, no fringe on the back of the cloth, cardstock-like folds, and crisp 1px diagram brackets made the cloth read partly like a digital grid.
- Slow staggered opacity delays left the right-hand text panel and primary CTA blank/clipped for over a second on arrival.
- The red `×` brand mark read like a Close button, fold buttons looked like floating white SaaS pills overlapping the cloth, and mobile sewing overflowed horizontally (`467px` inside `390px`) with the prompt colliding over the cloth fringe.

**HT-R12 Artistic Principle — *Handcrafted Indigo Loom on Sunlit Clay***:
Rather than copying any single cultural textile tradition, the cloth uses an **invented** material grammar grounded in physical weaving mechanisms (indigo vat pooling, spun yarn slubs, Z-twist grooves, needle-puncture eyelets, hand-knotted fringe, powdery tailor's chalk, directional afternoon lamp light, and visible mending):

| Visual Mark | Meaning (Color-Independent) | Real Backend Source |
|---|---|---|
| **Burnished gold weave** (diamond/raised borders) | Human-confirmed knowledge | Approved rule version (`SCORE` / active version) |
| **White tailor's chalk** (powdery stipple + dust halo) | Agent hypotheses, ranked question, prepared next square | `pending()` mission / `queuedQ()` / `agent.hypotheses` |
| **Crimson mending thread** (diagonal weave & running dash) | Human-approved correction & selective blast radius | Diff between stored versions (`REVIEW_REQUIRED` / `REVERSE`) |
| **Unfinished / open frayed threads** | Unknown, unresolved, or loose evidence | Open `gaps`, `disputed`, or invalidated attempts |

---

## 2. What Was Transformed (HT-R12)

### Materiality & Cloth Craft (`app/static/cloth.js` — `?r12`)
- **Spun yarn slubs & Z-twist fiber grooves** in `crossing()` with warm specular fiber specks and underside cast shadows.
- **Organic indigo vat dye bath (`dyeBath()`)** pooling cool/warm density shifts across every cloth and patch so the indigo breathes like real dyed linen.
- **Continuous hand-knotted twisted fringe (`drawFringe()`)** with knot beads and curved yarn strands on **both front and back** (`buildBase()` & `drawBack()`).
- **Soft fold-memory creases & selvage stitched edges** plus **directional warm afternoon light (`applyDirectionalLight()`)**.
- **Soft rounded layered folded fabric stack (`drawFoldedStack()`)** replacing sharp cardstock-like stacked edges when folding 1–3 axes.
- **Layered hand-sewn embroidery** with needle-puncture eyelets, cast micro-shadows, specular thread crowns, and organic angle jitter on running stitches and crimson cross-tacks.
- **Powdery tailor's chalk (`chalkLine()`)** with soft dust bloom halo.
- **Polished steel needle** with specular highlight and trailing yarn shadow.

### Experience Architecture, Presence & Mobile (`app/static/index.html`, `app/static/style.css`, `app/static/app.js` — `?r12`)
- **Stitched diamond-and-needle brand emblem** (`b-diamond` / `b-stitch` / `b-eye`) replacing the old red `×`.
- **Crisp, immediate arrival:** removed slow staggered opacity delays (`#say > *` now settles in `0.22s` with `opacity: .72 -> 1`), eliminating blank CTAs and mid-reveal clipped headlines.
- **Color-independent `Cloth thread key`** (`Confirmed · Chalked · Changed · Unfinished`) right on the opening view.
- **Honest 1-line `Agent chalk` note** surfacing live open exception count, `scheduled` vs `manual` runs, and `0 unapproved rules` without breaking the heirloom atmosphere with a SaaS dashboard.
- **Warm stitched linen tailor-tag fold buttons** (moved cleanly outside the folded 2×2 margin on desktop after the reviewer noted corner overlap).
- **Woven crimson silk ribbon pull gesture** (replacing candy stripes) and borderless linen `<textarea>` (`resize: none`).
- **Accessibility fixes:** clean `aria-label` on every knot (fixing `"t"` on Knot 2), collapsed `Verification fingerprints` wording on the back, skip link `<a class="skip" href="#say">`, roving `tabindex` + Arrow navigation, `Escape` handling, and `@media (prefers-reduced-motion: reduce)`.
- **Mobile `390×844` layout repair:** strict non-overlapping `clip-path` and `#stage` separation between the `52px` top nav bar and sewing prompt (`body.scrollWidth === 390px`, zero horizontal overflow, zero cloth/text collision).
- **Zero backend regressions:** `app/core.py`, `app/domain.py`, `app/server.py`, `state_schema == 5`, Deepgram gateway, Fly Sprites cron, private `/nana/<token>` links, Chest, custom routines, and `/classic` fallback all remain intact.

---

## 3. Original Assets & Provenance

| Asset | Production Method | License / External Cost |
|---|---|---|
| Woven indigo cloth, dye bath, slubs, fringe, motifs, chalk, embroidery, steel needle, spools | Procedural HTML5 Canvas in `app/static/cloth.js` | Original code · **$0** |
| Clay wall & window-leaf light | Procedural Canvas in `app/static/cloth.js` | Original code · **$0** |
| Diamond-and-needle brand mark & favicon | Hand-written inline SVG in `app/static/index.html` | Original code · **$0** |
| Plucked thread & wooden knock foley | Web Audio synthesis in `app/static/app.js` | Original code · **$0** |
| Caprasimo & Sofia Sans Condensed fonts | Existing bundled SIL OFL `.woff2` files in `app/static/fonts/` | SIL OFL · **$0** |

No paid external generators, Midjourney/Krea credits, or live Deepgram/Fly provider calls were consumed.

---

## 4. Automated Test & Browser Validation Results

### Automated suites (after final fold-tag margin tweak)
- `node --check app/static/cloth.js` → **PASS**
- `node --check app/static/app.js` → **PASS**
- `cd experiments && python3 -m unittest test_engine -v` → **5/5 PASS** (`0.056s`)
- `python3 -m unittest discover -s tests -v` (loopback HTTP tests run with `BypassSandbox: true` due to sandbox proxy) → **43/43 PASS** (including strengthened `test_static_assets_and_r10_fallback` verifying `?r12`, `b-diamond`, `cloth-key`, `agent-note`, `drawFringe`, `drawFoldedStack`, `dyeBath`, `/classic` HTTP 200, strict CSP zero inline `style=`/`onclick=`).

### Before vs. After Browser Evidence
*Note:* All browser scores below are **AI reviewer feedback**, NOT real human user testing or official hackathon judging.

- **Before (`HT-R11` @ `ba81bcf`, `http://127.0.0.1:8794`):**
  - Desktop landing (blank right panel on load / mid-reveal clip): `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_2_shot_1.png`, `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_2.png`
  - Folded 2×2 & overlapping pills: `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_20_shot_2.png`, `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_14_shot_1.png`
  - Back of cloth (missing fringe): `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_32_shot_1.png`
  - Mobile sewing collision (`467px` overflow): `/Users/faadilboussari/.gemini/antigravity/brain/a4602879-036c-4d1b-bb00-34d7083334ab/browser_sandbox/screenshots/step_41_shot_1.png`
- **After (`HT-R12`, `http://127.0.0.1:8795`):**
  - Desktop landing: `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_2_shot_1.png`
  - Folded 2×2 stack: `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_16_shot_1.png`
  - Crimson silk pull ribbon: `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_22_shot_1.png`
  - Selective propagation (`Four changed. Twelve didn't move.`): `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_24_shot_1.png`
  - Back of cloth (continuous fringe + clean knots): `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_26_shot_1.png`
  - Macro weave close-up: `/Users/faadilboussari/.gemini/antigravity/brain/68711616-898b-40d9-bc46-13516e8da828/browser_evidence/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/final_step_84.png`
  - Mobile landing & sewing (`390×844`, `0px` overflow, zero collision): `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_52_shot_1.png`, `/Users/faadilboussari/.gemini/antigravity/brain/24ca7e45-01fd-4190-9f1d-108e28ff2ee8/browser_sandbox/screenshots/step_56_shot_1.png`

### Independent Multi-Perspective Reviewer Scores (AI Reviewer Only, 1–10)

| Dimension | Owner HT-R11 Baseline | HT-R12 AI Reviewer (Art Director / User / Judge / A11y) |
|---|---:|---:|
| Originality | 8.5 | **9.5** |
| Artistic identity | 7.5 | **9.5** |
| Signature interaction | 8.0 | **9.0** |
| Visual quality | 6.5 | **8.5** |
| Immersion | 5.5 | **9.0** |
| Intuitiveness | 5.0 | **8.5** |
| Emotional impact | 4.5 | **9.0** |
| Perceived agent autonomy | 5.0 | **8.5** |
| Surprise | 6.5 | **9.0** |
| Competitive potential | 8.5 | **9.0** |

*Important honesty note:* The right column is an independent **AI** multi-perspective browser review, not human user testing or official Hack-mas judging.

*Post-review tiny fix applied:* Desktop `unfold` tailor-tag offsets nudged outward (`+18px` outside the folded edge) to eliminate corner overlap noted in `step_16_shot_1.png`. Verified by JS syntax + full 43-test suite; not re-captured in a second browser session.

---

## 5. 80-Second Judge Demonstration Script

1. **0–10s (Arrival):** Land on the indigo woven cloth resting on sunlit clay. Notice the diamond loom mark, immediate *"Nana Rose won't always be here to ask."*, **`Agent chalk`** note (`24 exceptions still open · idle locally · 0 unapproved rules`), and **`Cloth thread key`**.
2. **10–25s (First stitch):** Click **`Sew your first square`**, see the chalked kitchen macro weave, drag or tap a wooden spool to sew your first stitch (`It holds.`).
3. **25–50s (The Living Stitch):** Click **`Nana Rose has something to add`** → **`Take up her needle`**. Fold away **`rice`** and **`batch`** (layered rounded 2×2 packet), stitch through all 4 layers, guess **`4`**, unfold, and pull the **crimson silk ribbon** (`Pull it through to approve`). Watch all 4 matching squares re-sew in crimson while 12 stay untouched (`Four changed. Twelve didn't move.`).
4. **50–65s (Back of cloth & provenance):** Click **`Turn it over`** — continuous knotted fringe on the back, tied knots linking every change to who approved it, and SHA-256 verification fingerprints inside `<details>`.
5. **65–80s (Strict abstention & durability):** Click **`Ask about your kitchen`** → pick `neither` (`clay pot`) → *"She never said. I won't guess."* Then mention **`Chest`** (`Weave your own`, `Welcome someone home`) and the live `/classic` fallback.

---

## 6. Remaining Live Gates & Limitations

- **Owner-run live gates (not executed in this session):**
  - Live Deepgram Aura-2 TTS synthesis for `RICE_TEXT` / exception note on the `home-tongue` Sprite (capped at 2 attempts per fixed sentence).
  - Live scheduled run of `python3 -m app.server cron` via `./scripts/qualify-worker.sh` (pause one-shot after verifying receipt).
  - Least-privilege Deepgram connector scoping (`allow_all` restriction) before any public exposure.
  - USD 0.75 monthly spend limit and welcome-credit continuity check in Fly.
- **Honest limitations:**
  - Rapid clicks during active fold animations can briefly hit an occluded canvas until the transition ends.
  - Intermediate split-pane desktop widths (~784px) have minor left-alignment asymmetry during transitions.
  - No real human usability study, screen-reader audit, or video recording was performed in this session.
  - `Nana Rose` and the Sunday rice routine are explicitly fictional demo fixtures; synthesized voice is always distinguished from authentic human recordings.

---

## 7. Files Changed, Deploy & Rollback (Owner-Run Only)

- **Files changed:** `app/static/index.html`, `app/static/cloth.js`, `app/static/style.css`, `app/static/app.js`, `tests/test_product.py`, `docs/HT-R12-ARTISTIC-MASTERY.md`.
- **Branch:** `review/ht-r12-artistic-mastery` (branched cleanly from `ba81bcf07a7a60717139444318fe30a4342fa12c`).

### Owner-run private preview deploy
```sh
git checkout review/ht-r12-artistic-mastery
./scripts/preview.sh        # asserts state_schema == 5 and exact HT_REVISION
```
Hard-refresh once after deploy (`?r12`).

### Non-destructive rollback to HT-R11
```sh
git checkout ba81bcf07a7a60717139444318fe30a4342fa12c
./scripts/preview.sh
```
No database schema change was made (`state_schema` stays `5`), and `/classic` remains available at all times.
