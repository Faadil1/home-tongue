"""Bounded binary decision domains, authored explicitly by the contributor."""
import itertools

ASK_LABEL='Ask the contributor — the record does not cover this'
PAPER={'title':'Fold a paper parcel','persona':'The maker','axes':{'paper':['soft','stiff'],'finish':['plain','patterned'],'shape':['square','long'],'crease':['fresh','precreased']},'actions':{'FOLD':'Fold along the existing guide','SCORE':'Make a gentle guide crease first','REVERSE':'Turn the decorated face down before making the guide','ASK':ASK_LABEL},'phrases':{'paper':{'soft':'The paper is soft','stiff':'The paper is stiff'},'finish':{'plain':'The finish is plain','patterned':'The finish is patterned'},'shape':{'square':'It is a square sheet','long':'It is a long sheet'},'crease':{'fresh':'The crease is fresh','precreased':'It is pre-creased'}},'exception':{'when':{'paper':'stiff','finish':'patterned'},'answer':'REVERSE','note':'When the paper is stiff and patterned, turn the decorated face down before making the guide. This is our fictional practice rule.'},'question':'Does this situation require a different handling preference?'}
WELCOME={'title':'Welcome someone into our home','persona':'Auntie Mae','axes':{'guest preference':['conversation','quiet'],'arrival':['expected','unexpected'],'room':['busy','calm'],'visit':['short','long']},'actions':{'FOLD':'Invite the guest to the shared table','SCORE':'Offer a quiet seat and let them settle','REVERSE':'Ask where they would feel most comfortable before seating them','ASK':ASK_LABEL},'phrases':{'guest preference':{'conversation':'They prefer conversation','quiet':'They prefer quiet'},'arrival':{'expected':'They are expected','unexpected':'They arrive unexpectedly'},'room':{'busy':'The room is busy','calm':'The room is calm'},'visit':{'short':'It is a short visit','long':'It is a long visit'}},'exception':{'when':{'guest preference':'quiet','room':'busy'},'answer':'REVERSE','note':'When a guest prefers quiet and the room is busy, ask where they would feel most comfortable before choosing a seat.'},'question':'Would this situation need an exception to the usual welcome?'}

RICE_TEXT='Nana Rose\'s Sunday rice (a fictional recipe). New-crop rice is tender, so add water just below the first knuckle. Old rice is thirsty, so add water right up to the first knuckle.'
RICE={'title':"Nana Rose's Sunday rice",'persona':'Nana Rose','axes':{'rice':['new','old'],'pot':['thin','heavy'],'flame':['low','high'],'batch':['small','large']},
 'actions':{'FOLD':'Water just below the first knuckle','SCORE':'Water right up to the first knuckle','REVERSE':'Toast the rice in oil first, then water to the knuckle','ASK':ASK_LABEL},
 'phrases':{'rice':{'new':'The rice is new-crop','old':'The rice is old'},'pot':{'thin':'The pot is thin-bottomed','heavy':'The pot is heavy-bottomed'},'flame':{'low':'The flame is low','high':'The flame is high'},'batch':{'small':'It is a small batch','large':'It is a large batch'}},
 'exception':{'when':{'pot':'thin','flame':'high'},'answer':'REVERSE','note':'Careful with my thin pot on a high flame: it scorches before it steams. Toast the rice in oil first, then add water to the knuckle.'},
 'fixture':{'text':RICE_TEXT,'seed':[2,10,12],'first':3},
 'question':'Would this kitchen need something different from the usual?'}
# Who she is, kept apart from what she approved: never part of a rule, its hash, or an answer. Fictional, like the recipe.
KEEPSAKE={'card':['rice','water, to the knuckle','low, till it goes quiet'],'sign':'Rose',
 'hello':'I wrote that card years ago. Water to the knuckle, it says. It doesn\'t say old rice or new, thin pot or heavy. Nobody ever asked me.',
 'memory':'That thin pot was my mother\'s. The first winter it was mine, I burned the rice three Sundays running.',
 'close':'Good. Now you won\'t have to burn three Sundays to find that out.'}
def spoken(which):
    """The only sentences that may ever be sent for synthesis in the demo. Nothing typed by a visitor can reach this list."""
    return {'hello':KEEPSAKE['hello'],'v1':RICE_TEXT[RICE_TEXT.index('New-crop'):],'note':KEEPSAKE['memory']+' '+RICE['exception']['note'],'close':KEEPSAKE['close']}.get(which)
LINES=('hello','v1','note','close')
def contexts(d):return [dict(zip(d['axes'],v)) for v in itertools.product(*d['axes'].values())]
def clean(x,n):
    if not isinstance(x,str) or not x.strip() or len(x.strip())>n:raise ValueError('Complete each field within its character limit')
    return x.strip()
def custom(p):
    title=clean(p.get('title'),100); rows=p.get('axes'); labels=p.get('actions')
    if not isinstance(rows,list) or len(rows)!=4 or not isinstance(labels,list) or len(labels)!=3:raise ValueError('Use four two-value conditions and three actions')
    axes={}
    for row in rows:
        k=clean(row.get('name'),40);a=clean(row.get('a'),40);b=clean(row.get('b'),40)
        if k in ('__proto__','constructor','prototype') or k in axes or a.casefold()==b.casefold():raise ValueError('Conditions and their values must be distinct')
        if 'other' in (a.casefold(),b.casefold()):raise ValueError('Use a more exact word than “other”')
        axes[k]=[a,b]
    actions=dict(zip(('FOLD','SCORE','REVERSE'),[clean(x,150) for x in labels]))
    if len(set(v.casefold() for v in actions.values()))!=3:raise ValueError('Actions must be distinct')
    actions['ASK']=ASK_LABEL
    who=' '.join(str(p.get('persona') or '').split())[:40]
    return {'title':title,**({'persona':who} if who else {}),'axes':axes,'actions':actions,'exception':None,'question':'Would this situation need an exception to the approved instruction?'}
