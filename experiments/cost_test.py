"""Fresh synthetic cost-sensitive follow-up; exact expected-cost policy."""
import random, statistics, json
from functools import lru_cache
from question_selector import Questions

def evaluate(hs,costs):
    @lru_cache(None)
    def optimal(ids):
        if len(ids)<=1:return 0,None
        choices=[]
        for q,c in enumerate(costs):
            groups={}
            for i in ids:groups.setdefault(hs[i][q],[]).append(i)
            if len(groups)<2:continue
            val=c+sum(len(g)/len(ids)*optimal(tuple(g))[0] for g in groups.values())
            choices.append((val,q))
        return min(choices)
    runs={m:[] for m in ("cost_aware","entropy","fixed")}
    for hidden in hs:
        for mode in runs:
            a=Questions(hs); incurred=0
            while len(a.candidates)>1:
                if mode=="cost_aware": q=optimal(tuple(hs.index(h) for h in a.candidates))[1]
                elif mode=="entropy": q=a.next()
                else:q=min(a.remaining)
                assert a.authorized_answer(q)=="ASK_CONTRIBUTOR"
                a.record(q,hidden[q],approved=True);incurred+=costs[q]
            assert a.proposal()==hidden
            assert all(a.authorized_answer(q)=="ASK_CONTRIBUTOR" for q in a.remaining)
            runs[mode].append(incurred)
    return {m:statistics.mean(v) for m,v in runs.items()}
def main():
    rng=random.Random(20261230);results=[]
    for _ in range(30):
        candidates=set()
        while len(candidates)<8:candidates.add(tuple(rng.randrange(2) for _ in range(10)))
        hs=sorted(candidates);costs=[rng.randint(1,5) for _ in range(10)]
        results.append(evaluate(hs,costs))
    better=sum(r["cost_aware"]<r["entropy"] for r in results)
    tie=sum(r["cost_aware"]==r["entropy"] for r in results)
    worse=30-better-tie
    means={m:statistics.mean(r[m] for r in results) for m in results[0]}
    print(json.dumps({"graphs":30,"hidden_policies":240,"total_runs":720,"better":better,"ties":tie,"worse":worse,"mean_effort":means,"per_graph":results},indent=2))
    assert better>=20 and worse==0
if __name__=="__main__":main()
