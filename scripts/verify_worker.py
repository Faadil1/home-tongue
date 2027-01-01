#!/usr/bin/env python3
"""Did Fly's scheduler start that run? Compares Fly's automation record with the app's receipts. Reads two files, touches nothing.
Fly does not label a run as scheduled or manual, so this looks for what a manual start would disturb: the run began at the minute it was due,
it is the only worker run since then, and the app finished its own receipt inside Fly's start-to-finish window.
What it can't see: somebody pressing `automations run` from 10 seconds before to 45 seconds after the due time, if the schedule itself did not fire. Late runs are reported as inconclusive, never as proof."""
import argparse, json, re, sys
from datetime import datetime

SKEW = 10  # seconds the two clocks may disagree
def t(x): return datetime.fromisoformat(re.sub(r'\.\d+', '', x).replace('Z', '+00:00')).timestamp() if x else None
def verdict(fly, app, revision=None):
    """Returns [(PASS|FAIL|UNSURE, text)], receipt"""
    a = fly.get('automation') or fly.get('data') or fly
    due, began, ended = (t(a.get(k)) for k in ('last_scheduled_at', 'last_triggered_at', 'last_finished_at')); out = []
    def need(ok, text, bad='FAIL'): out.append(('PASS' if ok else bad, text)); return ok
    if not need(due, 'Fly has reached a scheduled time for this automation') or not need(began and ended and ended >= began, 'Fly recorded a start and a finish'): return out, None
    late = began - due
    if late < -SKEW: need(False, f'the latest run began {-late:.0f}s before it was due: started by hand')
    else: need(late <= 45, f'it began {late:.0f}s after it was due' + ('' if late <= 45 else ': either a catch-up by Fly or a manual start'), 'UNSURE' if late <= 3600 + SKEW else 'FAIL')
    need(a.get('last_exit_code') == 0 and not a.get('last_error'), 'the command exited 0 with no error')
    runs = [r for r in app.get('runs', []) if r['source'] == 'cron_exec']; inside = [r for r in runs if r.get('finished') and began - SKEW <= r['started'] and r['finished'] <= ended + SKEW]
    need(len(inside) == 1, f'exactly one worker receipt falls inside that window (found {len(inside)})'); r = inside[0] if len(inside) == 1 else None
    since = [x for x in runs if x['started'] >= due - SKEW]; need(len(since) == 1, f'it is the only worker run since the due time (found {len(since)})')
    if r and revision: need(r['revision'] == revision, f"it ran revision {r['revision'][:12]}, expected {revision[:12]}")
    need(app.get('cloths_with_duplicate_work') == 0, 'no cloth holds duplicate questions or squares')
    return out, r
def main():
    p = argparse.ArgumentParser(); p.add_argument('fly'); p.add_argument('app'); p.add_argument('--revision'); a = p.parse_args()
    out, r = verdict(json.load(open(a.fly)), json.load(open(a.app)), a.revision)
    for ok, text in out: print(f'{ok:6} {text}')
    if r: print(f"Receipt {r['id'][:12]}: {r['cloths']} cloths looked at, {r['questions']} questions and {r['squares']} squares prepared")
    marks = {ok for ok, _ in out}; code = 1 if 'FAIL' in marks else 3 if 'UNSURE' in marks else 0
    print('\nSCHEDULED START: ' + {0: 'CONFIRMED by both records', 1: 'NOT SHOWN', 3: 'INCONCLUSIVE'}[code]); return code
if __name__ == '__main__': sys.exit(main())
