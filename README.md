# Home Tongue — Living Knowledge Engine

**Don't just preserve knowledge. Make it transferable.**

A personal agent for applying and retransmitting one contributor's conditional know-how. A human-approved correction selectively invalidates prior evidence, prepares a novel challenge, and lets the agent choose a focused follow-up question by expected effort. Built for Fly.io Hack-mas 2026.

## Try locally
Python 3.10+; no additional dependencies.

```sh
python3 -m app.server serve --port 8080
```
Open http://localhost:8080. Fictional paper-parcel practice only, no real family data. The text path works locally; Deepgram needs an authorized Sprite. Browser/native playback is synthetic sample speech. No cultural or pronunciation scoring.

## What to test
Practice → attempt → Workshop → approve a condition correction → Living memory → new case → ask outside scope → Handoff teach-back and contributor review. Worker chooses a question without activating any inferred rule. The manual UI run is labeled separately from an actual scheduled worker.

```sh
python3 -m unittest discover -s tests -v
(cd experiments && python3 -m unittest test_engine -v)
node --check app/static/app.js
```

## Status and evidence
- Q0 infrastructure: owner-provided live Sprite, Deepgram and scheduled-exec evidence ([Q0](docs/Q0-RUNTIME.md)).
- Product candidate: local tests passed; browser and real product runtime qualification pending. No public demo claim yet.
- [PRD](docs/PRD.md) · [Build, limitations and authenticated preview](docs/BUILD-R4.md) · [State](docs/STATE.md) · [Experiments](experiments/README.md).

No tokens in code. No runtime LLM. The product is a fixture-only hackathon sandbox, not production-ready heritage storage. Provider access and public promotion require separate verification. Synthetic experimental effort is not measured human time; learning efficacy and demand remain unvalidated.
