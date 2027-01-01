#!/usr/bin/env bash
# Owner-run proof that Fly's scheduler, not a person, starts the worker. See docs/r13/LIVE-RUNBOOK.md.
#   start   one scheduled run about 4 minutes from now (creates or re-times one automation)
#   check   read-only verdict, comparing Fly's record with the app's own receipt
#   pause   stop it
# Never use `automations run` on it: that is a manual start, and `check` can tell only most of the time.
set -euo pipefail
SPRITE=${HT_SPRITE:-home-tongue}; NAME=ht-r13-worker; DIR=/home/sprite/home-tongue; OUT=${HT_EVIDENCE:-evidence-live}
case "${1:-}" in
start)
  CRON=$(python3 -c 'from datetime import datetime,timezone,timedelta; print((datetime.now(timezone.utc)+timedelta(minutes=4)).strftime("%M %H %d %m *"))')
  if fly sprites automations get "$SPRITE" "$NAME" >/dev/null 2>&1; then
    fly sprites automations update "$SPRITE" "$NAME" --cron "$CRON"; fly sprites automations resume "$SPRITE" "$NAME"
  else
    fly sprites automations create "$SPRITE" "$NAME" --cron "$CRON" --timezone UTC --exec --after sleep_if_woken --timeout 60s -- /bin/sh -c "cd $DIR && HT_DB=$DIR/data/home-tongue.sqlite python3 -m app.server cron --scheduled"
  fi
  printf '\nClose the page and leave it alone. In about 6 minutes: scripts/qualify-worker.sh check\n' ;;
check)
  mkdir -p "$OUT"; T=$(date -u +%Y%m%dT%H%M%SZ)
  fly sprites automations get "$SPRITE" "$NAME" --json > "$OUT/$T-fly.json"
  fly sprites exec -s "$SPRITE" --dir "$DIR" -e HT_DB=$DIR/data/home-tongue.sqlite -- python3 -m app.server receipts > "$OUT/$T-app.json"
  python3 "$(dirname "$0")/verify_worker.py" "$OUT/$T-fly.json" "$OUT/$T-app.json" --revision "$(git rev-parse HEAD)" | tee "$OUT/$T-verdict.txt"; exit "${PIPESTATUS[0]}" ;;
pause) fly sprites automations pause "$SPRITE" "$NAME" ;;
*) sed -n '2,7p' "$0"; exit 2 ;;
esac
