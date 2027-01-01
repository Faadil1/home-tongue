#!/usr/bin/env python3
"""Did Fly's scheduler start that run? Compares Fly's automation record with the app's receipts. Reads two files, touches nothing.
A run counts only when both sides agree: Fly says it was due at that minute, and the app logged a finished run inside Fly's start-to-finish window.
`app.server cron` typed by hand leaves an app receipt but no Fly record; `automations run` leaves a Fly record that was not due. Both fail here."""
import argparse, json, sys
from datetime import datetime

def t(x): return datetime.fromisoformat(x.replace('Z', '+00:00')).timestamp() if x else None
def verdict(fly, app, revision=None, late=120):
    a = fly.get('automation') or fly.get('data') or fly
    due, began, ended = (t(a.get(k)) for k in ('last_scheduled_at', 'last_triggered_at', 'last_finished_at')); out = []
    def need(ok, text): out.append((bool(ok), text)); return ok
    if not need(due, 'Fly has reached a scheduled time for this automation') or not need(began and ended, 'Fly recorded a start and a finish'): return out, None
    need(0 <= began - due + 1 <= late, f'the run started when it was due ({began - due:+.0f}s); anything else may be a manual start')
    need(a.get('last_exit_code') == 0 and not a.get('last_error'), 'the command exited 0 with no error')
    inside = [r for r in app.get('runs', []) if r.get('finished') and began - 2 <= r['started'] and r['finished'] <= ended + 2]
    need(len(inside) == 1, f'exactly one app receipt falls inside that window (found {len(inside)})')
    r = inside[0] if len(inside) == 1 else None
    if r:
        need(r['source'] == 'cron_exec', f"the receipt was not logged as started by hand ({r['source']})")
        if revision: need(r['revision'] == revision, f"it ran revision {r['revision'][:12]}, expected {revision[:12]}")
    need(app.get('cloths_with_duplicate_work') == 0, 'no cloth holds duplicate questions or squares')
    return out, r
def main():
    p = argparse.ArgumentParser(); p.add_argument('fly'); p.add_argument('app'); p.add_argument('--revision'); a = p.parse_args()
    out, r = verdict(json.load(open(a.fly)), json.load(open(a.app)), a.revision)
    for ok, text in out: print('PASS' if ok else 'FAIL', text)
    if r: print(f"Receipt {r['id'][:12]}: {r['cloths']} cloths looked at, {r['questions']} questions and {r['squares']} squares prepared")
    good = all(ok for ok, _ in out); print('\nSCHEDULED EXECUTION: ' + ('PROVEN' if good else 'NOT PROVEN')); return 0 if good else 1
if __name__ == '__main__': sys.exit(main())
