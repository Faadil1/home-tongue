# Home Tongue

**The part of the recipe that never made it onto the card.**

A recipe card says *"water, to the knuckle"*. It doesn't say what to do when the pot is thin. Home Tongue keeps that "it depends": one approved stitch changes only the situations it covers, and where nobody ever said, it does not guess.

### ▶ [**Try the live demo**](https://home-tongue-cas2a.sprites.app)
No account needed. Built for Fly.io Hack-mas 2026: runs on a Fly Sprite, uses the Deepgram connector. Nana Rose, her recipe and all sample history are **fictional**, and her voice is **synthetic**.

![Four kitchens changed, twelve did not move, and the new line is written on her card](docs/media/3-changed.jpg)

## The journey
| | |
|---|---|
| ![The recipe card and the cloth](docs/media/1-card.jpg) | ![One stitch through the folded layers, before approval](docs/media/2-stitch.jpg) |
| **1. Learn the card.** Each square is one kitchen. Cook one. | **2. Hear what it leaves out.** Fold away what doesn't matter, stitch once, and pull the thread to approve. |
| ![Twelve squares unchanged, four changed](docs/media/3-changed.jpg) | ![An uncovered situation is refused](docs/media/4-never-said.jpg) |
| **3. See the reach.** Exactly the covered squares change. Earlier practice there comes loose and is offered again. | **4. Ask about your kitchen.** A clay pot was never covered, so it will not guess. |

*Screenshots of the deployed application revision (`a383698`), captured from a local run.*

## What makes it different
Design choices, not claims of being first:
- **The scope of knowledge is visible.** A correction shows which situations it changes and which it leaves alone.
- **Folding is the question.** "Does new or old rice change this?" is answered by folding the cloth.
- **The agent asks; it does not answer.** Only the contributor's side can approve. In this demo you sit in for her, or send a private link to someone else.
- **Not knowing is a state.** An uncovered situation stays open.

## Architecture
```text
 Browser: one canvas cloth with real buttons over it   (no framework, no build step)
    |  JSON over HTTPS, per-visitor session, CSRF token
 app/server.py   sessions, private links, limits       Python standard library + SQLite   <- Fly Sprite
 app/core.py     hashed versions, diff, question selection
    |                                  \
 Fly Automations --> app.server cron    Sprites connector gateway --> Deepgram
 (the schedule)      one receipt per run    (the API key is never on the Sprite)
```

### Fly Sprites
The application and its database live on one Sprite, which sleeps when idle and wakes on a visit. A Fly Automation starts the worker: it prepares the next practice square, or the question that would settle the most. A checkpoint is taken before changes.

### Deepgram
Reached through a Sprites connector.
- **Aura-2** speaks fixed lines, generated once and cached. Text typed by visitors is never sent for speech.
- **Nova-3** transcribes spoken answers and corrections, with consent. A transcript never approves anything.

### What "agent" means here
There is **no language model**. The agent is a deterministic planner: it keeps every exception still consistent with the contributor's answers and picks the question that narrows them most for the least effort.

## Evidence that it runs on its own
Two single scheduled executions on the Sprite were each matched between Fly's run record and the application's receipt:

| Receipt | Cloths examined | Questions | Squares | Duplicates |
|---|---|---|---|---|
| `e7e18fc3699747229ec2d2dfb3315ebc` | 6 | 6 | 2 | 0 |
| `55f8f3cfa50243248c568ff9d2ba6e0f` | 6 | 0 | 0 | 0 |

These come from the owner's command-line output. Fly does not label a run as scheduled or manual, so a manual start inside the expected window cannot be categorically excluded. A twice-daily recurring cadence has **not** been verified; the automations were paused when last reported (January 2). [Full evidence and its limits](docs/HT-R14-LIVE-EVIDENCE.md).

## Run it locally
Needs Python 3.12 (the version CI uses). No packages to install.

```sh
git clone https://github.com/Faadil1/home-tongue
cd home-tongue
python3 -m app.server serve --port 8080    # then open http://localhost:8080
```

Without a Sprite there is no Deepgram voice (your device's voice or text is used) and no schedule. To run the worker by hand, which is logged as manual:

```sh
python3 -m app.server cron
```

Tests:

```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node tests/e2e/r11.js    # optional, needs Node with Playwright and Chromium
```

Deploying to your own Sprite: [`scripts/preview.sh`](scripts/preview.sh), and the [release steps](docs/r14/PUBLIC-RELEASE.md).

## Honest limits
- One fictional family; each routine has four yes/no conditions, so sixteen situations.
- No study of whether anyone learns better with it, and no real users yet.
- The public demo is capped: a small spending limit on Fly and a daily limit on voice clips. If it is reached, the page can be unavailable.
- Checked in Chromium (desktop and an emulated phone). Not checked in Safari, Firefox, on a physical phone or with a screen reader.
- The previous interface still runs on the same data at `/classic`.

## Which code is this
The demo runs commit [`a383698`](https://github.com/Faadil1/home-tongue/commit/a383698deff4dee8638aba865fb7625ecbbd78e6). Later commits on `main` change documentation only. The `review/ht-r15-*` and `review/ht-r16-*` branches are experiments and are **not** deployed.

## Rights
No license has been chosen for the project's own code and content, so all rights are reserved by the author. The bundled fonts (Caprasimo, Sofia Sans, Cedarville Cursive) are under the [SIL Open Font License](app/static/fonts).

## More
[Live evidence](docs/HT-R14-LIVE-EVIDENCE.md) · [Submission copy](docs/r14/SUBMISSION.md) · [Requirements](docs/r13/REQUIREMENTS.md) · [HT-R13 qualification](docs/HT-R13-FINAL-QUALIFICATION.md) · [Experiments](experiments/README.md)
