# Submission pack: drafts, nothing published

> Superseded by [docs/r14](../r14/SUBMISSION.md).

## Form fields

| Field | Text |
|---|---|
| Agent name | Home Tongue |
| What it does | Home Tongue keeps the "it depends" that never makes it onto the recipe card. Someone you love approves each answer with one stitch, the cloth shows exactly which situations it reaches, and an agent works out what nobody has asked them yet. |
| One sentence | A cloth that remembers what your family knows but never wrote down, and an agent that finds what nobody has asked. |
| Connector(s) | Deepgram (Aura-2 speech and Nova-3 transcription) |
| Repo | `https://github.com/Faadil1/home-tongue/tree/review/ht-r13-final-qualification`, or the plain repo link after a merge |
| Demo URL | The Sprite URL, once it is public |
| Post | The link to your post |

**Concise description (about 100 words).** Nana Rose's recipe card says "water, to the knuckle". It doesn't say what she does when the rice is old or the pot is thin. Home Tongue keeps that part as a cloth of sixteen kitchens. She folds away what doesn't matter, puts one stitch through the layers, and it opens in exactly the kitchens her words cover. The others don't move. You practise alone; practice that her change made outdated comes loose. Between visits, a scheduled worker on a Fly Sprite finds the question that would settle the most, and leaves it for her. It can chalk. It can't sew. Only a person approves.

## Demo, 85 seconds

Say only what has been run live. Lines marked ◆ need runbook steps 3 or 4 first.

| Time | On screen | Say |
|---|---|---|
| 0:00 | The card and the cloth | "My demo grandmother's card says: water, to the knuckle. It doesn't say what she does when the pot is thin. Nobody ever asked." |
| 0:08 | Press Hear Nana Rose ◆ | (Her line plays. Caption: "Synthetic voice, fictional character") |
| 0:16 | Cook the first one; drag a thread | "Each square is one kitchen. I try one on my own." |
| 0:25 | She looks at the pot | "Then she remembers something: a thin pot on a high flame scorches." |
| 0:32 | Fold rice, fold batch | "She didn't mention the rice or the size of the batch. So fold them away." |
| 0:39 | Needle, guess 4, unfold | "One stitch, four layers. Where does it come out?" |
| 0:48 | Pull slowly | "Nothing is saved until she pulls." (Silence for the pull) |
| 0:55 | Four change, twelve don't; the card gains its line | "Four kitchens changed. Twelve didn't move. And the card finally says it." |
| 1:03 | Back on your side: what the agent left ◆ | "While nobody was here, an agent on a Fly Sprite looked for what nobody has asked her, and left one question. It can chalk. It can't sew." |
| 1:13 | Ask about a rice cooker | "And where she never said, it won't guess." |
| 1:20 | The whole cloth | "Home Tongue. Ask while you can." |

## Shot list

1. Fresh private window, 1280×800 at 2× or larger. Notifications off, sound on.
2. Before filming: runbook steps 1, 3 and 4 done, all four voice lines cached, `status.sh` clean.
3. Takes A to C, one continuous recording: opening to the changed card. Move slowly; hold two seconds on the needle and two on the card.
4. Take D: same browser, after a scheduled run has passed. Film the return. Don't type `cron` for this shot.
5. Take E, 5 seconds: terminal with the `SCHEDULED START: CONFIRMED` verdict.
6. Take F: phone in portrait, fold and pull with a thumb. This is the social clip.
7. Captions on every spoken line. Keep "fictional" and "synthetic voice" readable for two seconds.

`node docs/r13/record.js URL folder` plays the whole journey and saves video, for rehearsal or as a silent backup.

## Technical walkthrough, about 4 minutes

1. **The rule table (40 s).** Four yes-or-no conditions make sixteen situations. Her correction writes a new, hashed version; what you see change is the difference between two stored versions. Show the back of the cloth.
2. **Selective propagation (50 s).** Correct one condition, then two: eight squares, then four. Practice that no longer matches is marked for review; the rest keeps counting.
3. **The agent (60 s).** No language model. It keeps every exception that still fits her answers and picks the question that settles the most for the least effort. Show "See what the agent did".
4. **Scheduled, not claimed (40 s).** Fly Automations starts `app.server cron`. Show Fly's record, the app's receipt and the verifier.
5. **Connector (30 s).** Deepgram through the Sprites gateway: no key in the app. Fixed lines cached; visitors' text never spoken; clips only with consent, 50 a day.
6. **Refusals (20 s).** A rice cooker. A page that is out of date. A withdrawn cloth.

## Post drafts

**X / Bluesky (268 characters, attach the clip).**

> My (fictional) nana's recipe card says "water, to the knuckle." Not what to do when the pot is thin.
>
> Home Tongue keeps that part. One stitch, and only the kitchens her words cover change. An agent finds what nobody asked her.
>
> Built on a Sprite for @flydotio Hack-mas

**LinkedIn.** Most of what families know is "it depends", and it lives in one person's head. For Fly.io Hack-mas I built Home Tongue: a cloth where each square is one situation. The person who knows approves an answer with one stitch, and you see exactly where it applies and where it doesn't. Between visits, an agent on a @flydotio Sprite looks for the question nobody has asked. It never answers for them. The grandmother in the demo is fictional and her voice is synthetic (Deepgram); the rules and the schedule are real.

Use "the schedule is real" only after the verifier says CONFIRMED.

## Claims to avoid

Real families, users or adoption · cultural authenticity · that it teaches better (never measured) · "AI that understands your grandmother" · calling the voice a recording · offline or manual runs shown as scheduled.

## Checklist for the owner

- [ ] Runbook 1: deployed, revision matches
- [ ] Runbook 2: connector limited to this Sprite
- [ ] Runbook 3: four lines heard and liked
- [ ] Runbook 4: verdict CONFIRMED, files kept
- [ ] Country of residence is not on the excluded list
- [ ] Runbook 5: public, checked in a private window and on a phone
- [ ] Repo link opens on this branch, signed out
- [ ] Video recorded
- [ ] Post published, tagging @flydotio, link copied
- [ ] Form sent before **02:59 EST on January 2**
- [ ] Spend checked daily until January 7
