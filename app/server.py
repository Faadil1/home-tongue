"""Fixture-only web service; stdlib, SQLite, no provider key in process."""
import argparse, hashlib, hmac, io, json, os, re, sqlite3, subprocess, time, urllib.request, urllib.parse, wave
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
MAX_SESSIONS=200

def db():
    DB.parent.mkdir(parents=True,exist_ok=True)
    c=sqlite3.connect(DB,timeout=10);c.row_factory=sqlite3.Row
    c.executescript('''PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,csrf TEXT NOT NULL, state TEXT NOT NULL, touched INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY,session TEXT NOT NULL,data BLOB NOT NULL,transcript TEXT NOT NULL,FOREIGN KEY(session) REFERENCES sessions(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS audio_usage(day TEXT PRIMARY KEY, count INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS demo_narration(id INTEGER PRIMARY KEY CHECK(id=1), attempts INTEGER NOT NULL, last INTEGER NOT NULL, data BLOB);
    CREATE TABLE IF NOT EXISTS demo_narration_pcm(id INTEGER PRIMARY KEY CHECK(id=1), attempts INTEGER NOT NULL, last INTEGER NOT NULL, data BLOB);
    ''');return c

def load(c,sid):
    r=c.execute('SELECT * FROM sessions WHERE id=?',(sid,)).fetchone()
    if not r:raise ValueError('Session expired; reload')
    return json.loads(r['state']),r['csrf']

def save(c,sid,s):c.execute('UPDATE sessions SET state=?,touched=? WHERE id=?',(core.canonical(s),core.now(),sid))

def session(c,sid):
    if sid and c.execute('SELECT 1 FROM sessions WHERE id=?',(sid,)).fetchone():return sid,False
    c.execute('BEGIN IMMEDIATE')
    if c.execute('SELECT count(*) FROM sessions').fetchone()[0]>=MAX_SESSIONS:raise ValueError('Demo capacity reached. Try later.')
    sid=core.uid()+core.uid();c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(sid,core.uid(),core.canonical(core.initial(domain.WELCOME)),core.now()));c.commit();return sid,True

def apply(s,action,p,c,sid):
    if action=='attempt':
        clip=p.get('clip')
        if clip and not c.execute('SELECT 1 FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone():raise ValueError('Invalid recording')
        a=core.attempt(s,p['mission'],p['response'],str(p.get('why','')));a['clip']=clip;return a
    if action=='next':return core.mission(s)
    if action=='correct':
        if 'version' in p and (not core.active(s) or p['version']!=core.active(s)['version']):raise ValueError('Source changed; reload before approving')
        clip=p.get('clip');media=None
        if clip:
            r=c.execute('SELECT transcript FROM clips WHERE id=? AND session=?',(clip,sid)).fetchone()
            if not r:raise ValueError('Invalid audio source')
            media=clip
        return core.correct(s,p['condition'],p['answer'],str(p['note']),p.get('approved') is True,media)
    if action=='boundary':return {'result':core.evaluate(core.active(s),p.get('context',{}))}
    if action=='request_question':return core.request_question(s)
    if action=='manual_tick':return {'queued':core.tick(s,'manual_ui')}
    if action=='answer_question':return core.respond(s,p['question'],p['answer'],p.get('approved') is True)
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
        t['status']=p['decision'];t['review_note']=str(p.get('note',''))[:500];core.event(s,'teachback_review',item=t['id']);return t
    if action=='revoke':
        if p.get('confirmed') is not True:raise ValueError('Confirm withdrawal')
        core.revoke(s);c.execute('DELETE FROM clips WHERE session=?',(sid,));return {'revoked':True}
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

def synthesize_demo():
    req=urllib.request.Request(gateway()+'/v1/speak?model=aura-2-thalia-en&encoding=linear16&container=none&sample_rate=24000&mip_opt_out=true',data=json.dumps({'text':core.WELCOME_TEXT}).encode(),headers={'Content-Type':'application/json'},method='POST')
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=35) as r:
        if r.headers.get_content_type()!='audio/l16':
            raise ValueError('Unexpected narration response audio format')
        rate=r.headers.get_param('rate')
        if rate is not None and rate!=str(NARRATION_RATE):
            raise ValueError('Unexpected narration sample rate')
        pcm=r.read(NARRATION_RATE*2*NARRATION_MAX_SECONDS+1)
    return narration_wav(pcm)

def demo_allowed(s):
    r=core.active(s)
    return bool(r and r['version']==1 and r['source']['kind']=='fictional fixture' and r['source']['text']==core.WELCOME_TEXT and r['source']['media'] is None and core.profile(s)['title']==domain.WELCOME['title'])


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,data,status=200,typ='application/json',cookie=None):
        if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        if cookie:self.send_header('Set-Cookie',f'ht={cookie}; Path=/; HttpOnly; SameSite=Strict'+('; Secure' if os.environ.get('HT_SECURE_COOKIE')=='1' else ''))
        self.end_headers();self.wfile.write(data)
    def sid(self):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''));v=cookie.get('ht');return v.value if v and re.fullmatch('[a-f0-9]{64}',v.value) else None
    def handle_error(self,e):
        self.send({'error':str(e) if isinstance(e,ValueError) else 'Request failed. No change was applied.'},400 if isinstance(e,(ValueError,KeyError,TypeError)) else 503)
    def do_GET(self):
        try:
            path=urllib.parse.urlsplit(self.path).path
            assets={'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript; charset=utf-8'),'/style.css':('style.css','text/css; charset=utf-8')}
            if path in assets:
                name,kind=assets[path];return self.send((ROOT/name).read_bytes(),typ=kind)
            if path=='/health':return self.send({'status':'ok','mode':'fixture','gateway':'not tested by health endpoint','state_schema':4,'revision':os.environ.get('HT_REVISION','local')})
            with db() as c:
                if path=='/api/state':
                    sid,fresh=session(c,self.sid());s,csrf=load(c,sid);return self.send({'state':core.public(s),'csrf':csrf},cookie=sid if fresh else None)
                if self.path.startswith('/api/clip/'):
                    clip=self.path.rsplit('/',1)[-1];r=c.execute('SELECT data FROM clips WHERE id=? AND session=?',(clip,self.sid())).fetchone();return self.send(bytes(r[0]),typ='audio/wav') if r else self.send({'error':'Not found'},404)
            return self.send({'error':'Not found'},404)
        except Exception as e:self.handle_error(e)
    def narration(self,sid):
        if not sid or self.headers.get('X-HT-Narration')!='demo-only':raise ValueError('Explicit demo narration request required')
        n=int(self.headers.get('Content-Length','0'))
        if n!=2 or self.rfile.read(n)!=b'{}':raise ValueError('Fixed demo narration only')
        with db() as c:
            c.execute('BEGIN IMMEDIATE');s,csrf=load(c,sid)
            if not hmac.compare_digest(self.headers.get('X-HT-CSRF',''),csrf):return self.send({'error':'Invalid session authorization'},403)
            if not demo_allowed(s):raise ValueError('Only the original fictional welcome instruction can be narrated')
            old=c.execute('SELECT data FROM demo_narration WHERE id=1').fetchone()
            if old and old['data']:return self.send(bytes(old['data']),typ='audio/wav')
            row=c.execute('SELECT * FROM demo_narration_pcm WHERE id=1').fetchone()
            if row and row['data']:return self.send(bytes(row['data']),typ='audio/wav')
            if row and (row['attempts']>=NARRATION_ATTEMPTS or core.now()-row['last']<60):raise ValueError('Narration unavailable or already being prepared; use device voice')
            c.execute('INSERT INTO demo_narration_pcm VALUES(1,1,?,NULL) ON CONFLICT(id) DO UPDATE SET attempts=attempts+1,last=excluded.last',(core.now(),));c.commit()
        try:data=synthesize_demo()
        except Exception as e:
            # Non-sensitive diagnostic only; no audio, text, tokens or URLs.
            import sys
            print('Narration failure:',type(e).__name__,getattr(e,'code',''),file=sys.stderr,flush=True)
            return self.send({'error':'Demo narration unavailable; use device voice'},503)
        with db() as c:
            c.execute('UPDATE demo_narration_pcm SET data=? WHERE id=1',(data,));c.commit()
            s,_=load(c,sid)
            if not demo_allowed(s):raise ValueError('Source changed while preparing narration')
        return self.send(data,typ='audio/wav')
    def do_POST(self):
        try:
            sid=self.sid()
            if self.path=='/api/narration':return self.narration(sid)
            if not sid:raise ValueError('Open a demo session first')
            n=int(self.headers.get('Content-Length','0'));audio=self.path=='/api/audio'
            if not 0<n<=(MAX_AUDIO if audio else 20000):raise ValueError('Invalid request size')
            with db() as c:
                c.execute('BEGIN IMMEDIATE');s,csrf=load(c,sid)
                if not hmac.compare_digest(self.headers.get('X-HT-CSRF',''),csrf):return self.send({'error':'Invalid session authorization'},403)
                if audio:
                    if self.headers.get('X-HT-Consent')!='fixture-only' or s['revoked']:raise ValueError('Explicit fixture-only consent required')
                    if self.headers.get('Content-Type')!='audio/wav':raise ValueError('PCM WAV required')
                    data=self.rfile.read(n);duration=validate_wave(data)
                    day=time.strftime('%Y-%m-%d',time.gmtime());row=c.execute('SELECT count FROM audio_usage WHERE day=?',(day,)).fetchone()
                    if row and row[0]>=MAX_DAILY_AUDIO or len(s['consumed'])>=8:raise ValueError('Voice quota reached; use text instead')
                    c.execute('INSERT INTO audio_usage VALUES(?,1) ON CONFLICT(day) DO UPDATE SET count=count+1',(day,));s['consumed'].append(core.now());save(c,sid,s);c.commit()
                elif self.path=='/api/action':
                    p=json.loads(self.rfile.read(n)); action=p.get('action');rid=p.get('request_id')
                    if not isinstance(rid,str) or not re.fullmatch('[a-f0-9-]{16,64}',rid):raise ValueError('Request ID required')
                    sig=core.digest(p);prior=s['requests'].get(rid)
                    if prior and prior['hash']!=sig:raise ValueError('Request ID reused with different input')
                    if prior:return self.send({'state':core.public(s),'result':prior['result']})
                    if len(s['requests'])>=120 and action!='revoke':raise ValueError('Demo action quota reached')
                    if s['revoked'] and action!='boundary':raise ValueError('This source is withdrawn; start a fresh session in another private window')
                    if action=='create_skill':
                        if p.get('approved') is not True:raise ValueError('Explicit contributor approval required')
                        if p.get('template')=='welcome':new=core.initial(domain.WELCOME)
                        elif p.get('template')=='custom':
                            d=domain.custom(p);source=domain.clean(p.get('source'),1000);new=core.initial(d,source,seed=False)
                        else:raise ValueError('Unknown practice template')
                        if c.execute('SELECT count(*) FROM sessions').fetchone()[0]>=MAX_SESSIONS:raise ValueError('Demo capacity reached')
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
                        c.commit();return self.send({'state':core.public(new),'csrf':new_csrf,'result':{'created':True}},cookie=new_sid)
                    result=apply(s,action,p,c,sid)
                    if action!='revoke':s['requests'][rid]={'hash':sig,'result':result}
                    save(c,sid,s);c.commit();return self.send({'state':core.public(s),'result':result})
                else:return self.send({'error':'Not found'},404)
            # Provider call outside SQLite lock. Fail honestly; quota counts attempts.
            try:result=transcribe(data)
            except Exception:return self.send({'error':'Voice service unavailable. Use the text field or retry later.'},503)
            with db() as c:
                c.execute('BEGIN IMMEDIATE');s,_=load(c,sid)
                if s['revoked']:raise ValueError('Source withdrawn while audio was processing')
                clip=core.uid();c.execute('INSERT INTO clips VALUES(?,?,?,?)',(clip,sid,data,result['transcript']));c.commit()
            return self.send({'id':clip,**result,'gateway':'live','local_duration':duration})
        except Exception as e:self.handle_error(e)

def scheduled(source):
    with db() as c:
        c.execute('BEGIN IMMEDIATE');c.execute('DELETE FROM sessions WHERE touched<?',(core.now()-86400*7,));n=0
        for row in c.execute('SELECT id,state FROM sessions').fetchall():
            s=json.loads(row['state'])
            before=core.canonical(s)
            if core.tick(s,source):n+=1
            if core.canonical(s)!=before:save(c,row['id'],s)
        c.commit();print(json.dumps({'source':source,'queued':n,'at':core.now()}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('command',choices=['serve','cron']);p.add_argument('--port',type=int,default=8080);a=p.parse_args()
    if a.command=='cron':scheduled('cron_exec')
    else:
        with db():pass
        ThreadingHTTPServer(('0.0.0.0',a.port),Handler).serve_forever()


