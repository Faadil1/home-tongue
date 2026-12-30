#!/usr/bin/env bash
# Owner-run authenticated preview. No public URL promotion, no new Sprite or payment.
set -euo pipefail
SPRITE=${HT_SPRITE:-home-tongue}
REV=$(git rev-parse HEAD)
[[ -z $(git status --porcelain) ]] || { echo 'Commit or stash local changes before deploying.' >&2; exit 1; }
# Only the application files from this exact commit; no .git, keys or local DB.
git archive "$REV" app | fly sprites exec -s "$SPRITE" --stdin -- bash -lc 'mkdir -p /home/sprite/home-tongue && tar -xf - -C /home/sprite/home-tongue'
fly sprites config update "$SPRITE" --url-auth sprite
fly sprites services register "$SPRITE" http --port 8080 --cwd /home/sprite/home-tongue --env HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite --env HT_SECURE_COOKIE=1 -- python3 -m app.server serve --port 8080
# Registration is asynchronous; allow a bounded readiness window.
if ! fly sprites exec -s "$SPRITE" -- bash -lc 'for i in $(seq 1 15); do if curl --fail --silent --show-error --connect-timeout 2 --max-time 3 http://127.0.0.1:8080/health; then exit 0; fi; sleep 2; done; exit 1'; then
  echo "Health check failed after bounded retries. Recent service output:" >&2
  fly sprites services logs "$SPRITE" http --no-tail || true
  exit 1
fi
printf '\nPreview revision: %s\n' "$REV"
fly sprites info "$SPRITE"
