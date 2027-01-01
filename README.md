# Home Tongue

**Nana won't always be there to ask.** Every family recipe hides an "it depends" that lives in one person's head. Home Tongue keeps a *versioned notebook* of what a person has approved, lets you cook their recipe in situations they never described, and turns each correction into a visible, selective change: only the affected kitchens flip, everything else keeps its evidence.

Built for Fly.io Hack-mas 2026. The demo recipe (Nana Rose's Sunday rice) and all sample history are **fictional**.

## Try it (no dependencies beyond Python 3.9+)
```sh
python3 -m app.server serve --port 8080   # open http://localhost:8080
```
One tap answers the first pot. Follow the invitations: Nana's voice note → approve → "4 of 16 kitchens now cook differently" → two new pots → pass it on. Open **Nana's private link** (Nana's desk → "get her private link") in another browser to approve as a separate person.

## What is real vs. fictional
| Real code | Fictional / fixture | Needs a Sprite |
|---|---|---|
| Versioned, hashed notebook; contributor approval with provenance; selective invalidation; contrast pair; abstention; gap queue; question selector; saved sessions; private desk links | Nana Rose, her recipe, 2 sample past cooks, prepared voice note | Natural voice (Deepgram Aura via connector), microphone transcription (Deepgram Nova), scheduled worker |

Locally, voice falls back to your device voice or text and "Run now" is logged as a *manual* run. It is never labelled scheduled. No runtime LLM; no cultural, taste or pronunciation scoring; learning efficacy is unvalidated.

## Checks
```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node --check app/static/app.js
```
Browser journeys (need `playwright-core` and Chrome): `tests/e2e/`.

## Docs
[Transformation review](docs/TRANSFORMATION-REVIEW.md) · [PRD](docs/PRD.md) · [State](docs/STATE.md) · [Earlier rescue review](docs/INDEPENDENT-REVIEW.md) · [Experiments](experiments/README.md)
