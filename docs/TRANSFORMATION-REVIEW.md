# Home Tongue — Transformation Review (`review/ht-claude-transformation`)

Base: `review/ht-independent-final` @ `3b49c31`. Date 2027-01-01. Status: **ready for owner preview; not deployed, not merged, no paid or live provider call made.**

## 1. Independent investigation
**Observed cold (real Chrome, desktop 1280×800 and mobile 390×844; baseline screenshots in `docs/evidence/before/`):** a quiz/dashboard. A Learner/Contributor toggle, "Sandbox views", "Approve a condition exception", 16 text chips. The moment that proves the idea (one human correction flips only some decisions) appears after four steps and depends on the judge inventing a correction.

**Structural weaknesses (not cosmetic):**
1. *Domain.* Seating a "quiet guest" is arbitrary, culturally loaded and emotionless; the paper parcel before it was worse. It made the mechanism look like etiquette trivia. Verdict: not meaningful enough.
2. *Role separation was client-side theatre.* Any session could approve, while the UI said "only the Contributor can change a rule".
3. *The correction had no story.* The judge had to author the exception.
4. *Agent autonomy was a telemetry drawer.* Nothing told a returning user what happened while they were away.
5. *The narration cache was a single row,* hard-wired to one sentence, so no second fixture could be voiced.
6. *No reason to return.*

**Competition (one standard web search):** Hack-mas requires an agent that runs on a Sprite and uses at least one Sprites connector. A submission is a code link, a demo and a short description. I found no published judging rubric. I did not research competing submissions; the PRD's named comparators (Bus Factor, Efie, Vocamily, ShadowBox) were not re-verified. Treat differentiation claims as unvalidated.

## 2. The product now
**Idea:** "Nana won't always be there to ask." Every family recipe hides an *it depends*. The notebook learns it from one human, and a correction visibly changes only what it should.

**Journey (one story, one obvious action at each step):**
1. **Cook.** One pot, four conditions, four big answers. Tap one (it commits; no form).
2. **Nana left a voice note** (prepared, fictional, read by a synthetic voice). The desk opens prefilled. The meaning is explicit chips ("when pot=thin, flame=high → toast first") with a live preview "this would change 4 of 16 kitchens". No AI guesses a rule.
3. **Approve → the page turns:** "4 of 16 kitchens now cook differently". Earlier cooks are re-evaluated (3 need another look, 1 still stands; sample history is labelled as such).
4. **Two pots, one page:** a kitchen the page touches and its neighbour it leaves alone.
5. **Agent meanwhile:** next pot, one question for Nana chosen by expected effort, manual vs scheduled runs shown separately.
6. **Try to break it:** an unsupported kitchen gets "Nana never said. I won't guess." You can leave it for Nana (gap queue).
7. **Pass it on:** teach-back, optionally sent to Nana to check.
8. **Return:** "Welcome back" lists only logged activity since the last visit, attributed (scheduled worker / manual / Nana via private link).

**Removed:** the Learner/Contributor toggle, the three-tab sandbox shell, the hospitality domain as default, the duplicate voice buttons (one "Hear": natural if live, device otherwise), the always-visible telemetry. **Kept but demoted:** the Notebook tab (pages, diff, your cooks, agent log, printable card, technical details) and custom recipe authoring (More menu).

**Engineering changes (all additive; state schema 4 → 5):**
- `domain.RICE` fixture. New sessions default to it. WELCOME and PAPER still work (tested with a hand-built legacy session).
- **Real contributor authority.** The approval actions (`correct`, `answer_question`, `review`) return 403 without a desk credential. There are two credentials:
  - `demo` is a declared sandbox role-play, recorded as `approved_via: demo`.
  - A private desk link `/nana/<token>` is hashed in the new `desks` table, limited to 3 per session, revoked on withdrawal, and cannot practise or mint links.
  - Every page's provenance shows who approved it.
- Narration cache keyed by SHA-256 of the fixed fixture sentence (`narration_cache`). The request body is `{"which":"v1"|"note"}` only, never user text. Old tables are untouched and still honoured.
- `seen` plus `away()` for an honest "welcome back". `flag_gap` is bounded to 10 and cleared by a new page. An axis-order bug (JSON key sorting) is fixed, with a regression test.
- Preserved: hashed versioned rules, selective invalidation, contrast pair, abstention, idempotent requests, CSRF, session isolation and caps, the Deepgram gateway code and spend controls. There are no new provider call paths, and narration is still at most 2 attempts per sentence.

## 3. Evidence
- `python3 -m unittest discover -s tests` → **28/28 pass**. They cover learner-403, linked desk, away-once, gap, text-keyed narration, legacy session, axis order and static asset checks. The `experiments` engine tests and `node --check` also pass.
- Browser (Chrome via playwright-core, scripts in `tests/e2e/`):
  - A desktop journey with assertions.
  - A mobile 390 px run with **no horizontal overflow**.
  - Private-link approval in a second browser context.
  - A returning visit that shows the Nana-link approval and the reveal.
  - The console is clean except one *intentional* 403 (the learner-cannot-approve probe).
  - Timings in `docs/evidence/after/journey-timing.json` are automated-harness time, not human time.
- Screenshots: `docs/evidence/before/` and `docs/evidence/after/` (desktop `01`–`09`, mobile `m1`–`m6`).
- **Independent cold review** (a separate subagent driving Playwright at 320/390/1280 px). It found defects, and I fixed these:
  - invisible hover text on outline buttons
  - no focus trap or focus return
  - focus loss after answering
  - long-text overflow
  - the verdict lost on reload
  - "earlier cooks" copy mixing in sample history (now explicit)
  - dangling teach-back punctuation
  - "Try to break it" buried (moved up)
  - a raw JSON parse error
- Its scores before the fixes were: clarity 8, first interaction 7, resonance 7, agent autonomy **4**, trust 8, polish 5. I did not re-score after the fixes. The journeys passed again after them, but I did not re-run the reviewer.

## 4. 60–90 s judge journey
- **0–5 s:** read "Nana Rose won't always be there to ask", see a pot, tap an answer.
- **5–15 s:** "Nana left a voice note" → Listen → approve (the preview says 4 of 16).
- **15–35 s:** the page turns: 4 of 16 changed, your cooks re-evaluated.
- **35–55 s:** cook the two pots (touched / untouched).
- **55–70 s:** "Try to break it" with a kitchen Nana never mentioned → it abstains → leave it for Nana.
- **70–90 s:** More → private link, or Notebook for versions, the diff and the agent log.

## 5. Competitive self-critique
- **Strong:**
  - an instant premise
  - the selective-change proof as the hero moment
  - human authority that is enforced, not painted
  - honest labelling of fiction versus live
  - a return visit with real, attributed activity
- **Weak:**
  - One toy recipe with four binary conditions does not show generality.
  - The learner and Nana are one person in a solo demo. The async link makes the authority story possible, not lived.
  - The "agent" is a rule queue and a question chooser, not visibly intelligent. A hostile judge will ask where the AI is.
  - Voice is peripheral.
  - The Cook page is still long.
  - No demand or learning validation exists.

## 6. Remaining limitations and risks
- **Unverified live pieces.**
  - I did not run Deepgram TTS/STT or the scheduled worker (no Sprite, no provider calls).
  - The natural voice for the *new* sentences has never been synthesized. The first attempt on the Sprite spends provider credit (at most 2 tries per sentence) and could fail.
- `X-HT-Desk: demo` is a declared sandbox role, not identity. Do not present it as authentication.
- Private links are bearer secrets. Anyone with the URL has access if the Sprite is made public.
- The scheduled worker only prepares pots and questions. Fly cron for the application job is still owner-unverified.
- Accessibility: the focus trap and `inert` were checked only by an automated reviewer, with no screen-reader test. The map's hover and keyboard states were not audited. Teach-back gets no automated feedback.
- Custom recipes are unmoderated. The fixture instruction is harmless, but there is no content filter.
- `seen` writes on GET (rate-limited to 30 s), which adds DB writes per visit.

## 7. Deploy and rollback (owner-run only)
```sh
git checkout review/ht-claude-transformation
./scripts/preview.sh        # health check now asserts state_schema == 5
```
Hard-refresh once (`?r9`). Try the natural voice once; if it fails, the UI falls back to the device voice.

**Rollback:**
```sh
git checkout 3b49c31 && ./scripts/preview.sh   # its health check expects schema 4
```
All DB changes are additive (`narration_cache`, `desks`, extra JSON keys), so the older code ignores them and old sessions are unaffected. Caveat: sessions created by this version use the RICE fixture, which the old UI renders generically but cannot narrate.

## 8. Files
`app/core.py`, `app/domain.py`, `app/server.py`, `app/static/{index.html,style.css,app.js}` (rewritten), `tests/test_product.py`, `tests/e2e/*`, `scripts/preview.sh`, `README.md`, `docs/evidence/*`, this document.
