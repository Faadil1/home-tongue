# Submission copy

Nothing here has been published or sent.

## Title and tagline
**Home Tongue**: *the part of the recipe that never made it onto the card.*

## Short description
A recipe card says "water, to the knuckle". It doesn't say what Nana does when the pot is thin. Home Tongue keeps that "it depends": one approved stitch changes only the kitchens her words reach, and a scheduled agent finds what nobody has asked her yet.

## Problem
Much of what a family member knows is conditional: *if the rice is old*, *unless the pot is thin*. It rarely gets written down, because nobody thinks to ask until the situation arrives. A note records one answer. It doesn't say where that answer stops applying, or which questions are still open.

## Long description
Nana Rose is a fictional grandmother with a recipe card in her own handwriting. Learning from her, you cook one kitchen and get it right. Then she looks at the pot: her mother's thin one, the one she burned rice in three Sundays running. She has something to add, but it isn't true everywhere.

So you fold away what doesn't matter. One stitch goes through the layers that are left. Before the cloth opens, you guess how many kitchens it will come out in. Four change. Twelve don't move. Nothing is saved until a thread is pulled all the way through, on her side.

Practice that her change made outdated comes loose and is offered again. Between visits a worker on a Fly Sprite prepares the next square, or the question that would settle the most. It writes in chalk. It cannot sew: only the contributor's side can approve. Where she never said, the cloth says so and does not guess.

## Product, in four moves
1. **Practise** one situation by dragging a thread onto it.
2. **Correct**: fold away the conditions that don't matter, stitch, unfold, pull to approve.
3. **See the reach**: exactly the squares covered by the new version change.
4. **Come back**: the agent has left one square or one question.

## Architecture
```text
Browser (one canvas cloth with real buttons; no framework)
   |  JSON over HTTPS, per-visitor session, CSRF token
Python standard-library server + SQLite          <- Fly Sprite
   |  rules: 4 yes/no conditions = 16 situations; each correction is a new hashed version
   |                                  \
Fly Automations -> worker (one receipt per run)  -> Sprites connector gateway -> Deepgram
```

## Fly Sprites integration
- The app and its database run on one Sprite, which sleeps when idle and wakes on a visit.
- Fly Automations starts the worker on a schedule. Each run records its source, revision, and what it prepared. Two single scheduled runs were confirmed against Fly's own record ([evidence and its limits](../HT-R14-LIVE-EVIDENCE.md)).
- A checkpoint is taken before deploying.

## Deepgram integration
- Reached through a Sprites connector, so the API key is never on the Sprite.
- **Aura-2** gives Nana Rose a voice for fixed lines, generated once and cached. It is a synthetic voice and labelled as one. Visitors' typed text is never sent for speech.
- **Nova-3** transcribes spoken answers and corrections, with consent. A spoken answer only highlights a thread; the visitor still chooses.

## What makes it different
Design choices, not claims of being first:
- **The scope of knowledge is something you can see.** A correction is shown as exactly which situations it changes and which it leaves alone.
- **Folding is the question.** "Does new or old rice change this?" is answered by folding the cloth.
- **The agent asks; it does not answer.** It has no language model. It keeps every exception still consistent with her answers and picks the question that narrows them most for the least effort.
- **Not knowing is a state.** An uncovered situation stays blank.

Limits: one fictional family, four yes/no conditions per routine, no study of whether anyone learns better with it, no real users yet.

## Official form
| Field | Answer |
|---|---|
| Your name, email | *Owner fills in* |
| Email on the Fly.io account, if different | *Owner fills in* |
| Agent name | Home Tongue |
| What it does | Home Tongue keeps the "it depends" that never makes it onto a recipe card: one approved stitch changes only the situations it covers. A scheduled agent on a Sprite works out what nobody has asked yet, and never answers for the person who knows. |
| Connector(s) | Deepgram (Aura-2 speech, Nova-3 transcription) |
| Public GitHub repo | https://github.com/Faadil1/home-tongue/tree/review/ht-r14-submission |
| Public demo URL | https://home-tongue-cas2a.sprites.app (**only after it is made public**) |
| Post tagging @flydotio | *Link after posting* |
| Anything else | The family, recipe and sample history are fictional and the voice is synthetic. The application running on the Sprite is commit a383698. |

## Social post (X or Bluesky, attach the video; 276 characters)
> Nana's recipe card says "water, to the knuckle." It doesn't say what to do when the pot is thin.
>
> Home Tongue keeps that part. One stitch changes only the kitchens her words reach. An agent finds what nobody asked her.
>
> Fictional demo, built on a Sprite for @flydotio #Hackmas

Reply to your own post with the links (129 characters):
> Try it: https://home-tongue-cas2a.sprites.app
> Code: https://github.com/Faadil1/home-tongue/tree/review/ht-r14-submission
> Family and recipe are fictional; her voice is synthetic (Deepgram).

If the attached video is the local capture, add: *Video recorded locally, without sound.*

## LinkedIn
Much of what a family knows starts with "it depends", and it rarely gets written down. For Fly.io Hack-mas I built Home Tongue: a woven cloth where each square is one kitchen. The person who knows approves an exception with one stitch, and you see exactly where it applies. Between visits an agent on a @flydotio Sprite looks for the question nobody has asked. It never answers for them. The grandmother in the demo is fictional and her voice is synthetic (Deepgram).
