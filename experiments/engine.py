"""Local prototype: finite declared contexts and versioned contributor rules.
No model, connector, or real-world learning assessment."""
import hashlib, json, sqlite3
from itertools import product
from pathlib import Path

def canonical(x): return json.dumps(x, sort_keys=True, separators=(',', ':'))
def digest(x): return hashlib.sha256(canonical(x).encode()).hexdigest()
ABSTAIN = "ASK_CONTRIBUTOR"

class Engine:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS rules(domain TEXT, topic TEXT, version INTEGER, body TEXT, hash TEXT, approved INTEGER, revoked INTEGER DEFAULT 0, PRIMARY KEY(domain,topic,version));
        CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY, domain TEXT, topic TEXT, context TEXT, version INTEGER, expected TEXT, response TEXT, status TEXT);
        CREATE TABLE IF NOT EXISTS missions(id TEXT PRIMARY KEY, domain TEXT, topic TEXT, context TEXT, version INTEGER, expected TEXT, status TEXT);
        CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, kind TEXT, body TEXT);
        """)
    def current(self,d,t):
        return self.db.execute("SELECT * FROM rules WHERE domain=? AND topic=? ORDER BY version DESC LIMIT 1",(d,t)).fetchone()
    @staticmethod
    def evaluate(body, ctx):
        axes=body["axes"]
        if set(ctx)!=set(axes) or any(ctx[k] not in axes[k] for k in axes): return ABSTAIN
        results={r["answer"] for r in body["clauses"] if all(ctx.get(k)==v for k,v in r["when"].items())}
        return next(iter(results)) if len(results)==1 else ABSTAIN
    def oracle(self,d,t,ctx):
        row=self.current(d,t)
        if not row or not row["approved"] or row["revoked"]: return ABSTAIN
        body=json.loads(row["body"])
        if digest(body)!=row["hash"]: return ABSTAIN
        return self.evaluate(body,ctx)
    def approve(self,d,t,body,event_id,approved=False):
        if not approved: raise PermissionError("contributor approval required")
        axes=body["axes"]
        if not axes or any(not vals for vals in axes.values()): raise ValueError("empty axes")
        if any(any(k not in axes or v not in axes[k] for k,v in c["when"].items()) for c in body["clauses"]): raise ValueError("invalid clause domain")
        payload={"domain":d,"topic":t,"body":body}
        with self.db:
            old_event=self.db.execute("SELECT body FROM events WHERE id=?",(event_id,)).fetchone()
            if old_event:
                if old_event["body"]!=canonical(payload): raise ValueError("event replay mismatch")
                return False
            old=self.current(d,t); version=1 if not old else old["version"]+1
            self.db.execute("INSERT INTO rules VALUES(?,?,?,?,?,?,0)",(d,t,version,canonical(body),digest(body),1))
            if old:
                for table in ("attempts","missions"):
                    rows=self.db.execute(f"SELECT * FROM {table} WHERE domain=? AND topic=? AND status IN ('VERIFIED','PENDING')",(d,t)).fetchall()
                    for row in rows:
                        if self.evaluate(body,json.loads(row["context"]))!=row["expected"]:
                            self.db.execute(f"UPDATE {table} SET status=? WHERE id=?",("REVIEW_REQUIRED" if table=="attempts" else "INVALIDATED",row["id"]))
            self.db.execute("INSERT INTO events VALUES(?,?,?)",(event_id,"APPROVE",canonical(payload)))
        return True
    def revoke(self,d,t):
        row=self.current(d,t)
        if not row: return
        with self.db:
            self.db.execute("UPDATE rules SET revoked=1 WHERE domain=? AND topic=?",(d,t))
            self.db.execute("UPDATE attempts SET status='REVOKED' WHERE domain=? AND topic=?",(d,t))
            self.db.execute("UPDATE missions SET status='INVALIDATED' WHERE domain=? AND topic=?",(d,t))
    def attempt(self,d,t,ctx,response):
        expected=self.oracle(d,t,ctx); row=self.current(d,t)
        if not row or not row["approved"] or row["revoked"] or digest(json.loads(row["body"]))!=row["hash"]: raise PermissionError("no active valid rule")
        ident=digest([d,t,ctx,response,row["version"]])
        status="VERIFIED" if response==expected else "INCORRECT"
        with self.db:
            self.db.execute("INSERT OR IGNORE INTO attempts VALUES(?,?,?,?,?,?,?,?)",(ident,d,t,canonical(ctx),row["version"],expected,response,status))
        return status
    def contexts(self,body):
        axes=body["axes"]; keys=sorted(axes)
        return [dict(zip(keys,vals)) for vals in product(*(axes[k] for k in keys))]
    def next_mission(self,d,t):
        row=self.current(d,t)
        if not row or not row["approved"] or row["revoked"]: return None
        body=json.loads(row["body"])
        if digest(body)!=row["hash"]: return None
        old=self.db.execute("SELECT * FROM rules WHERE domain=? AND topic=? AND version=?",(d,t,row["version"]-1)).fetchone()
        oldbody=json.loads(old["body"]) if old and not old["revoked"] and digest(json.loads(old["body"]))==old["hash"] else None
        seen={r[0] for r in self.db.execute("SELECT context FROM attempts WHERE domain=? AND topic=? UNION SELECT context FROM missions WHERE domain=? AND topic=?",(d,t,d,t))}
        # Choose changed outcomes first, then contexts with a one-axis contrast,
        # then stable lexicographic tie-break. All novel contexts stay inside approved axes.
        choices=[]
        for ctx in self.contexts(body):
            if canonical(ctx) in seen: continue
            answer=self.evaluate(body,ctx)
            changed=int(oldbody is not None and self.evaluate(oldbody,ctx)!=answer)
            contrasts=sum(self.evaluate(body,other)!=answer for other in self.contexts(body) if sum(other[k]!=ctx[k] for k in ctx)==1)
            choices.append((-changed,-contrasts,canonical(ctx),ctx,answer))
        if not choices: return None
        _,_,_,ctx,answer=min(choices)
        ident=digest([d,t,row["version"],ctx])
        with self.db:
            self.db.execute("INSERT OR IGNORE INTO missions VALUES(?,?,?,?,?,?,?)",(ident,d,t,canonical(ctx),row["version"],answer,"PENDING"))
        return {"id":ident,"context":ctx,"expected":answer,"version":row["version"],"changed_by_correction":bool(oldbody and self.evaluate(oldbody,ctx)!=answer)}
