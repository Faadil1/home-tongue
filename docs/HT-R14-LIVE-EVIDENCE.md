# HT-R14: live evidence

Application revision on the Sprite: **`a383698deff4dee8638aba865fb7625ecbbd78e6`**. Documents added after it change no application code, script or test.

Each claim below is labelled by how it is known.

- **Owner**: from the owner's command-line output. The author of this document did not see the Sprite, Fly or Deepgram.
- **Repository**: checked independently from the code, tests or GitHub.
- **Unverified**: nothing here or from the owner shows it.

## Deployment (owner)
| Claim | Value |
|---|---|
| Running revision | `a383698…`, confirmed |
| State schema | 5 |
| Checkpoint | `v1` created |
| Fly estimated usage | $0.02 before credits |
| Spending limit | $0.75, unchanged |

## Scheduled worker (owner)
Two executions, each scheduled separately, each confirmed by both Fly's record and the application's receipt. Both began with zero scheduling delay and exited successfully.

| | Receipt | Cloths examined | Questions | Squares | Duplicates |
|---|---|---|---|---|---|
| First | `e7e18fc3699747229ec2d2dfb3315ebc` | 6 | 6 | 2 | 0 |
| Second | `55f8f3cfa50243248c568ff9d2ba6e0f` | 6 | 0 | 0 | 0 |

Both receipts were still there after the HTTP service was restarted. The worker is **paused** (as last reported).

The second run preparing nothing is what the code should do: a cloth with an open question or square gets no second one. The same behaviour was reproduced locally (repository).

### Limit of this proof
Fly does not label a run as scheduled or manual. The verifier (`scripts/verify_worker.py`) requires a start from 10 seconds before to 45 seconds after the due time, exit 0, exactly one receipt inside Fly's window, and no other run since. **A manual start inside that window, on an occasion when the schedule itself did not fire, cannot be categorically excluded.** A zero-second delay and two separate confirmations make it unlikely, not impossible.

## Deepgram (owner)
Aura-2, voice `aura-2-athena-en`. Four live generations, all served from cache after a service restart, with no characters left to generate for these lines.

| Line | Characters (repository) | Seconds (owner) | Audio hash prefix (owner) | Heard in the interface (repository) |
|---|---|---|---|---|
| `hello` | 132 | 8.00 | `91caa51f0f3fedc8` | Opening, "Hear Nana Rose" |
| `v1` | 132 | 7.48 | `99b55711480719c3` | **No button plays it** |
| `note` | 233 | 14.92 | `81ea55ce6203e3e5` | What she remembers |
| `close` | 64 | 3.04 | `6a70318b68cb0c6a` | After the last stitch |

Nova-3 transcribed the cached `close` audio: "Good. Now you won't have to burn three Sundays to find that out." Confidence 1.0, 13 of 13 words. The text matches the line in `app/domain.py` (repository). The request ID is held by the owner and left out here.

This transcribed **our own synthetic audio**. It is not evidence of how well a person's speech is recognised.

## Repository checks
- `a383698` is the head of `review/ht-r13-final-qualification` on GitHub, and CI succeeded on it.
- 55 unit and HTTP tests and 5 engine tests pass on that code.
- 14 browser scenarios passed on it locally during HT-R13. The seven-size layout check was also run at 1280×720 for filming.

## After public release (January 2, 2027)
**Owner:** revision `a383698…`; health OK, schema 5, mode `fixture`; Fly estimated usage $0.03 of $0.75; checkpoint `v2`; URL made public; four narrations cached; six cloths, no duplicate work; two worker receipts; automations paused.

**Independently checked, anonymously, in Chromium (desktop 1280×720 and emulated phone 390×844), 01:43 UTC:** `/health` reports `a383698…`; the `hello`, `note` and `close` narrations played to the end (8.00, 14.92, 3.04 s); the correction journey ends with "Four changed. Twelve didn't move."; an unknown situation is refused; the correction survives a reload; no JavaScript error or HTTP error. Playback was measured by the browser, not judged by a human ear.

## Unverified
- Microphone input from a browser to the live site. (On Dec 30 a synthetic clip was transcribed through the gateway, owner record.)
- A twice-daily recurring schedule. Only single scheduled runs have been shown.
- Screen reader, physical phone, Firefox, Safari.
- Any use by a real family or learner. None has happened.
