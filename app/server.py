"""Fixture-only web service; stdlib, SQLite, no provider key in process."""
import argparse, hashlib, hmac, io, json, os, re, secrets, sqlite3, subprocess, time, urllib.request, urllib.parse, wave
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from . import core, domain

ROOT=Path(__file__).parent/'static'
DB=Path(os.environ.get('HT_DB','data/home-tongue.sqlite'))
MAX_AUDIO=2_000_000
NARRATION_RATE=24000
NARRATION_MAX_SECONDS=40
NARRATION_ATTEMPTS=2
MAX_DAILY_AUDIO=50
MAX_SESSIONS=500
IDLE=86400
UNUSED=10
VOICE='aura-2-athena-en' # Deepgram lists it as mature, calm, for storytelling
OLD_VOICE='aura-2-thalia-en' # the earlier welcome sentence keeps the voice it was cached with
SCHEMA=5
CONTRIB={'correct','answer_question','review','answer_gap','unsew_gap','ask_me','revoke','same_after_all'}
DESK_ALLOWED=CONTRIB|{'boundary'}
MAX_DESKS=3
CHEST=6
ASSETS={'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript; charset=utf-8'),'/cloth.js':('cloth.js','text/javascript; charset=utf-8'),'/style.css':('style.css','text/css; charset=utf-8'),
  '/caprasimo.woff2':('fonts/caprasimo.woff2','font/woff2'),'/sofia.woff2':('fonts/sofia.woff2','font/woff2'),'/hand.woff2':('fonts/cedarville.woff2','font/woff2'),
  # HT-R10 interface, kept as a working fallback on the same data.
  '/classic':('classic/index.html','text/html; charset=utf-8'),'/classic/app.js':('classic/app.js','text/javascript; charset=utf-8'),'/classic/style.css':('classic/style.css','text/css; charset=utf-8')}

def db():
    DB.parent.mkdir(parents=True,exist_ok=True)
    c=sqlite3.connect(DB,timeout=10);c.row_factory=sqlite3.Row
    c.executescript('''PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,csrf TEXT NOT NULL, state TEXT NOT NULL, touched INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY,session TEXT NOT NULL,data BLOB NOT NULL,transcript TEXT NOT NULL,FOREIGN KEY(session) REFERENCES sessions(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS audio_usage(day TEXT PRIMARY KEY, count INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS demo_narration(id INTEGER PRIMARY KEY CHECK(id=1), attempts INTEGER NOT NULL, last INTEGER NOT NULL, data BLOB);
    CREATE TABLE IF NOT EXISTS narration_cache(key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, last INTEGER NOT NULL, data BLOB);
    CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, started INTEGER NOT NULL, finished INTEGER, source TEXT NOT NULL, cloths INTEGER NOT NULL DEFAULT 0, questions INTEGER NOT NULL DEFAULT 0, squares INTEGER NOT NULL DEFAULT 0, revision TEXT NOT NULL, boot TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS desks(token TEXT PRIMARY KEY, session TEXT NOT NULL, created INTEGER NOT NULL, FOREIGN KEY(session) REFERENCES sessions(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS demo_narration_pcm(id INTEGER PRIMARY KEY CHECK(id=1), attempts INTEGER NOT NULL, last INTEGER NOT NULL, data BLOB);
    ''');return c

def load(c,sid):
    r=c.execute('SELECT * FROM sessions WHERE id=?',(sid,)).fetchone()
    if not r:raise ValueError('Session expired; reload')
    return json.loads(r['state']),r['csrf']

def save(c,sid,s):c.execute('UPDATE sessions SET state=?,touched=? WHERE id=?',(core.canonical(s),core.now(),sid))

def revision():
    """The commit that is deployed: from the service, or from the file the deploy script leaves (the scheduler has no service environment)."""
    try:return os.environ.get('HT_REVISION') or (Path(__file__).parent/'REVISION').read_text().strip() or 'unknown'
    except OSError:return 'unknown'

BLANK="""json_array_length(state,'$.versions')=1 AND json_array_length(state,'$.attempts')<=3 AND json_array_length(state,'$.gaps')=0 AND json_array_length(state,'$.teachbacks')=0 AND json_extract(state,'$.versions[0].source.kind')='fictional fixture'"""
def room(c):
    """A public demo must not lock out the next visitor, nor lose anyone's work to a crowd. At capacity, the oldest cloths nobody has touched
    go, one for each seat needed. A cloth with work in it goes only if there is nothing else, it has no private link, and nobody came for a day."""
    def over():return c.execute('SELECT count(*) FROM sessions').fetchone()[0]-MAX_SESSIONS+1
    free=' AND NOT EXISTS(SELECT 1 FROM desks WHERE desks.session=sessions.id)'
    untouched=free+' AND '+BLANK+" AND state LIKE '%\"seed\":true%' AND state NOT LIKE '%\"ANSWERED\"%' AND (SELECT count(*) FROM json_each(state,'$.attempts') WHERE json_extract(value,'$.seed') IS NULL)=0"
    for where,age in ((untouched,UNUSED),(free,IDLE)):
        if over()<=0:return
        c.execute('DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE touched<=?'+where+' ORDER BY touched LIMIT ?)',(core.now()-age,over()))
    if over()>0:raise ValueError('Every seat is taken right now. Try again in a few minutes.')

def view(c,s,who='learner'):
    out=core.public(s,who);r=c.execute("SELECT started FROM runs WHERE source='cron_exec' AND finished IS NOT NULL AND started>=? ORDER BY started DESC LIMIT 1",(s.get('created',0),)).fetchone()
    out['agent']['last_wake']=r['started'] if r and not s['revoked'] else None;return out

def session(c,sid):
    if sid and c.execute('SELECT 1 FROM sessions WHERE id=?',(sid,)).fetchone():return sid,False
    c.execute('BEGIN IMMEDIATE')
    room(c)
    sid=core.uid()+core.uid();c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(sid,core.uid(),core.canonical(core.initial(domain.RICE)),core.now()));c.commit();return sid,True

def desk_hash(tok):return hashlib.sha256(tok.encode()).hexdigest()

def desk_session(c,tok):
    if not re.fullmatch(r'[A-Za-z0-9_-]{20,64}',tok or ''):raise PermissionError('This desk link is not valid')
    r=c.execute('SELECT session FROM desks WHERE token=?',(desk_hash(tok),)).fetchone()
    if not r:raise PermissionError('This desk link is not valid or was withdrawn')
    return r['session']

def apply(s,action,p,c,sid,who='learner'):
    if action in CONTRIB and who=='learner':raise PermissionError("Only Nana can approve this. Step into Nana's desk first.")
    via={'demo':'demo','desk':'linked_desk'}.get(who,'demo')
    if action=='desk_link':
        if who!='learner':raise PermissionError('Only the learner session can create a desk link')
        if s['revoked']:raise ValueError('Source withdrawn')
        if c.execute('SELECT count(*) FROM desks WHERE session=?',(sid,)).fetchone()[0]>=MAX_DESKS:raise ValueError('Three desk links are already open')
        tok=secrets.token_urlsafe(24);c.execute('INSERT INTO desks VALUES(?,?,?)',(desk_hash(tok),sid,core.now()));core.event(s,'desk_link_created');return {'token':tok}
    if action=='flag_gap':return core.flag_gap(s,p.get('context',{}),p.get('label',''))
    if action=='answer_gap':
        clip=p.get('clip')
        if clip and (who!='demo' or not c.execute('SELECT 1 FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone()):
            raise ValueError('Invalid source recording')
        old=next((((g.get('answer') or {}).get('media')) for g in s.get('gaps',[]) if g['id']==p.get('gap')),None)
        g=core.answer_gap(s,p.get('gap'),p.get('note'),p.get('approved'),via,p.get('decision'),p.get('version'),clip)
        if old and old!=clip:c.execute('DELETE FROM clips WHERE id=? AND session=?',(old,sid))
        return g
    if action=='unsew_gap':
        clip=core.unsew_gap(s,p.get('gap'),p.get('approved'),via)
        if clip:c.execute('DELETE FROM clips WHERE id=? AND session=?',(clip,sid))
        return {'gap':p.get('gap')}
    if action=='prepare_patch':
        if who!='learner':raise PermissionError('Learner practice only')
        want=p.get('gap')
        if want:g=core.prepare_patch(s,'manual_ui',gid=want) or next((x for x in [core.patch_pending(s)] if x and x['id']==want),None)
        else:g=core.patch_pending(s) or core.prepare_patch(s,'manual_ui')
        return {'gap':g['id'] if g else None}
    if action=='attempt_patch':
        if who!='learner':raise PermissionError('Learner practice only')
        return core.attempt_patch(s,p.get('gap'),p.get('practice'),p.get('response'))
    if action=='ask_me':
        # The contributor volunteers for one more question now, instead of waiting for the daily pace.
        core.request_question(s);return {'queued':core.tick(s,'manual_ui')}
    if action=='attempt':
        clip=p.get('clip')
        if clip and not c.execute('SELECT 1 FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone():raise ValueError('Invalid recording')
        a=core.attempt(s,p['mission'],p['response'],str(p.get('why','')));a['clip']=clip;return a
    if action=='next':return core.choose(s,p['context']) if p.get('context') is not None else core.mission(s)
    if action=='correct':
        if 'version' in p and (not core.active(s) or p['version']!=core.active(s)['version']):raise ValueError('Source changed; reload before approving')
        clip=p.get('clip');media=None
        if clip:
            r=c.execute('SELECT transcript FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone()
            if not r:raise ValueError('Invalid audio source')
            media=clip
        return core.correct(s,p['condition'],p['answer'],str(p['note']),p.get('approved') is True,media,via)
    if action=='boundary':return {'result':core.answer_for(s,p.get('context',{}))}
    if action=='request_question':return core.request_question(s)
    if action=='manual_tick':return {'queued':core.tick(s,'manual_ui')}
    if action=='answer_question':return core.respond(s,p['question'],p['answer'],p.get('approved') is True,via)
    if action=='same_after_all':return core.same_after_all(s,p.get('context'),p.get('approved'),via)
    if action=='teachback':
        if s['revoked'] or not core.active(s):raise ValueError('Source revoked')
        t=str(p.get('text','')).strip()[:1000];clip=p.get('clip')
        if clip and not c.execute('SELECT 1 FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone():raise ValueError('Invalid recording')
        if not t:raise ValueError('Explain the principle first')
        a={'id':core.uid(),'text':t,'clip':clip,'version':core.active(s)['version'],'status':'AWAITING_CONTRIBUTOR' if p.get('request_review',True) is True else 'SELF_PRACTICE','at':core.now()};s['teachbacks'].append(a);core.event(s,'teachback',item=a['id']);return a
    if action=='request_review':
        t=next((x for x in s['teachbacks'] if x['id']==p.get('id') and x['status']=='SELF_PRACTICE'),None)
        if not t or not core.active(s) or t['version']!=core.active(s)['version']:raise ValueError('Current self-practice required')
        t['status']='AWAITING_CONTRIBUTOR';core.event(s,'teachback_review_requested',item=t['id']);return t
    if action=='review':
        t=next((x for x in s['teachbacks'] if x['id']==p.get('id') and x['status']=='AWAITING_CONTRIBUTOR'),None)
        if s['revoked'] or not t or p.get('approved') is not True or p.get('decision') not in ('APPROVED','NEEDS_ADJUSTMENT'):raise ValueError('Explicit review required')
        t['status']=p['decision'];t['review_via']=via;t['review_note']=str(p.get('note',''))[:500];core.event(s,'teachback_review',item=t['id'],via=via);return t
    if action=='revoke':
        if p.get('confirmed') is not True:raise ValueError('Confirm withdrawal')
        core.revoke(s);c.execute('DELETE FROM clips WHERE session=?',(sid,));c.execute('DELETE FROM desks WHERE session=?',(sid,));return {'revoked':True}
    raise ValueError('Unknown action')

def validate_wave(data):
    if len(data)>MAX_AUDIO:raise ValueError('Audio too large')
    try:
        with wave.open(io.BytesIO(data),'rb') as w:
            n=w.getnframes();rate=w.getframerate()
            if w.getnchannels()!=1 or w.getsampwidth()!=2 or not 8000<=rate<=48000 or not 0.25<=n/rate<=25 or len(w.readframes(n))!=n*2:raise ValueError('Use mono PCM WAV, 0.25–25 seconds')
            return n/rate
    except (EOFError,wave.Error,ZeroDivisionError) as e:raise ValueError('Invalid PCM WAV') from e

def gateway():
    # Gateway discovery only, no direct provider API fallback or user-controlled URL.
    found=json.loads(subprocess.check_output(['sprite-env','connectors','find','deepgram'],timeout=12))
    url=found.get('connector',{}).get('gateway_base_url','')
    if found.get('match')!='connected' or not re.fullmatch(r'http://sprite\.internal/v1/gateway/deepgram/[A-Za-z0-9_-]+',url):raise RuntimeError('Deepgram gateway unavailable')
    return url

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def transcribe(data):
    url=gateway()
    req=urllib.request.Request(url+'/v1/listen?model=nova-3&language=en&smart_format=true&mip_opt_out=true',data=data,headers={'Content-Type':'audio/wav'},method='POST')
    # Prevent gateway redirects to arbitrary hosts.
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=35) as r:result=json.loads(r.read(2_000_000))
    a=result['results']['channels'][0]['alternatives'][0]
    return {'transcript':str(a['transcript'])[:4000],'confidence':float(a.get('confidence',0)),'request_id':str(result['metadata']['request_id'])[:100],'duration':result['metadata'].get('duration')}

def narration_wav(pcm, rate=NARRATION_RATE):
    # Provider returns a bounded mono signed little-endian PCM stream. Write a
    # complete WAV header ourselves, rather than trusting streaming RIFF sizes.
    if rate!=NARRATION_RATE or len(pcm)%2 or not rate//2<=len(pcm)<=rate*2*NARRATION_MAX_SECONDS:
        raise ValueError('Invalid narration PCM length or sample rate')
    output=io.BytesIO()
    with wave.open(output,'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(pcm)
    return output.getvalue()

def synthesize_demo(text=core.WELCOME_TEXT,voice=OLD_VOICE):
    if voice not in (VOICE,OLD_VOICE):raise ValueError('Unknown voice')
    req=urllib.request.Request(gateway()+'/v1/speak?model='+voice+'&encoding=linear16&container=none&sample_rate=24000&mip_opt_out=true',data=json.dumps({'text':text}).encode(),headers={'Content-Type':'application/json'},method='POST')
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=35) as r:
        if r.headers.get_content_type()!='audio/l16':
            raise ValueError('Unexpected narration response audio format')
        rate=r.headers.get_param('rate')
        if rate is not None and rate!=str(NARRATION_RATE):
            raise ValueError('Unexpected narration sample rate')
        pcm=r.read(NARRATION_RATE*2*NARRATION_MAX_SECONDS+1)
    return narration_wav(pcm)

def narration_text(s,which):
    """Only fixed fictional fixture sentences may be synthesized; never user text."""
    r=core.active(s)
    if not r or s['revoked']:return None
    if core.keepsake(s):
        if which=='v1' and r['version']!=1:return None
        return domain.spoken(which)
    first=r['version']==1 and r['source']['kind']=='fictional fixture' and r['source']['media'] is None
    return core.WELCOME_TEXT if which=='v1' and first and r['source']['text']==core.WELCOME_TEXT else None

def narration_voice(text):return OLD_VOICE if text==core.WELCOME_TEXT else VOICE
def narration_key(text):return hashlib.sha256((text if narration_voice(text)==OLD_VOICE else VOICE+'\n'+text).encode()).hexdigest()

def narrate(text):
    """Cached audio, or one bounded provider attempt. The attempt is counted before the call, so a crash can't make it free."""
    key=narration_key(text)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        if text==core.WELCOME_TEXT:
            for tbl in ('demo_narration','demo_narration_pcm'):
                old=c.execute(f'SELECT data FROM {tbl} WHERE id=1').fetchone()
                if old and old['data']:return bytes(old['data']),True
        row=c.execute('SELECT * FROM narration_cache WHERE key=?',(key,)).fetchone()
        if row and row['data']:return bytes(row['data']),True
        fresh=row and core.now()-row['last']>=86400 # a bad day doesn't silence her for good
        if row and not fresh and (row['attempts']>=NARRATION_ATTEMPTS or core.now()-row['last']<60):raise ValueError('Narration unavailable or already being prepared; use device voice')
        c.execute('INSERT INTO narration_cache VALUES(?,1,?,NULL) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN ? THEN 1 ELSE attempts+1 END,last=excluded.last',(key,core.now(),bool(fresh)));c.commit()
    data=synthesize_demo(text,narration_voice(text))
    with db() as c:c.execute('UPDATE narration_cache SET data=? WHERE key=?',(data,key));c.commit()
    return data,False

class Handler(BaseHTTPRequestHandler):
    timeout=20 # a stalled connection gives its thread back
    def log_message(self,*args):pass
    def send(self,data,status=200,typ='application/json',cookie=None,chest=None):
        if not isinstance(data,bytes):data=json.dumps(data).encode()
        self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        tail='; Path=/; HttpOnly; SameSite=Strict'+('; Secure' if os.environ.get('HT_SECURE_COOKIE')=='1' else '')
        if cookie:self.send_header('Set-Cookie',f'ht={cookie}'+tail)
        if chest is not None:self.send_header('Set-Cookie','ht_chest='+'.'.join(chest)+f'; Max-Age={86400*7}'+tail)
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(data)
    def sid(self):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''));v=cookie.get('ht');return v.value if v and re.fullmatch('[a-f0-9]{64}',v.value) else None
    def chest(self,*extra):
        """Other cloths this browser has started. Session ids stay in an HttpOnly cookie; the page only sees positions."""
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''));v=cookie.get('ht_chest')
        ids=[x for x in (v.value.split('.') if v else []) if re.fullmatch('[a-f0-9]{64}',x)]
        for x in extra:
            if x: # most recently opened last, so the one in use is never the one dropped
                if x in ids:ids.remove(x)
                ids.append(x)
        return ids[-CHEST:]
    def handle_error(self,e):
        if isinstance(e,(ConnectionError,TimeoutError)):self.close_connection=True;return
        self.send({'error':str(e) if isinstance(e,(ValueError,PermissionError)) else 'Request failed. No change was applied.'},403 if isinstance(e,PermissionError) else 400 if isinstance(e,(ValueError,KeyError,TypeError)) else 503)
    def do_HEAD(self):
        if urllib.parse.urlsplit(self.path).path.startswith('/api/'):return self.send({'error':'Not found'},404)
        self.do_GET()
    def do_GET(self):
        try:
            path=urllib.parse.urlsplit(self.path).path
            if re.fullmatch(r'/nana/[A-Za-z0-9_-]{20,64}',path):return self.send((ROOT/'index.html').read_bytes(),typ='text/html; charset=utf-8')
            if path in ASSETS:
                name,kind=ASSETS[path];return self.send((ROOT/name).read_bytes(),typ=kind)
            if path=='/health':return self.send({'status':'ok','mode':'fixture','gateway':'not tested by health endpoint','state_schema':SCHEMA,'revision':revision()})
            with db() as c:
                if path=='/api/state':
                    desk=self.headers.get('X-HT-Desk')
                    if desk:
                        s,_=load(c,desk_session(c,desk));return self.send({'state':view(c,s,'desk'),'csrf':'','desk':True})
                    sid,fresh=session(c,self.sid());s,csrf=load(c,sid);now=core.now();since=s.get('seen',now);away=[]
                    if not fresh:away=core.away(s,since)
                    if away or now-since>=30:
                        c.execute('BEGIN IMMEDIATE');s,_=load(c,sid);away=core.away(s,since) if not fresh else [];s['seen']=now;core.mark_seen(s);save(c,sid,s);c.commit()
                    return self.send({'state':view(c,s),'csrf':csrf,'away':{'since':since,'items':away} if away else None},cookie=sid if fresh else None)
                if path=='/api/chest':
                    me=self.sid();out=[]
                    for i,x in enumerate(self.chest(me)):
                        r=c.execute('SELECT state FROM sessions WHERE id=?',(x,)).fetchone()
                        if r:
                            s=json.loads(r['state']);l=core.learning(s);out.append({'index':i,'current':x==me,'title':'Withdrawn' if s['revoked'] else core.profile(s)['title'],'page':len(s['versions']),'sewn':l['supported'],'total':l['total'],'withdrawn':s['revoked']})
                    return self.send({'cloths':out})
                if self.path.startswith('/api/clip/'):
                    desk=self.headers.get('X-HT-Desk');owner=desk_session(c,desk) if desk else self.sid()
                    clip=self.path.rsplit('/',1)[-1];r=c.execute('SELECT data FROM clips WHERE id=? AND session=?',(clip,owner)).fetchone();return self.send(bytes(r[0]),typ='audio/wav') if r else self.send({'error':'Not found'},404)
            return self.send({'error':'Not found'},404)
        except Exception as e:self.handle_error(e)
    def narration(self,sid):
        if not sid or self.headers.get('X-HT-Narration')!='demo-only':raise ValueError('Explicit demo narration request required')
        n=int(self.headers.get('Content-Length','0'))
        try:which=json.loads(self.rfile.read(n) if 0<n<=40 else b'x').get('which')
        except Exception:raise ValueError('Fixed demo narration only')
        if which not in domain.LINES:raise ValueError('Fixed demo narration only')
        with db() as c:
            c.execute('BEGIN IMMEDIATE');s,csrf=load(c,sid)
            if not hmac.compare_digest(self.headers.get('X-HT-CSRF',''),csrf):return self.send({'error':'Invalid session authorization'},403)
            text=narration_text(s,which)
            if not text:raise ValueError('Only fixed fictional fixture sentences can be narrated')
        try:data,_=narrate(text)
        except ValueError as e:
            if 'already being prepared' in str(e):raise
            return self.send({'error':'Demo narration unavailable; use device voice'},503)
        except Exception as e:
            import sys
            print('Narration failure:',type(e).__name__,getattr(e,'code',''),file=sys.stderr,flush=True)
            return self.send({'error':'Demo narration unavailable; use device voice'},503)
        return self.send(data,typ='audio/wav')
    def do_POST(self):
        try:
            sid=self.sid()
            if self.path=='/api/narration':return self.narration(sid)
            desk=self.headers.get('X-HT-Desk')
            if not sid and not desk:raise ValueError('Open a demo session first')
            n=int(self.headers.get('Content-Length','0'));audio=self.path=='/api/audio'
            if not 0<n<=(MAX_AUDIO if audio else 20000):raise ValueError('Invalid request size')
            raw=self.rfile.read(n) # the whole body first: a slow sender must never hold the database
            if len(raw)!=n:raise ValueError('Incomplete request')
            with db() as c:
                c.execute('BEGIN IMMEDIATE');who='learner'
                if desk and desk!='demo':sid=desk_session(c,desk);who='desk'
                s,csrf=load(c,sid)
                if who=='desk':
                    if audio or self.path!='/api/action':raise PermissionError('Desk links can only act on approvals')
                elif not hmac.compare_digest(self.headers.get('X-HT-CSRF',''),csrf):return self.send({'error':'Invalid session authorization'},403)
                elif desk=='demo':
                    if not s.get('desk_demo',True):raise PermissionError('Demo desk is not enabled for this session')
                    who='demo'
                if audio:
                    if self.headers.get('X-HT-Consent')!='fixture-only' or s['revoked']:raise ValueError('Explicit fixture-only consent required')
                    if self.headers.get('Content-Type')!='audio/wav':raise ValueError('PCM WAV required')
                    data=raw;duration=validate_wave(data)
                    day=time.strftime('%Y-%m-%d',time.gmtime());row=c.execute('SELECT count FROM audio_usage WHERE day=?',(day,)).fetchone()
                    if row and row[0]>=MAX_DAILY_AUDIO or len(s['consumed'])>=8:raise ValueError('Voice quota reached; use text instead')
                    c.execute('INSERT INTO audio_usage VALUES(?,1) ON CONFLICT(day) DO UPDATE SET count=count+1',(day,));s['consumed'].append(core.now());save(c,sid,s);c.commit()
                elif self.path=='/api/action':
                    p=json.loads(raw)
                    if not isinstance(p,dict):raise ValueError('Malformed request')
                    action=p.get('action');rid=p.get('request_id')
                    if not isinstance(rid,str) or not re.fullmatch('[a-f0-9-]{16,64}',rid):raise ValueError('Request ID required')
                    sig=core.digest(p);prior=s['requests'].get(rid)
                    if prior and prior['hash']!=sig:raise ValueError('Request ID reused with different input')
                    if prior:return self.send({'state':view(c,s,who),'result':prior['result']})
                    if len(s['requests'])>=120 and action not in ('revoke','create_skill','open_cloth'):raise ValueError('Demo action quota reached')
                    if s['revoked'] and action not in ('boundary','create_skill','open_cloth'):raise ValueError('This source is withdrawn; start a fresh session in another private window')
                    if who=='desk' and action not in DESK_ALLOWED:raise PermissionError('Not available from a desk link')
                    if action=='open_cloth':
                        ids=self.chest(sid);i=p.get('index')
                        if who!='learner' or type(i) is not int or not 0<=i<len(ids):raise ValueError('That cloth is not in this chest')
                        other,other_csrf=load(c,ids[i]);c.commit();return self.send({'state':view(c,other),'csrf':other_csrf,'result':{'opened':True}},cookie=ids[i],chest=ids)
                    if action=='create_skill':
                        if p.get('approved') is not True:raise ValueError('Explicit contributor approval required')
                        if p.get('template')=='welcome':new=core.initial(domain.WELCOME)
                        elif p.get('template')=='rice':new=core.initial(domain.RICE)
                        elif p.get('template')=='custom':
                            d=domain.custom(p);source=domain.clean(p.get('source'),1000);new=core.initial(d,source,seed=False)
                        else:raise ValueError('Unknown practice template')
                        save(c,sid,s);room(c)
                        new_sid=core.uid()+core.uid();new_csrf=core.uid();recording=None
                        if p.get('template')=='custom' and p.get('clip'):
                            recording=c.execute('SELECT data,transcript FROM clips WHERE id=? AND session=?',(p['clip'],sid)).fetchone()
                            if not recording:raise ValueError('Invalid source recording')
                            clip_id=core.uid();new['versions'][0]['source']['media']=clip_id
                            new['consumed']=list(s['consumed'])
                        c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(new_sid,new_csrf,core.canonical(new),core.now()))
                        if recording:
                            if p['clip'] in core.canonical(s):raise ValueError('Record a new source for this practice')
                            c.execute('INSERT INTO clips VALUES(?,?,?,?)',(clip_id,new_sid,recording['data'],recording['transcript']))
                            c.execute('DELETE FROM clips WHERE id=? AND session=?',(p['clip'],sid))
                        c.commit();return self.send({'state':view(c,new),'csrf':new_csrf,'result':{'created':True}},cookie=new_sid,chest=self.chest(sid,new_sid))
                    result=apply(s,action,p,c,sid,who)
                    if action!='revoke':s['requests'][rid]={'hash':sig,'result':{'created':True} if action=='desk_link' else result}
                    if who!='desk':
                        news=core.away(s,s.get('seen',0))
                        s['seen']=core.now()
                        if not any(x['source'] in ('cron_exec','linked_desk') for x in news):core.mark_seen(s)
                    save(c,sid,s);c.commit()
                    if action=='revoke':c.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchall() # withdrawn words leave the log too
                    return self.send({'state':view(c,s,who),'result':result})
                else:return self.send({'error':'Not found'},404)
            # Provider call outside SQLite lock. Fail honestly; quota counts attempts.
            try:result=transcribe(data)
            except Exception:return self.send({'error':'Voice service unavailable. Use the text field or retry later.'},503)
            if self.headers.get('X-HT-Purpose')=='answer':return self.send({'id':None,'transcript':result['transcript'],'gateway':'live','kept':False}) # a spoken choice is read once and not stored
            with db() as c:
                c.execute('BEGIN IMMEDIATE');s,_=load(c,sid)
                if s['revoked']:raise ValueError('Source withdrawn while audio was processing')
                clip=core.uid();c.execute('INSERT INTO clips VALUES(?,?,?,?)',(clip,sid,data,result['transcript']));c.commit()
            return self.send({'id':clip,**result,'gateway':'live','local_duration':duration})
        except json.JSONDecodeError:self.send({'error':'Malformed request'},400)
        except Exception as e:self.handle_error(e)

def boot():
    try:return Path('/proc/sys/kernel/random/boot_id').read_text().strip()[:8]
    except OSError:return 'unknown'

def scheduled(source):
    """One worker run. The receipt is written even when there was nothing useful to do, and says how it was started.
    Each cloth is worked out without holding the database, then saved on its own, so visitors never wait for the worker."""
    with db() as c:
        run=core.uid();began=core.now();n=q=m=seen=0
        c.execute('INSERT INTO runs VALUES(?,?,NULL,?,0,0,0,?,?)',(run,began,source,revision()[:40],boot()));c.execute('DELETE FROM sessions WHERE touched<?',(began-86400*7,));c.commit()
        for sid in [r['id'] for r in c.execute('SELECT id FROM sessions').fetchall()]:
            for _ in range(5):
                row=c.execute('SELECT state FROM sessions WHERE id=?',(sid,)).fetchone()
                if not row:break
                s=json.loads(row['state']);k=len(s['receipts']);did=core.tick(s,source);after=core.canonical(s)
                if after!=row['state']:
                    ok=c.execute('UPDATE sessions SET state=? WHERE id=? AND state=?',(after,sid,row['state'])).rowcount;c.commit() # the agent's work is not a visit: it doesn't extend a cloth's seven days
                    if not ok:continue # someone sewed meanwhile: look again, never overwrite
                seen+=1;n+=bool(did);q+=sum(x['kind']=='question_queued' for x in s['receipts'][k:]);m+=sum(x['kind'] in ('practice_prepared','patch_practice_prepared') for x in s['receipts'][k:]);break
        c.execute('UPDATE runs SET finished=?,cloths=?,questions=?,squares=? WHERE id=?',(core.now(),seen,q,m,run));c.execute('DELETE FROM runs WHERE id NOT IN (SELECT id FROM runs ORDER BY started DESC LIMIT 200)')
        c.commit();print(json.dumps({'run':run,'source':source,'queued':n,'questions':q,'squares':m,'cloths':seen,'at':began}))

def receipts():
    """Read-only evidence for the owner: recent runs, and the invariants a repeated run must not break. No visitor text."""
    with db() as c:
        twice=0
        for row in c.execute('SELECT state FROM sessions').fetchall():
            s=json.loads(row['state']);twice+=any(sum(x['status']=='PENDING' for x in s[k])>1 for k in ('missions','questions')) or sum(core.patch_active(s,g) and (g.get('practice') or {}).get('status')=='PENDING' for g in s.get('gaps',[]))>1
        print(json.dumps({'state_schema':SCHEMA,'boot':boot(),'now':core.now(),'cloths':c.execute('SELECT count(*) FROM sessions').fetchone()[0],'cloths_with_duplicate_work':twice,
          'audio_today':(c.execute('SELECT count FROM audio_usage WHERE day=?',(time.strftime('%Y-%m-%d',time.gmtime()),)).fetchone() or [0])[0],
          'runs':[dict(r) for r in c.execute('SELECT * FROM runs ORDER BY started DESC LIMIT 20')]},indent=1))

def voice(a):
    """Owner's voice check. Without --speak or --listen it makes no provider call and costs nothing."""
    with db() as c:rows={r['key']:r for r in c.execute('SELECT key,attempts,length(data) AS size FROM narration_cache')}
    plan=[]
    for w in domain.LINES:
        t=domain.spoken(w);r=rows.get(narration_key(t));plan.append({'line':w,'chars':len(t),'cached':bool(r and r['size']),'attempts':r['attempts'] if r else 0})
    due=sum(x['chars'] for x in plan if not x['cached'])
    print(json.dumps({'voice':VOICE,'lines':plan,'characters_to_pay_for':due,'list_price_usd':round(due*.03/1000,4)},indent=1))
    if a.speak:
        text=domain.spoken(a.speak);data,cached=narrate(text);print(json.dumps({'line':a.speak,'from_cache':cached,'seconds':round(validate_wave(data),2),'sha256':hashlib.sha256(data).hexdigest()[:16]}))
    if a.listen:
        r=rows.get(narration_key(domain.spoken(a.listen)))
        if not r or not r['size']:raise SystemExit('Speak that line first; only cached audio is sent back for transcription.')
        data,_=narrate(domain.spoken(a.listen));x=transcribe(data);norm=lambda t:re.sub(r'[^a-z ]','',t.lower().replace('-',' ')).split();a1,b1=norm(domain.spoken(a.listen)),norm(x['transcript'])
        print(json.dumps({'line':a.listen,'transcript':x['transcript'],'confidence':x['confidence'],'words_heard':sum(w in b1 for w in a1),'words_spoken':len(a1),'request_id':x['request_id']}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('command',choices=['serve','cron','receipts','voice']);p.add_argument('--port',type=int,default=8080);p.add_argument('--scheduled',action='store_true',help='cron: only the Fly automation passes this. Without it a run is logged as started by hand');p.add_argument('--speak',choices=domain.LINES);p.add_argument('--listen',choices=domain.LINES);a=p.parse_args()
    if a.command=='cron':scheduled('cron_exec' if a.scheduled else 'manual_cli')
    elif a.command=='receipts':receipts()
    elif a.command=='voice':voice(a)
    else:
        with db():pass
        ThreadingHTTPServer(('0.0.0.0',a.port),Handler).serve_forever()

