#!/usr/bin/env bash
# Owner-run one-shot qualification, no rapid recurring wake loop.
# Uses current Sprite cap; one scheduled wake consumes existing Fly credits.
set -euo pipefail
SPRITE=${HT_SPRITE:-home-tongue}
NAME=ht-r7-worker-check
CRON=$(python3 -c 'from datetime import datetime,timezone,timedelta; print((datetime.now(timezone.utc)+timedelta(minutes=3)).strftime("%M %H %d %m *"))')
fly sprites automations create "$SPRITE" "$NAME" --cron "$CRON" --timezone UTC --exec --after sleep_if_woken --timeout 60s -- /bin/sh -c 'cd /home/sprite/home-tongue && HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite python3 -m app.server cron'
printf '\nWait for next_run_at, then run:\nfly sprites automations get %s %s --json\nfly sprites automations pause %s %s\n' "$SPRITE" "$NAME" "$SPRITE" "$NAME"
printf 'Do not manually run the automation for the scheduled-execution proof.\n'
