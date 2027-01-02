"""Finite, contributor-authorized knowledge. No generative cultural inference."""
import copy, hashlib, itertools, json, math, time, uuid
from functools import lru_cache
from . import domain

ASK = 'ASK'
WELCOME_TEXT = 'In our fictional household, invite guests who prefer conversation to the shared table. Offer guests who prefer quiet a seat where they can settle.'
AXES = {'paper':['soft','stiff'], 'finish':['plain','patterned'], 'shape':['square','long'], 'crease':['fresh','precreased']}
ACTIONS = {'FOLD':'Fold along the existing guide', 'SCORE':'Make a gentle guide crease first', 'REVERSE':'Turn the decorated face down before making the guide', 'ASK':'Ask the contributor — the record does not cover this'}
CONTEXTS = [dict(zip(AXES,vals)) for vals in itertools.product(*AXES.values())]

def canonical(x): return json.dumps(x,sort_keys=True,separators=(',',':'))
def digest(x): return hashlib.sha256(canonical(x).encode()).hexdigest()
def uid(): return uuid.uuid4().hex
def now(): return int(time.time())
def profile(s):
    d=s.get('domain',domain.PAPER)
    order=d.get('axis_order',list(domain.PAPER['axes']) if d['title']==domain.PAPER['title'] else list(domain.WELCOME['axes']) if d['title']==domain.WELCOME['title'] else list(domain.RICE['axes']) if d['title']==domain.RICE['title'] else list(d['axes']))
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
    d={**d,'axis_order':list(d['axes'])} if d not in (domain.PAPER,domain.WELCOME,domain.RICE) else d
    fx=d.get('fixture') if seed else None
    k=next(iter(d['axes'])); a,b=d['axes'][k]
    body=[{'when':{k:a},'answer':'FOLD'},{'when':{k:b},'answer':'SCORE'}]
    text=source or (fx['text'] if fx else 'For our paper parcel practice, use the existing guide on soft paper. On stiff paper, make a gentle guide crease first.' if d==domain.PAPER else WELCOME_TEXT)
    r=make_rule(body,1,{'text':text,'kind':'fictional fixture' if seed else 'sandbox contributor-approved instruction','media':None},d if d!=domain.PAPER else None)
    s={'domain':copy.deepcopy(d),'versions':[r],'attempts':[],'missions':[],'events':[],'requests':{},'questions':[],'observations':{},'revoked':False,'receipts':[], 'teachbacks':[], 'consumed':[], 'due':now(), 'created':now(), 'questions_enabled':seed,'gaps':[],'seen':now(),'desk_demo':True}
    cs=domain.contexts(d)
    if seed:
        # Two prior decisions affected by the prepared exception, one unaffected.
        indices=fx['seed'] if fx else [0,12,13] if d==domain.PAPER else [0,8,9]
        for i in indices:
            ctx=cs[i];ans=evaluate(r,ctx)
            s['attempts'].append({'id':uid(),'context':ctx,'response':ans,'expected':ans,'status':'SUPPORTED','version':1,'seed':True,'why':'Seeded demonstration history'})
    mission(s,preferred=cs[fx['first']] if fx else cs[14] if d==domain.PAPER else cs[12] if seed else None);mark_seen(s);return s

def learning(s):
    r=active(s);by={}
    for a in s['attempts']:
        if not a.get('seed'):by[canonical(a['context'])]=a
    supported=sum(bool(r) and a['status']=='SUPPORTED' and not disputed(s,a['context']) and a['response']==evaluate(r,a['context']) for a in by.values())
    return {'supported':supported,'attempted':len(by),'total':len(domain.contexts(profile(s))),'needs_practice':len(by)-supported,'pending_review':sum(t['status']=='AWAITING_CONTRIBUTOR' for t in s['teachbacks']),'pending_question':any(q['status']=='PENDING' for q in s['questions'])}

def transfer_plan(s,old,new):
    """Pick two genuinely unseen cases with different current answers, one unchanged."""
    seen={canonical(a['context']) for a in s['attempts']}|{canonical(m['context']) for m in s['missions']}
    cs=[c for c in domain.contexts(profile(s)) if canonical(c) not in seen and not disputed(s,c)]
    changed=[c for c in cs if evaluate(old,c)!=evaluate(new,c)]
    stable=[c for c in cs if evaluate(old,c)==evaluate(new,c)]
    pairs=[(a,b) for a in changed for b in stable if evaluate(new,a)!=evaluate(new,b)]
    if not pairs:return None
    a,b=min(pairs,key=lambda pair:(int(evaluate(old,pair[0])!=evaluate(old,pair[1])),sum(pair[0][k]!=pair[1][k] for k in pair[0]),canonical(pair[0]),canonical(pair[1])))
    return {'id':uid(),'version':new['version'],'from_version':old['version'],'cases':[{'role':'CHANGED','context':a},{'role':'UNCHANGED','context':b}]}

def transfer_status(s):
    plan=s.get('transfer')
    if not plan or not active(s) or plan['version']!=active(s)['version']:return None
    out=copy.deepcopy(plan)
    for case in out['cases']:
        a=next((a for a in reversed(s['attempts']) if not a.get('seed') and a['version']==plan['version'] and a['context']==case['context']),None)
        case['status']='DISPUTED' if disputed(s,case['context']) else 'NOT_TRIED' if not a else 'SUPPORTED' if a['status']=='SUPPORTED' and a['response']==evaluate(active(s),a['context']) else 'NEEDS_PRACTICE'
    out['supported']=sum(c['status']=='SUPPORTED' for c in out['cases'])
    return out

def mission(s,preferred=None):
    r=active(s)
    if not r: return None
    pending=next((m for m in s['missions'] if m['status']=='PENDING'),None)
    if pending:return pending
    seen={canonical(a['context']) for a in s['attempts']} | {canonical(m['context']) for m in s['missions']}
    old=s['versions'][-2] if len(s['versions'])>1 else None
    axes=profile(s)['axes'];cs=[c for c in domain.contexts(profile(s)) if not disputed(s,c)]
    recent=next((a for a in reversed(s['attempts']) if not a.get('seed')),None)
    missed=recent is not None and (recent['status']!='SUPPORTED' or recent['response']!=evaluate(r,recent['context']))
    options=[c for c in cs if canonical(c) not in seen]
    def changed(c):return old is not None and evaluate(old,c)!=evaluate(r,c)
    def key(c):
        expected=evaluate(r,c)
        distance=sum(c[k]!=recent['context'].get(k) for k in axes) if missed else min((sum(c[k]!=a['context'].get(k) for k in axes) for a in s['attempts']),default=4)
        contrast=int(missed and expected!=evaluate(r,recent['context']))
        return (-int(changed(c)),contrast,distance,canonical(c))
    purpose='NEW_CASE'
    plan=transfer_status(s)
    target=next((c for c in plan['cases'] if c['status']=='NOT_TRIED' and c['context'] in options),None) if plan else None
    retry=next((c for c in plan['cases'] if c['status']=='NEEDS_PRACTICE' and c['context'] in cs and sum(m['version']==r['version'] and m['context']==c['context'] for m in s['missions'])<3),None) if plan else None
    if target:
        ctx=target['context'];purpose='CORRECTION_TRANSFER' if target['role']=='CHANGED' else 'CONTRAST_CONTROL'
    elif retry:
        ctx=retry['context'];purpose='RECHECK'
    elif options:
        ctx=preferred if preferred in options else min(options,key=key)
        if changed(ctx):purpose='CORRECTION_TRANSFER'
        elif missed:purpose='TARGETED_PRACTICE'
    else:
        # Distinct cases exhausted: explicitly label and bound rechecks, never pretend novel.
        by={}
        for a in s['attempts']:
            if not a.get('seed'):by[canonical(a['context'])]=a
        rehearsal=[c for c in cs if canonical(c) not in by and sum(m['version']==r['version'] and m['context']==c for m in s['missions'])<3]
        options=[c for c in cs if (a:=by.get(canonical(c))) and (a['status']!='SUPPORTED' or a['response']!=evaluate(r,c)) and sum(m['version']==r['version'] and m['context']==c for m in s['missions'])<3]
        if rehearsal:ctx=min(rehearsal,key=key);purpose='REHEARSAL'
        elif options:ctx=min(options,key=key);purpose='RECHECK'
        else:return None
    m={'id':uid(),'context':ctx,'version':r['version'],'expected':evaluate(r,ctx),'status':'PENDING','bridge':purpose=='CORRECTION_TRANSFER','purpose':purpose}
    s['missions'].append(m);return m

def disputed(s,ctx):
    """She said this square is different but not how. Until a correction reaches it, nobody may answer for her there."""
    return any(x['context']==ctx for x in s.get('disputed',[]))

def answer_for(s,ctx): return 'ASK' if disputed(s,ctx) else evaluate(active(s),ctx)

def choose(s,ctx):
    """The learner picks the square. The agent's unanswered suggestion is put back, not counted as met."""
    r=active(s)
    if not r or not valid(ctx,profile(s)):raise ValueError('Pick a square on the cloth')
    if disputed(s,ctx):raise ValueError('This square may be different, and nobody has said how yet')
    a=next((a for a in reversed(s['attempts']) if not a.get('seed') and a['context']==ctx),None)
    if a and a['status']=='SUPPORTED' and a['response']==evaluate(r,ctx):raise ValueError('That one already holds')
    m=next((m for m in s['missions'] if m['status']=='PENDING'),None)
    if m and m['context']==ctx:return m
    if m:s['missions'].remove(m)
    case=next((c for c in (transfer_status(s) or {'cases':[]})['cases'] if c['context']==ctx),None)
    purpose={'CHANGED':'CORRECTION_TRANSFER','UNCHANGED':'CONTRAST_CONTROL'}[case['role']] if case else 'SELF_CHOSEN'
    m={'id':uid(),'context':dict(ctx),'version':r['version'],'expected':evaluate(r,ctx),'status':'PENDING','bridge':purpose=='CORRECTION_TRANSFER','purpose':purpose,'chosen':True}
    s['missions'].append(m);return m

def event(s,kind,**details): s['events'].append({'id':uid(),'kind':kind,'at':now(),**details})

def attempt(s, mid, response, why):
    if response not in profile(s)['actions']:raise ValueError('Unknown response')
    r=active(s); m=next((x for x in s['missions'] if x['id']==mid and x['status']=='PENDING'),None)
    if not r or not m or m['version']!=r['version']:raise ValueError('This mission is no longer current')
    if disputed(s,m['context']):raise ValueError('This square may be different, and nobody has said how yet')
    expected=evaluate(r,m['context']); m['status']='DONE'
    a={'id':uid(),'context':m['context'],'response':response,'expected':expected,'status':'SUPPORTED' if response==expected else 'NEEDS_REVIEW','version':r['version'],'seed':False,'why':why[:800]}
    s['attempts'].append(a);event(s,'attempt',attempt=a['id']);return a

def correct(s, condition, answer, note, approved, media=None, via='demo'):
    if s['revoked'] or not approved:raise ValueError('Active contributor approval required')
    if not note.strip():raise ValueError('Explain the correction before approving')
    d=profile(s);axes=d['axes'];cs=domain.contexts(d)
    if not isinstance(condition,dict) or not condition or any(k not in axes or v not in axes[k] for k,v in condition.items()) or answer not in d['actions']:raise ValueError('Unknown condition or answer')
    old=active(s)
    if not old or rule_digest(old)!=old['hash']:raise ValueError('Source integrity check failed')
    # materialize finite table; replace only matching cells, no silent precedence
    body=[{'when':c,'answer':answer if all(c[k]==v for k,v in condition.items()) else evaluate(old,c)} for c in cs]
    new=make_rule(body,old['version']+1,{'text':note[:1000],'kind':'contributor-approved demo correction','media':media,'approved_via':via},d if 'domain' in old else None)
    affected=[c for c in cs if evaluate(old,c)!=evaluate(new,c)]
    if not affected:raise ValueError('The correction does not change any decision')
    s['versions'].append(new)
    s['disputed']=[x for x in s.get('disputed',[]) if not all(x['context'][k]==v for k,v in condition.items())] # her stitch settles every square it runs through
    for a in s['attempts']:
        if a['status']=='SUPPORTED' and evaluate(new,a['context'])!=a['expected']:a['status']='REVIEW_REQUIRED'
    for m in s['missions']:
        if m['status']=='PENDING':m['status']='INVALIDATED' # even unaffected versions need fresh authority
    for q in s['questions']:
        if q['status']=='PENDING':q['status']='SUPERSEDED'
    for t in s['teachbacks']:
        if t['status'] in ('APPROVED','AWAITING_CONTRIBUTOR'):t['status']='REVIEW_REQUIRED'
    s['transfer']=transfer_plan(s,old,new)
    s['observations']={}; s['due']=now();event(s,'correction',version=new['version'],changed=len(affected),via=via);mission(s)
    return new

def hypothesis_rules(s):
    """The exception patterns still compatible with the contributor's answers. Guesses in chalk, never facts."""
    d=profile(s);cs=domain.contexts(d);out=[]
    for a,b in itertools.combinations(d['axes'],2):
        for v in d['axes'][a]:
            for w in d['axes'][b]:
                if all((cs[int(i)][a]==v and cs[int(i)][b]==w)==(x=='YES') for i,x in s['observations'].items()):out.append({a:v,b:w})
    return out

def draft(s):
    """One pattern left and at least one YES: the agent may point at it. It never proposes the answer or approves."""
    hs=hypothesis_rules(s);yes=[domain.contexts(profile(s))[int(i)] for i,x in s['observations'].items() if x=='YES']
    return {'when':hs[0],'answered':len(s['observations']),'because':yes,'status':'PROPOSED'} if len(hs)==1 and yes else None

def upcoming(s,n=2):
    """What the deterministic scheduler would prepare after the current case. A preview: nothing is stored."""
    t=copy.deepcopy(s);out=[]
    for _ in range(n):
        m=next((m for m in t['missions'] if m['status']=='PENDING'),None)
        if m: # assume the chalked case is answered as approved; a slip would change the plan
            e=evaluate(active(t),m['context']);m['status']='DONE';t['attempts'].append({'context':m['context'],'response':e,'expected':e,'status':'SUPPORTED','version':m['version'],'seed':False})
        m=mission(t)
        if not m:break
        out.append({'context':m['context'],'purpose':m['purpose']})
    return out

def hypotheses(d=domain.PAPER):
    # Candidate exception patterns for an unanswered contributor preference, not authorized facts.
    return list(dict.fromkeys(tuple('YES' if c[a]==v and c[b]==w else 'NO' for c in domain.contexts(d)) for a,b in itertools.combinations(d['axes'],2) for v in d['axes'][a] for w in d['axes'][b]))

COSTS=[1+(c['paper']=='stiff')+(c['shape']=='long')*2 for c in CONTEXTS]

def learner_focus(s):
    """Most recent unresolved, real base decision, never seeded history."""
    r=active(s)
    if not r:return None
    seen=set()
    for a in reversed(s['attempts']):
        k=canonical(a['context'])
        if a.get('seed') or k in seen:continue
        seen.add(k)
        if valid(a['context'],profile(s)) and (a['status']!='SUPPORTED' or a['response']!=evaluate(r,a['context'])):
            return a['context']
    return None

_picked={}
def select(s):
    """The same answers always lead to the same question, and fresh cloths are all alike: work it out once."""
    key=canonical([list(profile(s)['axes'].items()),s['observations'],[q['context'] for q in s['questions'] if q['status']=='ANSWERED' and q['answer']=='UNKNOWN'],[x['context'] for x in s.get('disputed',[]) if not x.get('inferred')],learner_focus(s)])
    if key not in _picked:
        if len(_picked)>=2000:_picked.clear()
        _picked[key]=_select(s)
    q,n=_picked[key];return q and {**copy.deepcopy(q),'id':uid(),'version':active(s)['version'],'at':now()},n

def _select(s):
    d=profile(s);cs=domain.contexts(d);axes=list(d['axes']);costs=[1+int(c[axes[0]]==d['axes'][axes[0]][1])+2*int(c[axes[2]]==d['axes'][axes[2]][1]) for c in cs]
    hs=[h for h in hypotheses(d) if all(h[int(i)]==a for i,a in s['observations'].items())]
    skip=[q['context'] for q in s['questions'] if q['status']=='ANSWERED' and q['answer']=='UNKNOWN']+[x['context'] for x in s.get('disputed',[]) if not x.get('inferred')] # she couldn't say, or already said it differs: don't ask again
    remaining=[i for i in range(len(cs)) if str(i) not in s['observations'] and cs[i] not in skip]
    if len(hs)<2:return None,len(hs)
    focus=learner_focus(s)
    distance=lambda i:sum(cs[i][k]!=focus[k] for k in axes) if focus else 0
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
            choices.append((cost,distance(i),i))
        best=min(choices) if choices else (0.0,0,None)
        return best[0],best[2]
    def gain(i):
        p=sum(h[i]=='YES' for h in hs)/len(hs)
        return -p*math.log2(p)-(1-p)*math.log2(1-p) if 0<p<1 else 0.0
    mode='exact_expected_effort'
    try:total,i=optimal(tuple(range(len(hs))))
    except OverflowError:
        mode='bounded_entropy_per_effort';scores=[(-gain(i)/costs[i],distance(i),i) for i in remaining if gain(i)>0];i=min(scores)[2] if scores else None;total=None
    if i is None:return None,len(hs)
    return {'id':uid(),'index':i,'context':cs[i],'cost':costs[i],'gain':round(gain(i),3),'candidates':len(hs),'policy':mode,'learner_focus':copy.deepcopy(focus),'expected_total_effort':round(total,3) if total is not None else None,'status':'PENDING','version':active(s)['version'],'at':now()},len(hs)

def questions_enabled(s):
    return s.get('questions_enabled',bool(any(a.get('seed') for a in s['attempts'])))

def request_question(s):
    if not active(s):raise ValueError('No active source')
    s['questions_enabled']=True;s['due']=min(s['due'],now()) if s.get('due') else now();event(s,'question_requested');return {'requested':True}

def tick(s,source,stamp=None):
    if s['revoked'] or not active(s):return False
    stamp=now() if stamp is None else stamp
    run=uid();queued=bool(prepare_patch(s,source,stamp,run))
    # Practice does not wait for contributor questions or teach-back approval.
    if not any(m['status']=='PENDING' for m in s['missions']):
        m=mission(s)
        if m:
            s['receipts'].append({'id':uid(),'run':run,'at':stamp,'source':source,'kind':'practice_prepared','mission':m['id'],'version':m['version']});event(s,'practice_prepared',mission=m['id']);queued=True
    if not questions_enabled(s) or stamp<s['due'] or any(q['status']=='PENDING' for q in s['questions']):return queued
    q,n=select(s);s['due']=stamp+86400
    if not q:s['questions_enabled']=False;return queued
    s['questions'].append(q);s['receipts'].append({'id':uid(),'run':run,'at':stamp,'source':source,'kind':'question_queued','question':q['id'],'version':q['version']});event(s,'question_queued',question=q['id']);return True

def suspect(s,version):
    """Every pattern still possible reaches these squares too. Inferred, not said: withheld, never marked as her words."""
    s['disputed']=[x for x in s.get('disputed',[]) if not x.get('inferred')];hs=hypothesis_rules(s)
    if hs and 'YES' in s['observations'].values():
        for c in domain.contexts(profile(s)):
            if not disputed(s,c) and all(all(c[k]==v for k,v in h.items()) for h in hs):s['disputed'].append({'context':dict(c),'at':now(),'version':version,'inferred':True})
        s['missions']=[m for m in s['missions'] if not (m['status']=='PENDING' and disputed(s,m['context']))]

def same_after_all(s,ctx,approved,via='demo'):
    """She takes back 'different here'. The approved answer counts again; stitches that came loose stay loose."""
    x=next((x for x in s.get('disputed',[]) if x['context']==ctx and not x.get('inferred')),None)
    if not x or not active(s) or approved is not True:raise ValueError('Nothing to take back there')
    s['disputed'].remove(x);i=str(domain.contexts(profile(s)).index(x['context']))
    if i in s['observations']:s['observations'][i]='NO'
    for q in s['questions']:
        if q['status']=='ANSWERED' and q['context']==ctx and q['answer']=='YES':q.update(answer='NO',via=via,answered_at=now())
    suspect(s,active(s)['version']);event(s,'question_answered',answer='NO',via=via);return x

def respond(s,qid,answer,approved,via='demo'):
    q=next((x for x in s['questions'] if x['id']==qid and x['status']=='PENDING'),None)
    if not q or not active(s) or q['version']!=active(s)['version'] or not approved or answer not in ('YES','NO','UNKNOWN'):raise ValueError('Current question and approval required')
    q['status']='ANSWERED';q['answer']=answer;q['via']=via;q['answered_at']=now()
    if answer!='UNKNOWN':
        s['observations'][str(q['index'])]=answer;ctx=q['context']
        s['disputed']=[x for x in s.get('disputed',[]) if x['context']!=ctx]
        if answer=='YES':
            s['disputed'].append({'context':dict(ctx),'at':now(),'via':via,'version':q['version']})
            s['missions']=[m for m in s['missions'] if not (m['status']=='PENDING' and m['context']==ctx)]
            for a in s['attempts']:
                if a['context']==ctx and a['status']=='SUPPORTED':a['status']='REVIEW_REQUIRED'
        suspect(s,q['version'])
    else:s['questions_enabled']=False
    s['due']=now()+86400;event(s,'question_answered',question=qid,answer=answer,via=via)

def flag_gap(s,context,label=''):
    d=profile(s)
    if s['revoked'] or not active(s):raise ValueError('No active source')
    if not isinstance(context,dict):raise ValueError('Invalid situation')
    clean={k:(context.get(k) if context.get(k) in d['axes'][k] else 'other') for k in d['axes']}
    if all(v!='other' for v in clean.values()):raise ValueError('The notebook already covers this')
    label=' '.join(str(label or '').split())[:60]
    same=next((g for g in s.setdefault('gaps',[]) if g['context']==clean and g.get('label','').casefold()==label.casefold()),None)
    if same:return same
    if sum(not g.get('answer') for g in s['gaps'])>=4:raise ValueError('Four questions are already waiting. Let those be answered first')
    if len(s['gaps'])>=24:raise ValueError('This cloth has no room for another patch')
    g={'id':uid(),'context':clean,'label':label,'at':now()};s['gaps'].append(g);event(s,'gap_flagged',gap=g['id']);return g

def answer_gap(s,gid,note,approved,via='demo',decision=None,version=None,media=None):
    """Her own words about one uncovered situation. Quoted back for that situation only; never generalised into the rule."""
    if s['revoked'] or not active(s) or approved is not True:raise ValueError('Active contributor approval required')
    g=next((g for g in s.get('gaps',[]) if g['id']==gid),None)
    if not g or (g.get('answer') and (decision is None or patch_active(s,g))):raise ValueError('That question is no longer open')
    if decision is not None:
        r=active(s)
        if type(version) is not int or version!=r['version'] or rule_digest(r)!=r['hash']:raise ValueError('Source changed; reload before approving')
        if not exact_gap(s,g):raise ValueError('Give exactly one new named condition and all other conditions')
        if decision not in profile(s)['actions'] or decision==ASK:raise ValueError('Choose one specific approved action')
        # Legacy notes and stale structured patches require a fresh contributor approval.

    note=str(note or '').strip()[:500]
    if not note:raise ValueError('Say it in your own words before approving')
    g['answer']={'note':note,'at':now(),'via':via,'version':active(s)['version']}
    if decision is not None:
        g['answer'].update(decision=decision,media=media,base_hash=active(s)['hash'])
        g['answer']['fingerprint']=patch_hash(g)
        g.pop('practice',None);g.pop('patch_attempts',None)
    event(s,'gap_answered',gap=gid,via=via);return g

def unsew_gap(s,gid,approved,via='demo'):
    """The contributor takes a patch back. The question stays open; nothing learned from it is kept."""
    if s['revoked'] or approved is not True:raise ValueError('Active contributor approval required')
    g=next((g for g in s.get('gaps',[]) if g['id']==gid and g.get('answer')),None)
    if not g:raise ValueError('There is nothing sewn there to take back')
    media=g.pop('answer').get('media');g.pop('practice',None);g.pop('patch_attempts',None)
    event(s,'gap_unsewn',gap=gid,via=via);return media

def exact_gap(s,g):
    d=profile(s);ctx=g['context'];name=g.get('label','')
    unknown=[k for k in d['axes'] if ctx.get(k)=='other']
    return (set(ctx)==set(d['axes']) and len(unknown)==1 and bool(name.strip())
            and all(ctx[k]=='other' or ctx[k] in d['axes'][k] for k in d['axes'])
            and name.casefold() not in {v.casefold() for v in d['axes'][unknown[0]]}|{'other'}
            and not any(0xd800<=ord(c)<=0xdfff for c in name))

def patch_hash(g):
    a=g['answer']
    return digest({'id':g['id'],'context':g['context'],'label':g['label'],
                   'approval':{k:v for k,v in a.items() if k!='fingerprint'}})

def patch_active(s,g):
    r=active(s);a=g.get('answer') or {}
    return bool(r and r.get('approved') and rule_digest(r)==r['hash'] and exact_gap(s,g)
                and a.get('decision') in profile(s)['actions'] and a.get('decision')!=ASK
                and a.get('via') in ('demo','linked_desk') and a.get('version')==r['version'] and a.get('base_hash')==r['hash']
                and a.get('fingerprint')==patch_hash(g))

def patch_answer_for(s,ctx,name):
    """Exact scope only; base answer_for retains strict abstention outside the original grid."""
    if not isinstance(ctx,dict) or not isinstance(name,str):return ASK
    name=' '.join(name.split()).casefold()
    matches=[g['answer']['decision'] for g in s.get('gaps',[]) if g['context']==ctx
             and g.get('label','').casefold()==name and patch_active(s,g)]
    return matches[0] if len(matches)==1 else ASK

def patch_pending(s):
    return next((g for g in s.get('gaps',[]) if patch_active(s,g)
                 and (g.get('practice') or {}).get('status')=='PENDING'),None)

def prepare_patch(s,source,stamp=None,run=None,gid=None):
    """gid: the learner asked for this very patch; whatever else was waiting is set aside, not lost."""
    waiting=patch_pending(s)
    if waiting and (gid is None or waiting['id']==gid):return None
    candidates=[g for g in s.get('gaps',[]) if patch_active(s,g)
                and len(g.get('patch_attempts',[]))<3
                and not any(a['supported'] for a in g.get('patch_attempts',[]))]
    if not candidates:return None
    if gid is not None:
        candidates=[g for g in candidates if g['id']==gid]
        if not candidates:return None
        if waiting:waiting['practice']['status']='SET_ASIDE'
    focus=learner_focus(s)
    def rank(g):
        distance=sum(v!='other' and v!=focus.get(k) for k,v in g['context'].items()) if focus else 0
        return (0 if g.get('patch_attempts') else 1,distance,g['at'],g['id'])
    g=min(candidates,key=rank);stamp=now() if stamp is None else stamp
    g['practice']={'id':uid(),'status':'PENDING','fingerprint':g['answer']['fingerprint'],'source':source,'at':stamp}
    s['receipts'].append({'id':uid(),'run':run or uid(),'at':stamp,'source':source,'kind':'patch_practice_prepared','gap':g['id'],'version':active(s)['version']})
    event(s,'patch_practice_prepared',gap=g['id']);return g

def attempt_patch(s,gid,mid,response):
    g=patch_pending(s)
    if not g or g['id']!=gid or g['practice']['id']!=mid or g['practice']['fingerprint']!=g['answer']['fingerprint']:
        raise ValueError('This patch is not current')
    if response not in profile(s)['actions']:raise ValueError('Unknown decision')
    expected=patch_answer_for(s,g['context'],g['label'])
    if expected==ASK:raise ValueError('This patch cannot be graded')
    a={'id':uid(),'response':response,'supported':response==expected,'fingerprint':g['answer']['fingerprint'],'at':now()}
    g['patch_attempts']=g.get('patch_attempts',[])+[a];g['practice']['status']='DONE'
    event(s,'patch_attempt',gap=gid,supported=a['supported'])
    return {**a,'expected':expected}

def patch_summary(s):
    ready=[g for g in s.get('gaps',[]) if patch_active(s,g)]
    p=patch_pending(s)
    return {'approved':len(ready),'supported':sum(any(a['supported'] for a in g.get('patch_attempts',[])) for g in ready),
            'pending':p['id'] if p else None,'available':sum(len(g.get('patch_attempts',[]))<3 and not any(a['supported'] for a in g.get('patch_attempts',[])) for g in ready)}


def mark_seen(s):s['seen_n']=[len(s.get('receipts',[])),len(s.get('events',[]))]

def away(s,since):
    """Real, attributed activity the learner has not been shown; never synthesised. Counted by position, so same-second news is kept."""
    out=[];n=s.get('seen_n')
    for i,r in enumerate(s.get('receipts',[])):
        if (i>=n[0] if n else r['at']>since):out.append({'at':r['at'],'kind':r['kind'],'source':r['source']})
    for i,e in enumerate(s.get('events',[])):
        if (i>=n[1] if n else e['at']>since) and e['kind'] in ('correction','question_answered','teachback_review','gap_answered') and e.get('via')!='demo':out.append({'at':e['at'],'kind':e['kind'],'source':e.get('via','desk'),**({'item':e['item']} if e.get('item') else {})})
    return sorted(out,key=lambda x:x['at'])[-8:]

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
    s.pop('transfer',None);s.pop('seen_n',None);s['gaps']=[];s['disputed']=[];s['questions_enabled']=False;s['teachbacks']=[];s['observations']={};s['requests']={};s['consumed']=[];s['events']=[];event(s,'withdrawn')

def agent_brief(s):
    """Honest, deterministic agent status & next-question recommendation computed from real state."""
    r=active(s);d=profile(s);cs=domain.contexts(d)
    total=len(cs)
    if not r or s['revoked']:
        return {'active':False,'coverage':{'verified':0,'review_needed':0,'unseen':total,'total':total},'gaps':0,'candidates':0,'hypotheses':[],'draft':None,'upcoming':[],'why_current':'Source withdrawn — the agent is stopped.','next_question':None,'last_receipt':None,'cron_runs':0,'manual_runs':0,'safety':{'unapproved_active':0,'guesses_made':0}}
    by={}
    for a in s['attempts']:
        if not a.get('seed'):by[canonical(a['context'])]=a
    verified=sum(a['status']=='SUPPORTED' and not disputed(s,a['context']) and a['response']==evaluate(r,a['context']) for a in by.values())
    review_needed=sum(a['status']=='REVIEW_REQUIRED' for a in s['attempts'])
    seen_learner=len(by)
    unseen=max(0,total-seen_learner)
    pend=next((m for m in s['missions'] if m['status']=='PENDING'),None)
    who=d.get('persona','the contributor')
    reasons={
        'CORRECTION_TRANSFER':f'Page {r["version"]} changed this answer — checking if you carried the new rule across.',
        'CONTRAST_CONTROL':f'Right beside the changed case, but untouched by page {r["version"]} — testing the exact boundary.',
        'TARGETED_PRACTICE':'Your last answer differed from the approved notebook — picking the closest fresh case to reinforce the rule.',
        'RECHECK':'Re-checking a case affected by a recent rule change or miss.',
        'REHEARSAL':'All distinct situations have been shown — offering a bounded rehearsal.',
        'SELF_CHOSEN':'You picked this one yourself.',
        'NEW_CASE':'Selected an unseen situation to expand coverage beyond the initial examples.'
    }
    why_current=reasons.get(pend['purpose'],'Monitoring approved rules and waiting for the next run.') if pend else 'No pending case right now — ready to prepare the next one.'
    hs=[h for h in hypotheses(d) if all(h[int(i)]==a for i,a in s['observations'].items())]
    next_q=next((q for q in s['questions'] if q['status']=='PENDING'),None)
    preview_q=None
    if not next_q and questions_enabled(s) and len(hs)>=2:
        cand,_=select(s)
        if cand:
            yes_n=sum(h[cand['index']]=='YES' for h in hs)
            no_n=len(hs)-yes_n
            preview_q={'context':cand['context'],'candidates':len(hs),'yes_split':yes_n,'no_split':no_n,'gain':cand['gain'],'cost':cand['cost'],'policy':cand['policy']}
    recs=s.get('receipts',[]);runs=lambda src:len({x.get('run',x['id']) for x in recs if x['source']==src})
    last_rec=recs[-1] if recs else None
    return {
        'active':True,
        'coverage':{'verified':verified,'review_needed':review_needed,'unseen':unseen,'total':total},
        'gaps':sum(not g.get('answer') for g in s.get('gaps',[])),
        'hypotheses':hypothesis_rules(s),'draft':draft(s),'upcoming':upcoming(s),
        'candidates':len(hs),
        'why_current':why_current,
        'current_purpose':pend['purpose'] if pend else None,
        'queued_question':{'id':next_q['id'],'context':next_q['context'],'candidates':next_q['candidates'],'gain':next_q['gain'],'cost':next_q['cost'],'policy':next_q['policy']} if next_q else None,
        'preview_question':preview_q,
        'last_receipt':last_rec,
        'cron_runs':runs('cron_exec'),
        'manual_runs':runs('manual_ui')+runs('manual_cli'),
        'safety':{'unapproved_active':int(not r.get('approved') or rule_digest(r)!=r['hash']),'guesses_made':0},
        'persona':who
    }

def keepsake(s):return not s['revoked'] and bool(s['versions']) and profile(s)['title']==domain.RICE['title'] and s['versions'][0]['source']['kind']=='fictional fixture'

def public(s,viewer='learner'):
    out=copy.deepcopy(s);out.pop('requests',None);out.pop('seen_n',None)
    if viewer=='desk':out['teachbacks']=[t for t in out['teachbacks'] if t['status']!='SELF_PRACTICE'];[a.pop('why',None) for a in out['attempts']] # kept by the learner, for the learner
    out.pop('consumed',None)
    for m in out['missions']:
        if m['status']=='PENDING':m.pop('expected',None)
    d=profile(s);out['learning']=learning(s);out['transfer']=transfer_status(s);out['questions_enabled']=questions_enabled(s);out['domain']=d;out['actions']=d['actions'];out['axes']=d['axes'];out.setdefault('gaps',[]);out.setdefault('disputed',[]);out.pop('desk_demo',None);out['hypothesis_count']=len([h for h in hypotheses(d) if all(h[int(i)]==a for i,a in s['observations'].items())]);out['agent']=agent_brief(s)
    out['patches']=patch_summary(s)
    for g in out['gaps']:
        original=next(x for x in s.get('gaps',[]) if x['id']==g['id'])
        g['playable']=patch_active(s,original)
        if not g['playable'] and g.get('answer',{}).get('decision'):
            g['historical']=True
    for v in out['versions']:
        if not v.get('revoked') and rule_digest(v)!=v['hash']:v['body']=[] # the page can't repeat what no longer matches its fingerprint
    if keepsake(s):out['keepsake']=domain.KEEPSAKE
    return out


