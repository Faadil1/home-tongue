"""Finite, contributor-authorized knowledge. No generative cultural inference."""
import copy, hashlib, itertools, json, math, time, uuid
from functools import lru_cache

ASK = 'ASK'
AXES = {'paper':['soft','stiff'], 'finish':['plain','patterned'], 'shape':['square','long'], 'crease':['fresh','precreased']}
ACTIONS = {'FOLD':'Fold along the existing guide', 'SCORE':'Make a gentle guide crease first', 'REVERSE':'Turn the decorated face down before making the guide', 'ASK':'Ask the contributor — the record does not cover this'}
CONTEXTS = [dict(zip(AXES,vals)) for vals in itertools.product(*AXES.values())]

def canonical(x): return json.dumps(x,sort_keys=True,separators=(',',':'))
def digest(x): return hashlib.sha256(canonical(x).encode()).hexdigest()
def uid(): return uuid.uuid4().hex
def now(): return int(time.time())
def valid(ctx): return isinstance(ctx,dict) and set(ctx)==set(AXES) and all(ctx[k] in AXES[k] for k in AXES)
def evaluate(rule,ctx):
    if not valid(ctx) or not rule or rule.get('revoked') or not rule.get('approved'): return ASK
    if digest(rule['body'])!=rule['hash']: return ASK
    matches={c['answer'] for c in rule['body'] if all(ctx[k]==v for k,v in c['when'].items())}
    return next(iter(matches)) if len(matches)==1 else ASK

def make_rule(body, version, source):
    if not body or len(body)>16: raise ValueError('Invalid rule count')
    for c in body:
        if not isinstance(c['when'],dict) or any(k not in AXES or v not in AXES[k] for k,v in c['when'].items()) or c['answer'] not in ACTIONS: raise ValueError('Invalid rule')
    return {'version':version,'body':body,'hash':digest(body),'approved':True,'revoked':False,'source':source,'at':now()}

def active(s): return s['versions'][-1] if s['versions'] and not s['revoked'] else None

def initial():
    body=[{'when':{'paper':'soft'},'answer':'FOLD'},{'when':{'paper':'stiff'},'answer':'SCORE'}]
    r=make_rule(body,1,{'text':'For our paper parcel practice, use the existing guide on soft paper. On stiff paper, make a gentle guide crease first.','kind':'fictional fixture','media':None})
    s={'versions':[r],'attempts':[],'missions':[],'events':[],'requests':{},'questions':[],'observations':{},'revoked':False,'receipts':[], 'teachbacks':[], 'consumed':[], 'due':now(), 'created':now()}
    # Explicitly labeled demonstration history, not activity by the current learner.
    for i in [0,12,13]:
        ctx=CONTEXTS[i];ans=evaluate(r,ctx)
        s['attempts'].append({'id':uid(),'context':ctx,'response':ans,'expected':ans,'status':'SUPPORTED','version':1,'seed':True,'why':'Seeded demonstration history'})
    mission(s, preferred=CONTEXTS[14]); return s

def mission(s,preferred=None):
    r=active(s)
    if not r: return None
    pending=next((m for m in s['missions'] if m['status']=='PENDING'),None)
    if pending:return pending
    seen={canonical(a['context']) for a in s['attempts']} | {canonical(m['context']) for m in s['missions']}
    old=s['versions'][-2] if len(s['versions'])>1 else None
    options=[c for c in CONTEXTS if canonical(c) not in seen]
    if not options: return None
    def key(c):
        expected=evaluate(r,c); changed=old is not None and evaluate(old,c)!=expected
        distance=min((sum(c[k]!=a['context'].get(k) for k in AXES) for a in s['attempts']),default=4)
        return (-int(changed),distance,canonical(c))
    ctx=preferred if preferred in options else min(options,key=key)
    m={'id':uid(),'context':ctx,'version':r['version'],'expected':evaluate(r,ctx),'status':'PENDING','bridge':old is not None and evaluate(old,ctx)!=evaluate(r,ctx)}
    s['missions'].append(m);return m

def event(s,kind,**details): s['events'].append({'id':uid(),'kind':kind,'at':now(),**details})

def attempt(s, mid, response, why):
    if response not in ACTIONS:raise ValueError('Unknown response')
    r=active(s); m=next((x for x in s['missions'] if x['id']==mid and x['status']=='PENDING'),None)
    if not r or not m or m['version']!=r['version']:raise ValueError('This mission is no longer current')
    expected=evaluate(r,m['context']); m['status']='DONE'
    a={'id':uid(),'context':m['context'],'response':response,'expected':expected,'status':'SUPPORTED' if response==expected else 'NEEDS_REVIEW','version':r['version'],'seed':False,'why':why[:800]}
    s['attempts'].append(a);event(s,'attempt',attempt=a['id']);return a

def correct(s, condition, answer, note, approved, media=None):
    if s['revoked'] or not approved:raise ValueError('Active contributor approval required')
    if not note.strip():raise ValueError('Explain the correction before approving')
    if not isinstance(condition,dict) or not condition or any(k not in AXES or v not in AXES[k] for k,v in condition.items()) or answer not in ACTIONS:raise ValueError('Unknown condition or answer')
    old=active(s)
    if not old or digest(old['body'])!=old['hash']:raise ValueError('Source integrity check failed')
    # materialize finite table; replace only matching cells, no silent precedence
    body=[{'when':c,'answer':answer if all(c[k]==v for k,v in condition.items()) else evaluate(old,c)} for c in CONTEXTS]
    new=make_rule(body,old['version']+1,{'text':note[:1000],'kind':'contributor-approved demo correction','media':media})
    affected=[c for c in CONTEXTS if evaluate(old,c)!=evaluate(new,c)]
    if not affected:raise ValueError('The correction does not change any decision')
    s['versions'].append(new)
    for a in s['attempts']:
        if a['status']=='SUPPORTED' and evaluate(new,a['context'])!=a['expected']:a['status']='REVIEW_REQUIRED'
    for m in s['missions']:
        if m['status']=='PENDING':m['status']='INVALIDATED' # even unaffected versions need fresh authority
    for q in s['questions']:
        if q['status']=='PENDING':q['status']='SUPERSEDED'
    for t in s['teachbacks']:
        if t['status'] in ('APPROVED','AWAITING_CONTRIBUTOR'):t['status']='REVIEW_REQUIRED'
    s['observations']={}; s['due']=now();event(s,'correction',version=new['version'],changed=len(affected));mission(s)
    return new

def hypotheses():
    # Candidate exception patterns for an unanswered contributor preference, not authorized facts.
    return list(dict.fromkeys(tuple('YES' if c[a]==v and c[b]==w else 'NO' for c in CONTEXTS) for a,b in itertools.combinations(AXES,2) for v in AXES[a] for w in AXES[b]))

COSTS=[1+(c['paper']=='stiff')+(c['shape']=='long')*2 for c in CONTEXTS]

def select(s):
    hs=[h for h in hypotheses() if all(h[int(i)]==a for i,a in s['observations'].items())]
    remaining=[i for i in range(len(CONTEXTS)) if str(i) not in s['observations']]
    if len(hs)<2:return None,len(hs)
    count=0
    @lru_cache(None)
    def optimal(ids):
        nonlocal count
        count+=1
        if count>8000:raise OverflowError('bounded solver budget')
        if len(ids)<=1:return 0.0,None
        choices=[]
        for i in remaining:
            yes=tuple(j for j in ids if hs[j][i]=='YES');no=tuple(j for j in ids if hs[j][i]=='NO')
            if not yes or not no:continue
            cost=COSTS[i]+(len(yes)*optimal(yes)[0]+len(no)*optimal(no)[0])/len(ids)
            choices.append((cost,i))
        return min(choices) if choices else (0.0,None)
    def gain(i):
        p=sum(h[i]=='YES' for h in hs)/len(hs)
        return -p*math.log2(p)-(1-p)*math.log2(1-p) if 0<p<1 else 0.0
    mode='exact_expected_effort'
    try:total,i=optimal(tuple(range(len(hs))))
    except OverflowError:
        mode='bounded_entropy_per_effort';scores=[(-gain(i)/COSTS[i],i) for i in remaining if gain(i)>0];i=min(scores)[1] if scores else None;total=None
    if i is None:return None,len(hs)
    return {'id':uid(),'index':i,'context':CONTEXTS[i],'cost':COSTS[i],'gain':round(gain(i),3),'candidates':len(hs),'policy':mode,'expected_total_effort':round(total,3) if total is not None else None,'status':'PENDING','version':active(s)['version'],'at':now()},len(hs)

def tick(s,source,stamp=None):
    if s['revoked'] or not active(s):return False
    stamp=now() if stamp is None else stamp
    if stamp<s['due'] or any(q['status']=='PENDING' for q in s['questions']):return False
    q,n=select(s);s['due']=stamp+86400
    if not q:return False
    s['questions'].append(q);s['receipts'].append({'id':uid(),'at':stamp,'source':source,'question':q['id'],'version':q['version']});event(s,'question_queued',question=q['id']);return True

def respond(s,qid,answer,approved):
    q=next((x for x in s['questions'] if x['id']==qid and x['status']=='PENDING'),None)
    if not q or not active(s) or q['version']!=active(s)['version'] or not approved or answer not in ('YES','NO','UNKNOWN'):raise ValueError('Current question and approval required')
    q['status']='ANSWERED';q['answer']=answer
    if answer!='UNKNOWN':s['observations'][str(q['index'])]=answer
    s['due']=now()+86400;event(s,'question_answered',question=qid,answer=answer)

def revoke(s):
    s['revoked']=True
    for r in s['versions']:r['revoked']=True;r['source']={'text':'Withdrawn','kind':'revoked','media':None};r['body']=[]
    for a in s['attempts']:a['status']='REVOKED';a['why']='';a['response']=a['expected']=None;a['clip']=None
    for m in s['missions']:m['status']='INVALIDATED';m['expected']=None
    for q in s['questions']:q['status']='SUPERSEDED';q.pop('answer',None)
    s['teachbacks']=[];s['observations']={};s['requests']={};s['consumed']=[];s['events']=[];event(s,'withdrawn')

def public(s):
    out=copy.deepcopy(s);out.pop('requests',None);out.pop('consumed',None)
    for m in out['missions']:
        if m['status']=='PENDING':m.pop('expected',None)
    out['actions']=ACTIONS;out['axes']=AXES;out['hypothesis_count']=len([h for h in hypotheses() if all(h[int(i)]==a for i,a in s['observations'].items())]);return out
