# Public release: owner runs (January 2: checkpoint `v2` and public URL done; cadence still paused)

**Run every command from a checkout of `a383698`, not from the documents branch.** `check` and `preview.sh` use the local `HEAD` as the expected revision.

```bash
git worktree add ../ht-live a383698deff4dee8638aba865fb7625ecbbd78e6
```

```bash
cd ../ht-live
```

Keep any earlier `evidence-live/` folder; copy it here for take C.

## 1. Before anything public
Take a checkpoint of the qualified state:

```bash
fly sprites checkpoint create -s home-tongue --comment "qualified a383698"
```

Then film ([recording plan](RECORDING-PLAN.md)). Filming uses the one-shot schedule, so turn on the twice-daily one **afterwards**.

## 2. Twice-daily worker
Change: `ht-r13-worker` runs at 11:17 and 23:17 UTC until you pause it.

```bash
fly sprites automations update home-tongue ht-r13-worker --cron '17 11,23 * * *'
```

```bash
fly sprites automations resume home-tongue ht-r13-worker
```

Verify: the schedule reads `17 11,23 * * *`, timezone UTC, the command ends in `cron --scheduled`, and it is not paused.

```bash
fly sprites automations get home-tongue ht-r13-worker
```

After the next 11:17 or 23:17 UTC:

```bash
scripts/qualify-worker.sh check
```

## 3. Make the URL public
Anyone can then open it and use Fly time and, within caps, Deepgram credit (50 voice clips a day, about $0.09; the separate "Welcome" routine's line costs about $0.004 once if it isn't cached).

```bash
fly sprites config update home-tongue --url-auth public
```

## 4. Validate as a stranger
Without any login, expect status `ok`, `state_schema` 5 and revision `a383698…`:

```bash
curl -s https://home-tongue-cas2a.sprites.app/health
```

Then on a phone, off your Wi-Fi, in a private window:
- [ ] Opening card and headline appear
- [ ] "Hear Nana Rose" plays and says *synthetic voice (Deepgram)*
- [ ] First thread drags; "It holds"
- [ ] Her memory plays; fold, needle, guess, unfold, pull
- [ ] "Four changed. Twelve didn't move." and the closing line
- [ ] "Back to your side" works; reload keeps the cloth
- [ ] "Ask about your kitchen" with something unknown is refused
- [ ] A second private window starts a fresh cloth and shows none of the first
- [ ] The repo link opens signed out

## 5. Monitor until January 7
```bash
scripts/status.sh
```

```bash
fly sprites spend-limit home-tongue
```

Deepgram credit: the Deepgram console. At $0.75 of Fly use the Sprite **stops and the page returns 503** until the limit is raised or the month ends. Look twice a day.

## 6. After judging
```bash
scripts/qualify-worker.sh pause
```

```bash
fly sprites config update home-tongue --url-auth sprite
```

## Rollback
Fastest and safest, hide the page:

```bash
fly sprites config update home-tongue --url-auth sprite
```

Back to HT-R12, keeping visitors' cloths. Pause the worker first (R12 has no `--scheduled`):

```bash
scripts/qualify-worker.sh pause
```

```bash
git worktree add ../ht-rollback 6402a6a
```

```bash
cd ../ht-rollback && scripts/preview.sh
```

R12's script makes the URL private; publish again if needed. To restore the whole machine instead, read the checkpoint comments first and do not assume which state `v1` holds. Cloths made since are lost.

```bash
fly sprites checkpoint list -s home-tongue
```

## Open risk
The Deepgram connector allows all Sprites in the account. [Restrict it before creating another Sprite](../HT-R14-LIVE-EVIDENCE.md#accepted-exception-connector-permission-owner).
