"""Active querying over explicitly enumerated hypotheses.
Answers are fixture or human-approved observations, not model judgments.
Inference may propose a rule but cannot activate it."""
import math, random, statistics, json
from itertools import product

def select_question(hypotheses, remaining):
    if not hypotheses or not remaining: return None
    def score(q):
        counts={}
        for h in hypotheses: counts[h[q]]=counts.get(h[q],0)+1
        n=len(hypotheses)
        return -sum((c/n)*math.log2(c/n) for c in counts.values())
    choice=max(remaining,key=lambda q:(score(q),-q))
    return choice if score(choice)>0 else None

class Questions:
    def __init__(self,hypotheses):
        self.candidates=list(hypotheses);self.approved={};self.remaining=set(range(len(hypotheses[0])))
    def next(self): return select_question(self.candidates,sorted(self.remaining))
    def record(self,q,answer,approved=False):
        if not approved: raise PermissionError("contributor confirmation required")
        if q not in self.remaining: raise ValueError("question already answered")
        self.remaining.remove(q);self.approved[q]=answer
        self.candidates=[h for h in self.candidates if h[q]==answer]
    def authorized_answer(self,q):
        return self.approved.get(q,"ASK_CONTRIBUTOR") # no implicit approval
    def proposal(self):
        return self.candidates[0] if len(self.candidates)==1 else None

def fixture_spaces():
    # Each template is an intentionally synthetic conditional decision policy.
    # 16 contexts for each. Each graph has 12 or more distinct hypotheses.
    xs=list(product((0,1),repeat=4))
    raw=[
      [tuple("CHECK" if x[i] and x[j] else "CONTINUE" for x in xs) for i in range(4) for j in range(4) if i!=j] + [tuple("CHECK" if x[i] else "CONTINUE" for x in xs) for i in range(4)],
      [tuple("B" if x[i] != x[j] else "A" for x in xs) for i in range(4) for j in range(i+1,4)] + [tuple("B" if x[i]==v else "A" for x in xs) for i in range(4) for v in [0,1]],
      [tuple("ASK" if x[i] else ("B" if x[j] else "A") for x in xs) for i in range(4) for j in range(4) if i!=j]
    ]
    return [list(dict.fromkeys(hs)) for hs in raw]

def run(hs,hidden,mode,seed=0):
    agent=Questions(hs);rng=random.Random(seed);steps=0
    while len(agent.candidates)>1:
        q=agent.next() if mode=="active" else (min(agent.remaining) if mode=="fixed" else rng.choice(sorted(agent.remaining)))
        if q is None: raise AssertionError("unidentifiable hypotheses")
        before=agent.authorized_answer(q);assert before=="ASK_CONTRIBUTOR"
        agent.record(q,hidden[q],approved=True);steps+=1
    assert agent.proposal()==hidden
    assert all(agent.authorized_answer(q)=="ASK_CONTRIBUTOR" for q in agent.remaining)
    return steps

def main():
    results=[]
    for i,hs in enumerate(fixture_spaces()):
        active=[run(hs,h,"active") for h in hs]
        fixed=[run(hs,h,"fixed") for h in hs]
        rand=[run(hs,h,"random",s) for h in hs for s in range(100)]
        data={"graph":i+1,"hypotheses":len(hs),"active_mean":statistics.mean(active),"active_median":statistics.median(active),"fixed_mean":statistics.mean(fixed),"fixed_median":statistics.median(fixed),"random_mean":statistics.mean(rand),"random_median":statistics.median(rand),"active_max":max(active)}
        results.append(data)
        # explicitly verify failure path for impossible source observation
        a=Questions(hs);q=a.next()
        try:a.record(q,"INVALID",approved=False)
        except PermissionError:pass
        else:raise AssertionError("unapproved record accepted")
        a.record(q,"INVALID",approved=True)
        assert not a.candidates and a.proposal() is None and a.next() is None
    print(json.dumps(results,indent=2))
    assert all(r["active_mean"]<r["random_mean"] and r["active_median"]<r["random_median"] for r in results)
if __name__=="__main__":main()
