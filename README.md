# Home Tongue

**Nana Rose's recipe card says "water, to the knuckle". It doesn't say what she does when the pot is thin.** What she knows is full of "it depends", and it lives in one person's head. Home Tongue keeps that part as a cloth of sixteen situations. She folds away what doesn't matter, puts one stitch through the layers that are left, and the cloth opens in exactly the situations her words cover. Nothing else moves.

Between visits an agent works out what nobody has asked her yet, and leaves the question. It can chalk. It can't sew: only a person approves.

**Live demo:** https://home-tongue-cas2a.sprites.app · Built for Fly.io Hack-mas 2026 on a Sprite, with the Deepgram connector. Nana Rose, her recipe and all sample history are **fictional**; her voice is synthetic.

![The card after the last stitch: four kitchens changed, twelve did not move](docs/r13/evidence/after-desktop-4-changed.jpg)

## Sixty seconds with it
1. **Cook the first one**: drag a thread onto the square.
2. **Nana Rose has something to add**, then take up her needle.
3. Fold away what she didn't mention, stitch the kitchen she means, guess how far it reaches.
4. Pull the thread to approve. Four squares change; twelve don't.

## Try it (no dependencies beyond Python 3.9+)
```sh
python3 -m app.server serve --port 8080   # open http://localhost:8080
```
Cook the first square, then follow Nana Rose: hear what she remembers, fold away what she didn't mention, stitch, unfold, pull the thread to approve. Go back to your side, sew the two squares the change was tested on, and ask about a kitchen she never covered. To approve as a separate person, open Nana's side, choose *Send her a private link*, and use it in another browser.

The previous interface (HT-R10) still runs on the same data at `/classic`.

## How it works
```text
 browser: one canvas cloth, real buttons over it      no framework, no build step
    |  /api/state  /api/action                        every mark drawn comes from stored state
 app/server.py   sessions, private links, limits      Python standard library, SQLite
 app/core.py     hashed versions, diff, questions     a correction is a new version; the picture is the difference
    |                                \
 Fly Automations ---> app.server cron \--> Sprites connector gateway ---> Deepgram
 (the schedule)       one receipt per run   (the key never enters the app)   Aura-2 speech, Nova-3 transcription
```
- **Fly.io Sprite**: runs the app, sleeps when nobody is there, and is woken by the schedule to prepare a question or a square. Each run leaves a receipt with its source and revision. [How we tell a scheduled run from a manual one](docs/r13/LIVE-RUNBOOK.md#what-counts-as-proof).
- **Deepgram, through a Sprites connector**: fixed lines for Nana Rose, generated once and cached; spoken answers and spoken corrections, with consent. Visitors' text is never sent for speech.
- **The agent has no language model.** It keeps every exception that still fits her answers and asks the question that settles the most for the least effort.

## What is real vs. fictional
| Real code | Fictional / fixture | Needs a Sprite |
|---|---|---|
| Versioned, hashed notebook; contributor approval with provenance; selective invalidation; contrast pair; abstention; gap queue; question selector; saved sessions; private desk links | Nana Rose, her recipe, 3 sample past cooks, her card and the lines she speaks | Natural voice (Deepgram Aura via connector), microphone transcription (Deepgram Nova), scheduled worker |

Locally, voice falls back to your device voice or text, and "Run it now, by hand" is logged as a *manual* run, never as scheduled. No runtime LLM; no cultural, taste or pronunciation scoring; learning efficacy is unvalidated.

## Checks
```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node --check app/static/app.js && node --check app/static/cloth.js
node tests/e2e/r11.js        # real browser; needs playwright and Chromium
```
The HT-R10 browser scripts are kept in `tests/e2e/classic/`.

## Docs
[**Live evidence and its limits**](docs/HT-R14-LIVE-EVIDENCE.md) · [Submission copy](docs/r14/SUBMISSION.md) · [Public release](docs/r14/PUBLIC-RELEASE.md) · [HT-R13 qualification](docs/HT-R13-FINAL-QUALIFICATION.md) · [Requirements](docs/r13/REQUIREMENTS.md) · [Live runbook](docs/r13/LIVE-RUNBOOK.md) · [Submission pack](docs/r13/SUBMISSION.md) · [HT-R11: the cloth](docs/HT-R11-CREATIVE-LEAP.md) · [Transformation review](docs/TRANSFORMATION-REVIEW.md) · [PRD](docs/PRD.md) · [State](docs/STATE.md) · [Earlier rescue review](docs/INDEPENDENT-REVIEW.md) · [Experiments](experiments/README.md)
