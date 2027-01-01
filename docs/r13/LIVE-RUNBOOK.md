# Live runbook: for the owner to run

Nothing here has been run. Every step says what it changes and what it costs. Run from a clean checkout of `review/ht-r13-final-qualification`, on a computer where `fly` is signed in. Commands were checked against the public flyctl documentation, not against the live Sprite.

The existing **$0.75 monthly spend limit stays**. Nothing below changes it.

## 0. Look first (changes nothing, no Deepgram call)

```bash
scripts/status.sh
```

Shows the spend limit and this month's spend, URL privacy, running revision, automations, connector, cached voice lines, worker receipts. On the R12 build now deployed, the last two fail: those commands are new in R13. Keep the output: it is the "before".

## 1. Deploy privately · changes the running app · approval needed

```bash
scripts/preview.sh
```

Takes a checkpoint, uploads this exact commit, restarts, then refuses to report success unless the running revision is this commit and the state schema is 5. It leaves the URL as private or public as it is, and prints which.

## 2. Close the connector to other Sprites · permission change · approval needed

Last known state (owner report, Dec 30): `allow_all=true`, so any Sprite in the organization can spend on the Deepgram key. In the Fly dashboard, open Connectors, then Deepgram, then Access Configuration:

1. Name Prefix: `home-tongue`. Check that only this Sprite is in the Authorized Sprites list.
2. Turn off "Allow all sprites" and save.

The app only uses `/v1/speak` and `/v1/listen`. Limiting the connector to those two paths is possible through the API only, and an update may replace the whole policy, so read it first:

```bash
fly sprites api /v1/oauth/connections
```

Then run `scripts/status.sh` again: the connector must still be found.

## 3. Voice · costs about 2 cents of Deepgram credit · approval needed

What is left to pay for, without calling anything:

```bash
fly sprites exec -s home-tongue --dir /home/sprite/home-tongue -e HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite -- python3 -m app.server voice
```

Speak one line first (64 characters, about $0.002). It checks the gateway, the audio format and the cache:

```bash
fly sprites exec -s home-tongue --dir /home/sprite/home-tongue -e HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite -- python3 -m app.server voice --speak close
```

Run that same command again. It must say `"from_cache": true`: no second charge. Then repeat it with `--speak hello`, `--speak v1` and `--speak note`.

Transcription, using our own cached line, so nobody's voice is involved (about $0.0003):

```bash
fly sprites exec -s home-tongue --dir /home/sprite/home-tongue -e HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite -- python3 -m app.server voice --speak close --listen close
```

Then open the page, press **Hear Nana Rose**, and listen. If the voice is wrong for her, say so before filming: changing `VOICE` in `app/server.py` means paying for the lines once more.

Fallback: on a page where the service is unreachable, the same button uses the device's own voice and says so, and the words are always on screen.

## 4. Scheduled execution · wakes the Sprite once · approval needed

Exact change: create one automation, `ht-r13-worker`, on Sprite `home-tongue`. It runs `python3 -m app.server cron --scheduled` at one minute about 4 minutes ahead, with a 60-second limit, and lets the Sprite sleep again if the run woke it.

First open the page, sew one square, and close it. Then:

```bash
scripts/qualify-worker.sh start
```

Leave it alone for six minutes, then:

```bash
scripts/qualify-worker.sh check
```

It saves Fly's record, the app's receipts and a verdict in `evidence-live/`: `CONFIRMED by both records`, `INCONCLUSIVE` or `NOT SHOWN`. See "What counts as proof".

| To show | Do | Expect |
|---|---|---|
| Work between visits | Reopen the page | "While you were away…", with the time and "by the scheduled job" |
| A repeat is harmless | `start` and `check` again | New receipt with 0 questions, unless you practised in between |
| It survives a restart | `fly sprites services restart home-tongue http`, then `scripts/status.sh` | The same receipt ids are still listed |
| A person's run looks different | run `app.server cron` without `--scheduled` | Logged as `manual_cli`, never "by the scheduled job" |
| Routines stay apart | Two browsers, two cloths | `cloths_with_duplicate_work: 0`; each page shows only its own work |

An older automation from an earlier round (for example `ht-consolidation`) has no `--scheduled` flag, so its runs would be logged as started by hand. If `scripts/status.sh` lists one, keep it paused.

Afterwards:

```bash
scripts/qualify-worker.sh pause
```

**Optional, for judging week.** Exact change: twice a day until you stop it. A separate decision.

```bash
fly sprites automations update home-tongue ht-r13-worker --cron '17 11,23 * * *'
```

```bash
fly sprites automations resume home-tongue ht-r13-worker
```

## 5. Make it public · publication · approval needed

The form requires a public URL. After this, anyone can open it and use Fly usage and a capped amount of Deepgram credit.

```bash
fly sprites config update home-tongue --url-auth public
```

Open it in a private window and go through the first stitch. To close it again:

```bash
fly sprites config update home-tongue --url-auth sprite
```

A later `scripts/preview.sh` keeps whatever you chose here.

## Rollback

R11 (`ba81bcf`) and R12 (`6402a6a`) are untouched and read the same database. R12 was tested on a database written by R13. First pause the automation, because R12's worker does not know `--scheduled`:

```bash
scripts/qualify-worker.sh pause
```

To go back to R12 and keep visitors' cloths:

```bash
git worktree add ../ht-rollback 6402a6a
```

```bash
cd ../ht-rollback && scripts/preview.sh
```

R12's own script always makes the URL private, so publish again afterwards if you need to. To restore everything, database included, list the checkpoints and restore the one named "before …". Cloths made since then are lost:

```bash
fly sprites checkpoint list -s home-tongue
```

## What counts as proof

| Evidence | What it proves |
|---|---|
| App receipt `cron_exec` | The worker ran with the flag the automation uses. Someone could have typed it |
| Fly `last_triggered_at` | Fly started a run. `automations run` also sets it |
| Fly started it within 45 seconds of the scheduled time, exit 0, **and** one app receipt inside that window, the only one since, same revision | The scheduler started it |
| "Planned, not done" in the app | Nothing. It is a proposal |

`scripts/verify_worker.py` applies the third row. A later start is reported as `INCONCLUSIVE`, because a catch-up by Fly and a manual start look alike. One gap remains: Fly does not label manual runs, so pressing `automations run` from 10 seconds before to 45 seconds after the due time would pass if the schedule itself had not fired. Nobody should touch it in those minutes.

## Costs

| Call | When | Price | Amount |
|---|---|---|---|
| Aura-2 narration | Once per line, then cached for everyone | [$0.030 per 1,000 characters](https://deepgram.com/pricing) | 561 characters, **$0.017** once |
| Welcome routine's line | Once, if someone opens that cloth and presses Hear | as above | 146 characters, $0.004 once |
| Failed narration | At most 2 attempts per line per day, a minute apart | as above | $0.04 a day, worst case |
| Nova-3 transcription | Someone records a clip, 25 s at most | $0.0043 per minute | $0.002 a clip, 50 clips a day at most: **$0.09 a day** |
| Worker, folding, approving, caching | always | no Deepgram call | $0 |

Last known Deepgram credit: $200 (owner report, Dec 30). January 1 to 7 at every cap, every day: about $1.

**Fly:** each scheduled wake is a fraction of a cent. Visitors are the real cost: at [list price](https://docs.fly.io/sprites/sprites-2/overview) an awake Sprite holding about half a gigabyte of memory costs roughly 1 to 2 cents an hour, so $0.75 is roughly 40 to 70 awake hours. That is an estimate; `scripts/status.sh` shows the real figure. **If the limit is reached, the page is down until you raise it or the month ends.** Check it daily while judges are looking.
