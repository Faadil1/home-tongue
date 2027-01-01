#!/usr/bin/env bash
# Owner-run, changes nothing and makes no Deepgram call. Waking the Sprite uses a little Fly usage.
set -uo pipefail
SPRITE=${HT_SPRITE:-home-tongue}
run(){ printf '\n== %s\n' "$1"; shift; "$@" || echo "(failed: $*)"; }
in_app(){ fly sprites exec -s "$SPRITE" --dir /home/sprite/home-tongue -e HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite -- "$@"; }
run 'Spend limit and this month so far' fly sprites spend-limit "$SPRITE"
run 'Configuration (url-auth: sprite = private, public = open)' fly sprites config "$SPRITE"
run 'Health: revision and state schema' fly sprites exec -s "$SPRITE" -- curl --silent --fail --max-time 5 http://127.0.0.1:8080/health
run 'Automations' fly sprites automations list "$SPRITE"
run 'Connector this Sprite can see' fly sprites exec -s "$SPRITE" -- sprite-env connectors find deepgram
run 'Voice: what is cached, and what is left to pay for' in_app python3 -m app.server voice
run 'Worker receipts' in_app python3 -m app.server receipts
