import json, tempfile, random, unittest
from pathlib import Path
from engine import Engine, ABSTAIN, canonical, digest

# Three fictional practice domains. Not physical advice or cultural claims.
# Expected answers explicitly enumerated independently of the evaluator:
# order per row = a,b,c,d bits with a most significant.
FIXTURES = [
 ("paper-model", "fold", ["material","marker","size","light"],
  ["FOLD"]*8+["WAIT"]*8,
  ["FOLD"]*8+["WAIT"]*4+["CHECK"]*4,
  {"material":1,"marker":1}),
 ("pattern-board","arrange",["edge","color","space","label"],
  ["LEFT"]*4+["RIGHT"]*4+["LEFT"]*4+["RIGHT"]*4,
  ["LEFT"]*4+["RIGHT"]*4+["LEFT"]*4+["ASK_CONTRIBUTOR"]*4,
  {"edge":1,"color":1}),
 ("card-sort","sort",["shape","mark","group","surface"],
  ["STACK","STACK","STEP","STEP"]*4,
  ["STACK","STACK","STEP","STEP"]*2+["STACK","STACK","STEP","STEP"]+["STACK","STACK","RECHECK","RECHECK"],
  {"shape":1,"mark":1,"group":1}),
]
def context(keys,i): return dict(zip(keys,[(i>>x)&1 for x in (3,2,1,0)]))
def bodies(domain,keys):
    axes={k:[0,1] for k in keys}
    a,b,c,d=keys
    if domain=="paper-model":
        old=[({a:0},"FOLD"),({a:1},"WAIT")]
        new=[({a:0},"FOLD"),({a:1,b:0},"WAIT"),({a:1,b:1},"CHECK")]
    elif domain=="pattern-board":
        old=[({b:0},"LEFT"),({b:1},"RIGHT")]
        new=[({b:0},"LEFT"),({a:0,b:1},"RIGHT")]
    else:
        old=[({c:0},"STACK"),({c:1},"STEP")]
        new=[({c:0},"STACK"),({a:0,c:1},"STEP"),({a:1,b:0,c:1},"STEP"),({a:1,b:1,c:1},"RECHECK")]
    make=lambda clauses:{"axes":axes,"clauses":[{"when":p,"answer":r} for p,r in clauses]}
    return make(old),make(new)
# 16 seen/32 holdout across three graphs. Split selected before engine runs.
seen_sets=[{0,1,2,8,9,12},{0,1,2,4,8},{0,1,2,4,8}]

class Qualification(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name)/"test.db";self.e=Engine(self.path)
    def tearDown(self):
        self.e.db.close(); self.tmp.cleanup()
    def test_48_oracles_and_32_holdout(self):
        total=holdout=0
        for j,(d,t,keys,v1,v2,_) in enumerate(FIXTURES):
            old,new=bodies(d,keys);self.e.approve(d,t,old,d+"-1",approved=True)
            for i,expected in enumerate(v1):
                self.assertEqual(self.e.oracle(d,t,context(keys,i)),expected)
            self.e.approve(d,t,new,d+"-2",approved=True)
            for i,expected in enumerate(v2):
                self.assertEqual(self.e.oracle(d,t,context(keys,i)),expected)
                total+=1;holdout+=i not in seen_sets[j]
        self.assertEqual((total,holdout),(48,32))
    def test_selective_invalidation_and_replay(self):
        d,t,keys,v1,v2,_=FIXTURES[0];old,new=bodies(d,keys)
        self.e.approve(d,t,old,"p1",approved=True)
        for i in [0,12]: self.e.attempt(d,t,context(keys,i),v1[i])
        self.e.approve(d,"independent",old,"i1",approved=True)
        self.e.attempt(d,"independent",context(keys,12),v1[12])
        # Existing affected pending mission persisted prior to correction.
        ctx=context(keys,13)
        with self.e.db:self.e.db.execute("INSERT INTO missions VALUES(?,?,?,?,?,?,?)",("pending",d,t,canonical(ctx),1,v1[13],"PENDING"))
        self.e.approve(d,t,new,"p2",approved=True)
        self.assertFalse(self.e.approve(d,t,new,"p2",approved=True))
        rows=self.e.db.execute("SELECT context,topic,status FROM attempts").fetchall()
        self.assertEqual({(r["topic"],r["context"]):r["status"] for r in rows},{(t,canonical(context(keys,0))):"VERIFIED",(t,canonical(context(keys,12))):"REVIEW_REQUIRED",("independent",canonical(context(keys,12))):"VERIFIED"})
        self.assertEqual(self.e.db.execute("SELECT status FROM missions WHERE id='pending'").fetchone()[0],"INVALIDATED")
        mission=self.e.next_mission(d,t)
        self.assertTrue(mission["changed_by_correction"]);self.assertNotIn(mission["context"],[context(keys,i) for i in [0,12,13]])
        self.e.db.close();self.e=Engine(self.path)
        self.assertEqual(self.e.current(d,t)["version"],2)
        self.assertEqual(self.e.db.execute("SELECT expected FROM missions WHERE id=?",(mission["id"],)).fetchone()[0],mission["expected"])
        self.assertEqual(self.e.db.execute("SELECT count(*) FROM events WHERE id='p2'").fetchone()[0],1)
    def test_approval_revocation_tamper_and_abstention(self):
        d,t,keys,*_=FIXTURES[0];old,new=bodies(d,keys)
        with self.assertRaises(PermissionError):self.e.approve(d,t,old,"p1")
        self.assertIsNone(self.e.next_mission(d,t))
        self.e.approve(d,t,old,"p1",approved=True)
        self.assertEqual(self.e.oracle(d,t,{"unknown":1}),ABSTAIN)
        conflict={"axes":old["axes"],"clauses":old["clauses"]+[{"when":{keys[0]:0},"answer":"CONFLICT"}]}
        self.e.approve(d,t,conflict,"p2",approved=True)
        self.assertEqual(self.e.oracle(d,t,context(keys,0)),ABSTAIN)
        with self.assertRaises(ValueError):self.e.approve(d,t,old,"p2",approved=True)
        with self.e.db:self.e.db.execute("UPDATE rules SET hash='bad' WHERE domain=? AND topic=? AND version=2",(d,t))
        self.assertEqual(self.e.oracle(d,t,context(keys,8)),ABSTAIN)
        self.assertIsNone(self.e.next_mission(d,t))
        with self.assertRaises(PermissionError):self.e.attempt(d,t,context(keys,8),"WAIT")
        self.e.revoke(d,t)
        self.assertEqual(self.e.oracle(d,t,context(keys,0)),ABSTAIN);self.assertIsNone(self.e.next_mission(d,t))
        self.assertEqual(self.e.db.execute("SELECT sum(revoked) FROM rules").fetchone()[0],2)
    def test_adaptive_targeting(self):
        for j,(d,t,keys,v1,v2,_) in enumerate(FIXTURES):
            old,new=bodies(d,keys);self.e.approve(d,t,old,d+"-1",approved=True)
            for i in seen_sets[j]:self.e.attempt(d,t,context(keys,i),v1[i])
            self.e.approve(d,t,new,d+"-2",approved=True)
            eligible=[i for i in range(16) if i not in seen_sets[j]]
            changed=[i for i in eligible if v1[i]!=v2[i]]
            missions=[self.e.next_mission(d,t) for _ in range(4)]
            self.assertEqual(sum(m["changed_by_correction"] for m in missions),min(4,len(changed)))
            self.assertEqual(len({m["id"] for m in missions}),4)
            for m in missions:
                i=next(i for i in eligible if context(keys,i)==m["context"])
                self.assertEqual(m["expected"],v2[i])
    def test_budget_baseline(self):
        rows=[]
        for j,(d,t,keys,v1,v2,_) in enumerate(FIXTURES):
            old,new=bodies(d,keys);self.e.approve(d,t,old,d+"-1",approved=True)
            for i in seen_sets[j]:self.e.attempt(d,t,context(keys,i),v1[i])
            self.e.approve(d,t,new,d+"-2",approved=True)
            eligible=[i for i in range(16) if i not in seen_sets[j]]
            changed=set(i for i in eligible if v1[i]!=v2[i])
            # All methods use the same novel-case pool and four-case budget.
            adaptive=[self.e.next_mission(d,t) for _ in range(4)]
            a=sum(m["changed_by_correction"] for m in adaptive)
            static=len(set(eligible[:4])&changed)
            random_counts=[len(set(random.Random(seed).sample(eligible,4))&changed) for seed in range(100)]
            # Strong comparison: rule-aware static scheduler already prioritizes changed cases.
            informed=min(4,len(changed))
            rows.append({"domain":d,"eligible":len(eligible),"changed":len(changed),"adaptive":a,"static":static,"random_mean":sum(random_counts)/100,"informed_static":informed})
        print("\nBASELINE_JSON "+json.dumps(rows))
        self.assertGreater(sum(r["adaptive"] for r in rows),sum(r["static"] for r in rows))
if __name__=="__main__": unittest.main(verbosity=2)
