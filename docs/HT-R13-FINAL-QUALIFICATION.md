# HT-R13: final qualification

> Written before deployment. For what has since run live, see [HT-R14 live evidence](HT-R14-LIVE-EVIDENCE.md).

2027-01-01. Branch `review/ht-r13-final-qualification`, built on HT-R12 (`6402a6a`). HT-R11 (`ba81bcf`) and HT-R12 are untouched and can both be redeployed.

**Verdict: ready for the owner's live checks. Not yet eligible to submit.** The official form requires a public demo URL and a public post, and neither exists. No live check was run from here: no deploy, no Fly change, no Deepgram call, no publication.

| | State |
|---|---|
| Code, tests, three independent reviews | Done, see below |
| This revision on the Sprite | **Not deployed** |
| Scheduled run of this worker | **Not shown.** An earlier minimal command did run on schedule on Dec 30 (owner's CLI record) |
| New voice lines | **Never generated.** An earlier line did play live (owner report) |
| Connector limited to this Sprite | **Unconfirmed.** Last known `allow_all=true` |
| Public URL, post, form | **Owner decisions** |

- [Official requirements, with sources](r13/REQUIREMENTS.md). The real deadline is **02:59 EST on January 2**, not our internal 20:00 EST.
- [Live runbook](r13/LIVE-RUNBOOK.md): exact commands, costs, what counts as proof, rollback.
- [Submission pack](r13/SUBMISSION.md): descriptions, 85-second script, shot list, posts, checklist.

## What changed since R12

| Owner's criticism | Change |
|---|---|
| Opening not intuitive | Her recipe card comes first, and the gap in it: "water, to the knuckle" doesn't say what to do when the pot is thin. One button: "Cook the first one" |
| No human presence | Her handwriting, her mother's pot, three burned Sundays. At the end the card gains its missing line, in red, and she answers |
| Flat background | One lamp over a wooden table. It dims while she sews |
| Folding only shrank the cloth | The view moves to the packet, and the panel asks one question at a time: "Does new or old rice change this?" |
| Conventional panel | Paper, thread and chalk instead of cards and metrics. Her words are always handwriting; the agent's are always chalk |
| Stitch had no anticipation | Needle, layer count, guess, unfolding, then a slack thread whose other end is the approve handle. It tightens only after the server has saved |
| Agent not visible | Says one useful thing at a time, says it has only chalk, and tells a returning visitor what it prepared and how that run was started |
| Voice not integral | Her lines at three moments. Once you ask to hear her, she keeps speaking. Spoken answers lift a thread but never choose it |
| Schedule unproven | Each run leaves a receipt with source and revision. Only the automation passes `--scheduled`. A verifier compares Fly's record with ours and refuses ambiguous cases |

The four squares are never hard-coded: the picture is the difference between two stored versions. A test corrects one, two and three conditions and compares every pixel outside the change.

## Before and after

| | R12 | R13 |
|---|---|---|
| Opening | ![](r13/evidence/before-desktop-1-opening.jpg) | ![](r13/evidence/after-desktop-1-opening.jpg) |
| Folded | ![](r13/evidence/before-desktop-2-folded.jpg) | ![](r13/evidence/after-desktop-2-folded.jpg) |
| The stitch | ![](r13/evidence/before-desktop-3-stitch.jpg) | ![](r13/evidence/after-desktop-3-needle.jpg) |
| The pull | R12 had no thread to the handle | ![](r13/evidence/after-desktop-3-pull.jpg) |
| The payoff | ![](r13/evidence/before-desktop-4-changed.jpg) | ![](r13/evidence/after-desktop-4-changed.jpg) |
| Phone | ![](r13/evidence/before-mobile-1-opening.jpg) ![](r13/evidence/before-mobile-2-changed.jpg) | ![](r13/evidence/after-mobile-1-opening.jpg) ![](r13/evidence/after-mobile-2-changed.jpg) |

Both sides were recorded with a real browser against a local server.

## Independent review

Three reviewers who had not built any of it used the product in a real browser, without seeing each other's notes. Two of them then re-checked the fixes. No scores were asked for. These are AI reviewers, so this is not the owner's acceptance.

| Reviewer | First verdict | After the fixes |
|---|---|---|
| Cold first impression | No blocker. Understood before any click: "A keepsake that records how a grandmother really cooks rice." The return screen undid the payoff, and folding was where they stalled | Both redesigned. **Not re-reviewed by a fresh pair of eyes** |
| Robustness and accessibility | One blocker: turning the cloth over just after approving froze the page | No blocker. Every original main finding gone. Three leftovers then fixed: triple clicks, a console error, and no timeout on a silent server |
| Backend, security, honesty | Three blockers: one slow connection stopped all saving; about 200 anonymous visits locked everyone out; redeploying silently made a public page private | Slow connection and redeploy fixed. The lock-out fix could delete real cloths in a crowd, so it was rewritten and tested, **but not re-reviewed** |

What held from the start: nobody but the contributor's side can approve, and 558 corrections produced no stray change.

Left as they are: a private link cannot be revoked on its own (withdrawing the cloth ends it), and the demo's stand-in for Nana Rose still works after a private link is made. It is labelled as a stand-in.

**Under attack.** With 500 cloths open, newcomers replace the oldest untouched ones. Work is kept unless nothing else is left, nobody came back for a day, and there is no private link. If all 500 hold recent work, newcomers are asked to wait.

## Regression

| Check | Result |
|---|---|
| Unit and HTTP tests | 55 of 55 |
| Experimental engine | 5 of 5 |
| Browser scenarios | 14 of 14: corrections, wrong answers, keyboard only, private link, abstention, narrowing questions, custom routines, withdrawal and `/classic`, credit, disputes, inferred doubt, rotation, impatient hands, seven screen sizes |
| Contrast | Lowest median 4.83:1. One phone axis label touches 4.32:1 at its worst point |
| Rollback | R12's code ran on a database written by R13: health, state and worker fine. Nothing has been restored on Fly |

Run them again:

```bash
python3 -m unittest discover -s tests
```

```bash
node tests/e2e/r11.js
```

## Known limits

- The whole story is fictional and the voice synthetic. No real family has used it, and nothing measures whether it teaches better.
- No check with a screen reader, a physical phone, Firefox or Safari.
- Fly does not label a run as scheduled or manual. The verifier can rule out most manual starts, not one pressed between 10 seconds before and 45 seconds after the due time.
- If visitors use up the monthly Fly limit, the page goes down until it is raised.
- The browser scenarios run locally, not in CI. CI runs the unit tests, the engine tests and a syntax check.
- Anyone can use up the day's 50 voice clips. Typing still works.
- Withdrawing removes the words from the database and its log. Checkpoints taken earlier still contain them.
- Uploaded voice clips go to Deepgram for transcription, with consent asked each time.

## Needs the owner's yes

1. Deploy this commit, privately.
2. Limit the Deepgram connector to this Sprite.
3. Generate four voice lines: about 2 cents of credit.
4. One scheduled run, and separately, whether to keep a twice-daily one until January 7.
5. Make the URL public.
6. Publish the post and send the form.
7. Link the branch, or merge to `main` first.
