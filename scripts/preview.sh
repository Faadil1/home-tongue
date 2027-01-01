#!/usr/bin/env bash
# Owner-run deploy to the existing Sprite. Uses Fly usage inside the existing spend limit; makes no Deepgram call.
# HT_URL_AUTH=sprite (default) keeps the page private. HT_URL_AUTH=public is a publication: owner decision.
set -euo pipefail
SPRITE=${HT_SPRITE:-home-tongue}; AUTH=${HT_URL_AUTH:-sprite}
REV=$(git rev-parse HEAD)
[[ $AUTH == sprite || $AUTH == public ]] || { echo 'HT_URL_AUTH must be sprite or public' >&2; exit 1; }
[[ -z $(git status --porcelain) ]] || { echo 'Commit or stash local changes before deploying.' >&2; exit 1; }
# A way back first: code, database and automations as they are now.
fly sprites checkpoint create -s "$SPRITE" --comment "before ${REV:0:12}"
# Only the application files from this exact commit; no .git, keys or local DB.
git archive "$REV" app | fly sprites exec -s "$SPRITE" --stdin -- bash -c 'mkdir -p /home/sprite/home-tongue && tar -xf - -C /home/sprite/home-tongue && printf %s "$1" > /home/sprite/home-tongue/app/REVISION' _ "$REV"
fly sprites config update "$SPRITE" --url-auth "$AUTH"
fly sprites services register "$SPRITE" http --port 8080 --cwd /home/sprite/home-tongue --env HT_DB=/home/sprite/home-tongue/data/home-tongue.sqlite --env HT_SECURE_COOKIE=1 --env "HT_REVISION=$REV" -- python3 -m app.server serve --port 8080
# Register can update a running definition without replacing the loaded Python process.
fly sprites services restart "$SPRITE" http
# Check the actual running revision and state schema, not just an HTTP 200.
if ! fly sprites exec -s "$SPRITE" -- bash -lc 'set -o pipefail; for i in $(seq 1 15); do if curl --fail --silent --connect-timeout 2 --max-time 3 http://127.0.0.1:8080/health | python3 -c '"'"'import json,sys; d=json.load(sys.stdin); assert d.get("revision")==sys.argv[1] and d.get("state_schema")==5; print(json.dumps(d))'"'"' "$1" 2>/dev/null; then exit 0; fi; sleep 2; done; exit 1' _ "$REV"; then
  echo "Health check failed after bounded retries. Recent service output:" >&2
  fly sprites services logs "$SPRITE" http --no-tail || true
  exit 1
fi
printf '\nRunning revision: %s (url auth: %s)\n' "$REV" "$AUTH"
fly sprites info "$SPRITE"
