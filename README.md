# Home Tongue

**Nana won't always be here to ask.** What she knows is full of "it depends", and it lives in one person's head. Home Tongue keeps it as a cloth. Fold away what doesn't matter, put one stitch through every layer that's left, and unfold it: the same stitch comes out in exactly the situations her words cover. Nothing else moves.

Built for Fly.io Hack-mas 2026. The demo recipe (Nana Rose's Sunday rice) and all sample history are **fictional**.

## Try it (no dependencies beyond Python 3.9+)
```sh
python3 -m app.server serve --port 8080   # open http://localhost:8080
```
Sew the first square, then follow Nana Rose: hear what she remembers, fold away what she didn't mention, stitch, unfold, pull the thread to approve. Go back to your side, sew the two squares the change was tested on, and ask about a kitchen she never covered. To approve as a separate person, open Nana's side, choose *Send her a private link*, and use it in another browser.

The previous interface (HT-R10) still runs on the same data at `/classic`.

## What is real vs. fictional
| Real code | Fictional / fixture | Needs a Sprite |
|---|---|---|
| Versioned, hashed notebook; contributor approval with provenance; selective invalidation; contrast pair; abstention; gap queue; question selector; saved sessions; private desk links | Nana Rose, her recipe, 2 sample past cooks, prepared voice note | Natural voice (Deepgram Aura via connector), microphone transcription (Deepgram Nova), scheduled worker |

Locally, voice falls back to your device voice or text, and "Run it now, by hand" is logged as a *manual* run. It is never labelled scheduled. No runtime LLM; no cultural, taste or pronunciation scoring; learning efficacy is unvalidated.

## Checks
```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node --check app/static/app.js && node --check app/static/cloth.js
node tests/e2e/r11.js        # real browser; needs playwright and Chromium
```
The HT-R10 browser scripts are kept in `tests/e2e/classic/`.

## Docs
[**HT-R11: the cloth**](docs/HT-R11-CREATIVE-LEAP.md) · [Transformation review](docs/TRANSFORMATION-REVIEW.md) · [PRD](docs/PRD.md) · [State](docs/STATE.md) · [Earlier rescue review](docs/INDEPENDENT-REVIEW.md) · [Experiments](experiments/README.md)
