#!/usr/bin/env bash
# Owner-run authenticated preview. No public URL promotion, no new Sprite or payment.
set -euo pipefail
SPRITE=${HT_SPRITE:-home-tongue}
REV=$(git rev-parse HEAD)
[[ -z $(git status --porcelain) ]] || { echo 'Commit or stash local changes before deploying.' >&2; exit 1; }
# Only the application files from this exact commit; no .git, keys or local DB.
git archive "$REV" app | fly sprites exec -s "$SPRITE" --stdin -- bash -lc 'mkdir -p /home/sprite/home-tongue && tar -xf - -C /home/sprite/home-tongue'
fly sprites config update "$SPRITE" --url-auth sprite
fly sprites services register "$SPRITE" http --port 8080 --cwd /home/sprite/home-tongue --env HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite --env HT_SECURE_COOKIE=1 --env "HT_REVISION=$REV" -- python3 -m app.server serve --port 8080
# Register can update a running definition without replacing the loaded Python process.
fly sprites services restart "$SPRITE" http
# Check the actual running revision and state schema, not just an HTTP 200.
if ! fly sprites exec -s "$SPRITE" -- bash -lc 'set -o pipefail; for i in $(seq 1 15); do if curl --fail --silent --connect-timeout 2 --max-time 3 http://127.0.0.1:8080/health | python3 -c '"'"'import json,sys; d=json.load(sys.stdin); assert d.get("revision")==sys.argv[1] and d.get("state_schema")==4; print(json.dumps(d))'"'"' "$1" 2>/dev/null; then exit 0; fi; sleep 2; done; exit 1' _ "$REV"; then
  echo "Health check failed after bounded retries. Recent service output:" >&2
  fly sprites services logs "$SPRITE" http --no-tail || true
  exit 1
fi
printf '\nPreview revision: %s\n' "$REV"
fly sprites info "$SPRITE"

