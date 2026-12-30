"""Finite, contributor-authorized knowledge. No generative cultural inference."""
import copy, hashlib, itertools, json, math, time, uuid
from functools import lru_cache
from . import domain

ASK = 'ASK'
AXES = {'paper':['soft','stiff'], 'finish':['plain','patterned'], 'shape':['square','long'], 'crease':['fresh','precreased']}
ACTIONS = {'FOLD':'Fold along the existing guide', 'SCORE':'Make a gentle guide crease first', 'REVERSE':'Turn the decorated face down before making the guide', 'ASK':'Ask the contributor — the record does not cover this'}
CONTEXTS = [dict(zip(AXES,vals)) for vals in itertools.product(*AXES.values())]

def canonical(x): return json.dumps(x,sort_keys=True,separators=(',',':'))
def digest(x): return hashlib.sha256(canonical(x).encode()).hexdigest()
def uid(): return uuid.uuid4().hex
def now(): return int(time.time())
def profile(s):
    d=s.get('domain',domain.PAPER)
    order=d.get('axis_order',list(domain.PAPER['axes']) if d['title']==domain.PAPER['title'] else list(domain.WELCOME['axes']) if d['title']==domain.WELCOME['title'] else list(d['axes']))
    return {**d,'axes':{k:d['axes'][k] for k in order}}
def valid(ctx,d=domain.PAPER): return isinstance(ctx,dict) and set(ctx)==set(d['axes']) and all(ctx[k] in d['axes'][k] for k in d['axes'])
def rule_digest(rule): return digest({'body':rule['body'],'domain':rule['domain']}) if 'domain' in rule else digest(rule['body'])
def evaluate(rule,ctx):
    if not rule or not valid(ctx,rule.get('domain',domain.PAPER)) or rule.get('revoked') or not rule.get('approved'): return ASK
    if rule_digest(rule)!=rule['hash']: return ASK
    matches={c['answer'] for c in rule['body'] if all(ctx[k]==v for k,v in c['when'].items())}
    return next(iter(matches)) if len(matches)==1 else ASK

def make_rule(body, version, source, d=None):
    axes=(d or domain.PAPER)['axes'];actions=(d or domain.PAPER)['actions']
    if not body or len(body)>16: raise ValueError('Invalid rule count')
    for c in body:
        if not isinstance(c['when'],dict) or any(k not in axes or v not in axes[k] for k,v in c['when'].items()) or c['answer'] not in actions: raise ValueError('Invalid rule')
    r={'version':version,'body':body,'approved':True,'revoked':False,'source':source,'at':now()}
    if d is not None:r['domain']=copy.deepcopy(d)
    r['hash']=rule_digest(r);return r

def active(s): return s['versions'][-1] if s['versions'] and not s['revoked'] else None

def initial(d=None, source=None, seed=True):
    d=d or domain.PAPER
    d={**d,'axis_order':list(d['axes'])} if d not in (domain.PAPER,domain.WELCOME) else d
    k=next(iter(d['axes'])); a,b=d['axes'][k]
    body=[{'when':{k:a},'answer':'FOLD'},{'when':{k:b},'answer':'SCORE'}]
    text=source or ('For our paper parcel practice, use the existing guide on soft paper. On stiff paper, make a gentle guide crease first.' if d==domain.PAPER else 'In our fictional household, invite guests who prefer conversation to the shared table. Offer guests who prefer quiet a seat where they can settle.')
    r=make_rule(body,1,{'text':text,'kind':'fictional fixture' if seed else 'sandbox contributor-approved instruction','media':None},d if d!=domain.PAPER else None)
    s={'domain':copy.deepcopy(d),'versions':[r],'attempts':[],'missions':[],'events':[],'requests':{},'questions':[],'observations':{},'revoked':False,'receipts':[], 'teachbacks':[], 'consumed':[], 'due':now(), 'created':now()}
    cs=domain.contexts(d)
    if seed:
        # Two prior decisions affected by the prepared exception, one unaffected.
        indices=[0,12,13] if d==domain.PAPER else [0,8,9]
        for i in indices:
            ctx=cs[i];ans=evaluate(r,ctx)
            s['attempts'].append({'id':uid(),'context':ctx,'response':ans,'expected':ans,'status':'SUPPORTED','version':1,'seed':True,'why':'Seeded demonstration history'})
    mission(s,preferred=cs[14] if d==domain.PAPER else cs[12] if seed else None);return s

def mission(s,preferred=None):
    r=active(s)
    if not r: return None
    pending=next((m for m in s['missions'] if m['status']=='PENDING'),None)
    if pending:return pending
    seen={canonical(a['context']) for a in s['attempts']} | {canonical(m['context']) for m in s['missions']}
    old=s['versions'][-2] if len(s['versions'])>1 else None
    axes=profile(s)['axes'];cs=domain.contexts(profile(s))
    options=[c for c in cs if canonical(c) not in seen]
    if not options: return None
    def key(c):
        expected=evaluate(r,c); changed=old is not None and evaluate(old,c)!=expected
        distance=min((sum(c[k]!=a['context'].get(k) for k in axes) for a in s['attempts']),default=4)
        return (-int(changed),distance,canonical(c))
    ctx=preferred if preferred in options else min(options,key=key)
    m={'id':uid(),'context':ctx,'version':r['version'],'expected':evaluate(r,ctx),'status':'PENDING','bridge':old is not None and evaluate(old,ctx)!=evaluate(r,ctx)}
    s['missions'].append(m);return m

def event(s,kind,**details): s['events'].append({'id':uid(),'kind':kind,'at':now(),**details})

def attempt(s, mid, response, why):
    if response not in profile(s)['actions']:raise ValueError('Unknown response')
    r=active(s); m=next((x for x in s['missions'] if x['id']==mid and x['status']=='PENDING'),None)
    if not r or not m or m['version']!=r['version']:raise ValueError('This mission is no longer current')
    expected=evaluate(r,m['context']); m['status']='DONE'
    a={'id':uid(),'context':m['context'],'response':response,'expected':expected,'status':'SUPPORTED' if response==expected else 'NEEDS_REVIEW','version':r['version'],'seed':False,'why':why[:800]}
    s['attempts'].append(a);event(s,'attempt',attempt=a['id']);return a

def correct(s, condition, answer, note, approved, media=None):
    if s['revoked'] or not approved:raise ValueError('Active contributor approval required')
    if not note.strip():raise ValueError('Explain the correction before approving')
    d=profile(s);axes=d['axes'];cs=domain.contexts(d)
    if not isinstance(condition,dict) or not condition or any(k not in axes or v not in axes[k] for k,v in condition.items()) or answer not in d['actions']:raise ValueError('Unknown condition or answer')
    old=active(s)
    if not old or rule_digest(old)!=old['hash']:raise ValueError('Source integrity check failed')
    # materialize finite table; replace only matching cells, no silent precedence
    body=[{'when':c,'answer':answer if all(c[k]==v for k,v in condition.items()) else evaluate(old,c)} for c in cs]
    new=make_rule(body,old['version']+1,{'text':note[:1000],'kind':'contributor-approved demo correction','media':media},d if 'domain' in old else None)
    affected=[c for c in cs if evaluate(old,c)!=evaluate(new,c)]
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

def hypotheses(d=domain.PAPER):
    # Candidate exception patterns for an unanswered contributor preference, not authorized facts.
    return list(dict.fromkeys(tuple('YES' if c[a]==v and c[b]==w else 'NO' for c in domain.contexts(d)) for a,b in itertools.combinations(d['axes'],2) for v in d['axes'][a] for w in d['axes'][b]))

COSTS=[1+(c['paper']=='stiff')+(c['shape']=='long')*2 for c in CONTEXTS]

def select(s):
    d=profile(s);cs=domain.contexts(d);axes=list(d['axes']);costs=[1+int(c[axes[0]]==d['axes'][axes[0]][1])+2*int(c[axes[2]]==d['axes'][axes[2]][1]) for c in cs]
    hs=[h for h in hypotheses(d) if all(h[int(i)]==a for i,a in s['observations'].items())]
    remaining=[i for i in range(len(cs)) if str(i) not in s['observations']]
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
            cost=costs[i]+(len(yes)*optimal(yes)[0]+len(no)*optimal(no)[0])/len(ids)
            choices.append((cost,i))
        return min(choices) if choices else (0.0,None)
    def gain(i):
        p=sum(h[i]=='YES' for h in hs)/len(hs)
        return -p*math.log2(p)-(1-p)*math.log2(1-p) if 0<p<1 else 0.0
    mode='exact_expected_effort'
    try:total,i=optimal(tuple(range(len(hs))))
    except OverflowError:
        mode='bounded_entropy_per_effort';scores=[(-gain(i)/costs[i],i) for i in remaining if gain(i)>0];i=min(scores)[1] if scores else None;total=None
    if i is None:return None,len(hs)
    return {'id':uid(),'index':i,'context':cs[i],'cost':costs[i],'gain':round(gain(i),3),'candidates':len(hs),'policy':mode,'expected_total_effort':round(total,3) if total is not None else None,'status':'PENDING','version':active(s)['version'],'at':now()},len(hs)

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
    if 'domain' in s:s['domain']=copy.deepcopy(domain.PAPER)
    for r in s['versions']:r.pop('domain',None)
    for a in s['attempts']:a['context']={}
    for m in s['missions']:m['context']={}
    for q in s['questions']:q['context']={}
    s['teachbacks']=[];s['observations']={};s['requests']={};s['consumed']=[];s['events']=[];event(s,'withdrawn')

def public(s):
    out=copy.deepcopy(s);out.pop('requests',None);out.pop('consumed',None)
    for m in out['missions']:
        if m['status']=='PENDING':m.pop('expected',None)
    d=profile(s);out['domain']=d;out['actions']=d['actions'];out['axes']=d['axes'];out['hypothesis_count']=len([h for h in hypotheses(d) if all(h[int(i)]==a for i,a in s['observations'].items())]);return out
