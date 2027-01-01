import contextlib
import io,json,os,tempfile,unittest,wave,sqlite3,threading,urllib.request,urllib.error, http.cookiejar
from pathlib import Path
from unittest.mock import patch, MagicMock
from email.message import Message
from app import core,server,domain

class CoreTests(unittest.TestCase):
 def test_correction_selective_and_novel(self):
  s=core.initial();m=s['missions'][0];a=core.attempt(s,m['id'],'SCORE','demo');self.assertEqual(a['status'],'SUPPORTED')
  self.assertRaises(ValueError,core.correct,s,{'paper':'stiff','finish':'patterned'},'REVERSE','new',False)
  r=core.correct(s,{'paper':'stiff','finish':'patterned'},'REVERSE','new',True)
  self.assertEqual(sum(core.evaluate(r,c)!=core.evaluate(s['versions'][0],c) for c in core.CONTEXTS),4)
  self.assertEqual([a['status'] for a in s['attempts']],['SUPPORTED','REVIEW_REQUIRED','REVIEW_REQUIRED','REVIEW_REQUIRED'])
  m2=core.mission(s);self.assertTrue(m2['bridge']);self.assertNotEqual(m['context'],m2['context']);self.assertEqual(m2['expected'],'REVERSE')
  self.assertRaises(ValueError,core.attempt,s,m['id'],'SCORE','stale')
  self.assertEqual(core.evaluate(r,{'paper':'unknown'}),core.ASK)
 def test_question_loop_abstention(self):
  s=core.initial();self.assertTrue(core.tick(s,'cron_exec'));self.assertFalse(core.tick(s,'manual_ui'));q=s['questions'][0];before=s['versions'][-1]['hash'];n=q['candidates'];core.respond(s,q['id'],'YES',True);self.assertLess(core.public(s)['hypothesis_count'],n);self.assertEqual(before,s['versions'][-1]['hash']);self.assertFalse(core.tick(s,'manual_ui'))
  core.revoke(s);self.assertFalse(core.tick(s,'cron_exec'));self.assertEqual(core.evaluate(core.active(s),core.CONTEXTS[0]),core.ASK)
 def test_tamper_and_conflict(self):
  s=core.initial();r=s['versions'][0];r['body'][0]['answer']='REVERSE';self.assertEqual(core.evaluate(r,core.CONTEXTS[0]),core.ASK)
  r=core.make_rule([{'when':{'paper':'soft'},'answer':'FOLD'},{'when':{'paper':'soft'},'answer':'REVERSE'}],1,{});self.assertEqual(core.evaluate(r,core.CONTEXTS[0]),core.ASK)
 def test_full_fixture_table(self):
  s=core.initial();r=core.correct(s,{'paper':'stiff','finish':'patterned'},'REVERSE','demo',True);expected=['FOLD']*8+['SCORE']*4+['REVERSE']*4
  self.assertEqual([core.evaluate(r,c) for c in core.CONTEXTS],expected)
 def test_audio_bounds(self):
  def clip(seconds):
   b=io.BytesIO()
   with wave.open(b,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(8000);w.writeframes(b'\0\0'*(8000*seconds))
   return b.getvalue()
  self.assertEqual(server.validate_wave(clip(2)),2);self.assertRaises(ValueError,server.validate_wave,clip(26));self.assertRaises(ValueError,server.validate_wave,b'bad')

 def test_narration_pcm_writes_exact_wav(self):
  pcm=b'\0\0'*(24000*28)
  data=server.narration_wav(pcm)
  with wave.open(io.BytesIO(data),'rb') as w:
   self.assertEqual((w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes()),(1,2,24000,24000*28))
   self.assertEqual(w.readframes(w.getnframes()),pcm)
  self.assertRaises(ValueError,server.validate_wave,data) # upload cap unchanged
  for bad in (b'',b'x'*12001,b'\0'*(24000*2*40+2)):
   self.assertRaises(ValueError,server.narration_wav,bad)
 def test_narration_gateway_pcm_contract(self):
  response=MagicMock(); response.__enter__.return_value=response
  headers=Message();headers['Content-Type']='audio/l16;rate=24000';response.headers=headers
  response.read.return_value=b'\0\0'*24000
  with patch.object(server,'gateway',return_value='http://sprite.internal/v1/gateway/deepgram/demo'),patch.object(server.urllib.request,'build_opener') as opener:
   opener.return_value.open.return_value=response
   wav=server.synthesize_demo(core.WELCOME_TEXT)
   req=opener.return_value.open.call_args.args[0]
   self.assertIn('container=none&sample_rate=24000',req.full_url)
   self.assertEqual(json.loads(req.data)['text'],core.WELCOME_TEXT)
   self.assertEqual(server.validate_wave(wav),1)
   headers.replace_header('Content-Type','application/json')
   self.assertRaises(ValueError,server.synthesize_demo,core.WELCOME_TEXT)

 def test_contrast_pair_distinguishes_scope_and_retries(self):
  s=core.initial(domain.WELCOME);m=s['missions'][0];core.attempt(s,m['id'],'SCORE','first')
  old=core.active(s);seen={core.canonical(a['context']) for a in s['attempts']}|{core.canonical(m['context']) for m in s['missions']}
  ex=domain.WELCOME['exception'];new=core.correct(s,ex['when'],ex['answer'],ex['note'],True)
  t=core.public(s)['transfer'];a,b=[x['context'] for x in t['cases']]
  self.assertEqual(t['supported'],0);self.assertNotIn(core.canonical(a),seen);self.assertNotIn(core.canonical(b),seen)
  self.assertNotEqual(core.evaluate(old,a),core.evaluate(new,a));self.assertEqual(core.evaluate(old,b),core.evaluate(new,b))
  self.assertNotEqual(core.evaluate(new,a),core.evaluate(new,b))
  m1=core.mission(s);self.assertEqual(m1['context'],a);self.assertEqual(m1['purpose'],'CORRECTION_TRANSFER')
  core.attempt(s,m1['id'],core.evaluate(old,a),'old answer');self.assertEqual(core.public(s)['transfer']['supported'],0)
  core.tick(s,'cron_exec');m2=core.mission(s);self.assertEqual(m2['context'],b);self.assertEqual(m2['purpose'],'CONTRAST_CONTROL')
  core.attempt(s,m2['id'],core.evaluate(new,b),'unchanged');self.assertEqual(core.public(s)['transfer']['supported'],1)
  m3=core.mission(s);self.assertEqual(m3['purpose'],'RECHECK');self.assertEqual(m3['context'],a)
  core.attempt(s,m3['id'],core.evaluate(new,a),'corrected');self.assertEqual(core.public(s)['transfer']['supported'],2)
  self.assertEqual(core.public(s)['transfer']['id'],t['id'])
  core.revoke(s);self.assertIsNone(core.public(s)['transfer'])
 def test_no_contrast_when_all_remaining_cases_change(self):
  s=core.initial(domain.WELCOME);old=core.active(s)
  new=core.correct(s,{'guest preference':'quiet'},'REVERSE','new',True)
  # With all conversational cases already seen, no novel control can be offered.
  for c in domain.contexts(domain.WELCOME):
   if c['guest preference']=='conversation':s['missions'].append({'context':c})
  self.assertIsNone(core.transfer_plan(s,old,new))


 def test_rice_fixture_is_the_default_story(self):
  s=core.initial(domain.RICE);d=core.profile(s);self.assertEqual(list(d['axes']),['rice','pot','flame','batch'])
  self.assertEqual(len(s['attempts']),3);self.assertTrue(all(a['seed'] for a in s['attempts']))
  m=s['missions'][0];self.assertEqual(m['context'],{'rice':'new','pot':'thin','flame':'high','batch':'large'})
  ex=domain.RICE['exception'];core.attempt(s,m['id'],'FOLD','by the note')
  new=core.correct(s,ex['when'],ex['answer'],ex['note'],True,via='linked_desk')
  self.assertEqual(new['source']['approved_via'],'linked_desk')
  self.assertEqual([a['status'] for a in s['attempts']].count('REVIEW_REQUIRED'),3);self.assertEqual([a['status'] for a in s['attempts']].count('SUPPORTED'),1)
  t=core.public(s)['transfer'];self.assertEqual(t['cases'][0]['context'],{'rice':'old','pot':'thin','flame':'high','batch':'large'})
 def test_axis_order_survives_json_roundtrip(self):
  s=json.loads(core.canonical(core.initial(domain.RICE)));self.assertEqual(list(core.profile(s)['axes']),['rice','pot','flame','batch'])
 def test_gap_flagging_is_bounded_and_never_answers(self):
  s=core.initial(domain.RICE)
  g=core.flag_gap(s,{'rice':'old','pot':'induction'});self.assertEqual(g['context']['pot'],'other');self.assertEqual(core.flag_gap(s,{'rice':'old','pot':'induction'})['id'],g['id'])
  self.assertRaises(ValueError,core.flag_gap,s,{'rice':'old','pot':'thin','flame':'high','batch':'small'})
  for i,r in enumerate(['new','old']):
   for p in ['thin','heavy']:
    for f in ['low','high']:
     try:core.flag_gap(s,{'rice':r,'pot':p,'flame':f})
     except ValueError:pass
  self.assertLessEqual(len(s['gaps']),10);core.revoke(s);self.assertEqual(s['gaps'],[])
 def test_away_lists_only_real_attributed_activity(self):
  s=core.initial(domain.RICE);core.tick(s,'cron_exec',stamp=core.now()+1);since=core.now()-5
  a=core.away(s,since);self.assertTrue(a and all(x['source']=='cron_exec' for x in a))
  core.event(s,'correction',version=2,changed=1,via='demo');self.assertFalse(any(x['kind']=='correction' for x in core.away(s,since)))
  core.event(s,'correction',version=3,changed=1,via='linked_desk');self.assertTrue(any(x['kind']=='correction' and x['source']=='linked_desk' for x in core.away(s,since)))

class AgentTests(unittest.TestCase):
 """The chalk: what the agent shows must be the same thing it computes, and none of it may become an answer."""
 def test_a_disputed_square_has_no_answer_until_a_correction_reaches_it(self):
  s=core.initial();core.request_question(s);core.tick(s,'manual_ui');q=next(q for q in s['questions'] if q['status']=='PENDING');ctx=q['context']
  before=core.active(s)['hash'];core.respond(s,q['id'],'YES',True)
  self.assertEqual(core.active(s)['hash'],before);self.assertEqual(core.answer_for(s,ctx),'ASK')
  with self.assertRaises(ValueError):core.choose(s,ctx)
  for _ in range(60):
   m=core.mission(s)
   if not m:break
   self.assertNotEqual(m['context'],ctx);core.attempt(s,m['id'],core.evaluate(core.active(s),m['context']),'')
  self.assertFalse(any(a['context']==ctx and a['status']=='SUPPORTED' for a in s['attempts']))
  elsewhere=next(c for c in domain.contexts(core.profile(s)) if all(c[k]!=ctx[k] for k in ctx))
  core.correct(s,elsewhere,'REVERSE','x',True);self.assertTrue(core.disputed(s,ctx))
  core.correct(s,ctx,'REVERSE','x',True);self.assertFalse(core.disputed(s,ctx));self.assertEqual(core.answer_for(s,ctx),'REVERSE')
 def test_she_can_take_back_different_and_the_guess_goes_with_it(self):
  s=core.initial(domain.RICE);core.request_question(s)
  for _ in range(8):
   s['due']=0;s['questions_enabled']=True;core.tick(s,'manual_ui');q=next((q for q in s['questions'] if q['status']=='PENDING'),None)
   if not q:break
   core.respond(s,q['id'],'YES' if q['context']['rice']=='new' and q['context']['flame']=='low' else 'NO',True)
  self.assertEqual(len(s['disputed']),4);self.assertTrue(any(x.get('inferred') for x in s['disputed']))
  guess=next(x for x in s['disputed'] if x.get('inferred'))
  with self.assertRaises(ValueError):core.same_after_all(s,guess['context'],True)
  for x in [x for x in s['disputed'] if not x.get('inferred')]:core.same_after_all(s,x['context'],True)
  self.assertEqual(s['disputed'],[]);self.assertNotEqual(core.answer_for(s,guess['context']),'ASK')
 def test_hypothesis_rules_match_the_solver(self):
  s=core.initial(domain.RICE);self.assertEqual(len(core.hypothesis_rules(s)),24);self.assertEqual(len(core.hypotheses(domain.RICE)),24)
  for a in ('NO','YES','NO'):
   core.request_question(s);s['due']=0;core.tick(s,'manual_ui');q=next((q for q in s['questions'] if q['status']=='PENDING'),None)
   if not q:break
   core.respond(s,q['id'],a,True);self.assertEqual(len(core.hypothesis_rules(s)),core.public(s)['hypothesis_count'])
 def test_draft_points_at_a_place_but_never_an_answer(self):
  s=core.initial(domain.RICE);target={'pot':'thin','flame':'high'};self.assertIsNone(core.draft(s));h=s['versions'][-1]['hash']
  for _ in range(16):
   core.request_question(s);s['due']=0;core.tick(s,'manual_ui');q=next((q for q in s['questions'] if q['status']=='PENDING'),None)
   if not q:break
   core.respond(s,q['id'],'YES' if all(q['context'][k]==v for k,v in target.items()) else 'NO',True)
  d=core.draft(s);self.assertEqual(d['when'],target);self.assertEqual(d['status'],'PROPOSED');self.assertNotIn('answer',d);self.assertEqual(s['versions'][-1]['hash'],h);self.assertEqual(len(s['versions']),1)
 def test_upcoming_is_a_preview_and_matches_what_then_happens(self):
  s=core.initial(domain.RICE);before=core.canonical(s);u=core.upcoming(s);self.assertEqual(core.canonical(s),before);self.assertEqual(len(u),2)
  m=s['missions'][-1];core.attempt(s,m['id'],core.evaluate(core.active(s),m['context']),'');self.assertEqual(core.mission(s)['context'],core.upcoming(json.loads(before))[0]['context'])
 def test_one_run_is_counted_once_even_when_it_does_two_things(self):
  s=core.initial(domain.RICE);m=s['missions'][0];core.attempt(s,m['id'],'FOLD','');core.tick(s,'manual_ui');self.assertEqual(len(s['receipts']),2)
  b=core.agent_brief(s);self.assertEqual((b['manual_runs'],b['cron_runs']),(1,0))
  for r in s['receipts']:r.pop('run') # receipts stored before R11 have no run id
  self.assertEqual(core.agent_brief(s)['manual_runs'],2)
 def test_custom_persona_is_optional(self):
  p={'title':'Tea','axes':[{'name':'axis '+str(i),'a':'a','b':'b'} for i in range(4)],'actions':['One','Two','Three']}
  self.assertNotIn('persona',domain.custom(p));self.assertEqual(domain.custom({**p,'persona':'Grandpa'})['persona'],'Grandpa')

class HTTPTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.old=server.DB;server.DB=Path(self.tmp.name)/'db.sqlite';self.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler);self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start();self.url='http://127.0.0.1:'+str(self.http.server_port);self.client=self.newclient();x=self.get();self.csrf=x['csrf'];self.state=x['state']
 def tearDown(self):self.http.shutdown();self.http.server_close();self.thread.join();server.DB=self.old;self.tmp.cleanup()
 def newclient(self):return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
 def get(self,client=None,path='/api/state',desk=None):
  r=urllib.request.Request(self.url+path,headers={'X-HT-Desk':desk} if desk else {});return json.load((client or self.client).open(r))
 def post(self,action,rid=None,csrf=None,desk='demo',client=None,**p):
  h={'Content-Type':'application/json','X-HT-CSRF':self.csrf if csrf is None else csrf}
  if desk:h['X-HT-Desk']=desk
  r=urllib.request.Request(self.url+'/api/action',data=json.dumps({'action':action,'request_id':rid or core.uid(),**p}).encode(),headers=h);return json.load((client or self.client).open(r))
 def status(self,fn,*a,**k):
  try:fn(*a,**k);return 200
  except urllib.error.HTTPError as e:return e.code
 def mission(self,s=None):return next(m for m in (s or self.get()['state'])['missions'] if m['status']=='PENDING')
 def ex(self):return domain.RICE['exception']
 def approve(self,**k):
  e=self.ex();return self.post('correct',condition=e['when'],answer=e['answer'],note=e['note'],approved=True,version=1,**k)

 def test_default_session_is_rice_in_order_and_survives_reload(self):
  s=self.get()['state'];self.assertEqual(s['domain']['title'],domain.RICE['title']);self.assertEqual(list(s['axes']),['rice','pot','flame','batch'])
  self.assertEqual(self.mission(s)['context'],{'rice':'new','pot':'thin','flame':'high','batch':'large'});self.assertNotIn('expected',self.mission(s))
 def test_learner_cannot_approve_without_desk(self):
  e=self.ex()
  for action,args in (('correct',dict(condition=e['when'],answer='REVERSE',note='x',approved=True)),('answer_question',dict(question='q',answer='YES',approved=True)),('review',dict(id='i',approved=True,decision='APPROVED'))):
   self.assertEqual(self.status(self.post,action,desk=None,**args),403)
  self.assertEqual(self.get()['state']['versions'][-1]['version'],1)
  self.assertEqual(self.status(self.post,'correct',desk='bogus-token-value-123456789',condition=e['when'],answer='REVERSE',note='x',approved=True),403)
 def test_demo_desk_approval_records_provenance_and_is_selective(self):
  m=self.mission();x=self.post('attempt',mission=m['id'],response='FOLD',why='',desk=None);self.assertEqual(x['result']['status'],'SUPPORTED')
  s=self.approve()['state'];r=s['versions'][-1];self.assertEqual(r['version'],2);self.assertEqual(r['source']['approved_via'],'demo')
  self.assertEqual(sum(a['status']=='REVIEW_REQUIRED' for a in s['attempts']),3);self.assertEqual(sum(a['status']=='SUPPORTED' for a in s['attempts']),1)
  t=s['transfer'];self.assertEqual(t['supported'],0);self.assertEqual(len(t['cases']),2)
  self.assertEqual(self.status(self.approve),400) # stale version, request rejected
 def test_replay_and_isolation(self):
  m=self.mission();rid=core.uid();x=self.post('attempt',rid=rid,mission=m['id'],response='FOLD',why='',desk=None)
  self.assertEqual(self.post('attempt',rid=rid,mission=m['id'],response='FOLD',why='',desk=None)['result'],x['result'])
  self.assertEqual(self.status(self.post,'attempt',rid=rid,mission=m['id'],response='ASK',why='',desk=None),400)
  self.assertEqual(self.status(self.post,'manual_tick',csrf='bad',desk=None),403)
  self.approve();other=self.newclient();self.assertEqual(self.get(other)['state']['versions'][-1]['version'],1)
 def test_linked_private_desk_is_real_async_authority(self):
  tok=self.post('desk_link',desk=None)['result']['token'];self.assertGreaterEqual(len(tok),30)
  self.assertNotIn(tok,json.dumps(self.get()['state']))
  nana=self.newclient();st=self.get(nana,desk=tok);self.assertTrue(st['desk']);self.assertEqual(st['state']['versions'][-1]['version'],1)
  e=self.ex();h={'Content-Type':'application/json','X-HT-Desk':tok}
  def call(action,**p):return json.load(nana.open(urllib.request.Request(self.url+'/api/action',data=json.dumps({'action':action,'request_id':core.uid(),**p}).encode(),headers=h)))
  self.assertEqual(self.status(call,'attempt',mission=self.mission()['id'],response='FOLD',why=''),403) # desk cannot practise
  self.assertEqual(self.status(call,'desk_link'),403)
  x=call('correct',condition=e['when'],answer=e['answer'],note=e['note'],approved=True,version=1);self.assertEqual(x['state']['versions'][-1]['source']['approved_via'],'linked_desk')
  self.assertEqual(self.get()['state']['versions'][-1]['version'],2)
  self.assertEqual(self.status(lambda:nana.open(urllib.request.Request(self.url+'/api/state',headers={'X-HT-Desk':'x'*30}))),403)
  self.assertEqual(self.status(lambda:nana.open(self.url+'/nana/'+tok)),200)
  for i in range(2):self.post('desk_link',desk=None)
  self.assertEqual(self.status(self.post,'desk_link',desk=None),400)
  self.post('revoke',confirmed=True);self.assertEqual(self.status(lambda:nana.open(urllib.request.Request(self.url+'/api/state',headers={'X-HT-Desk':tok}))),403)
 def test_away_summary_is_returned_once_and_only_after_a_gap(self):
  self.assertIsNone(self.get()['away'])
  with server.db() as c:
   sid=c.execute('SELECT id FROM sessions').fetchone()[0];s,_=server.load(c,sid);s['seen']=core.now()-3600;server.save(c,sid,s)
  server.scheduled('cron_exec')
  a=self.get()['away'];self.assertTrue(a);self.assertTrue(all(i['source']=='cron_exec' for i in a['items']));self.assertIsNone(self.get()['away'])
 def test_unsupported_case_abstains_and_gap_reaches_desk(self):
  self.assertEqual(self.post('boundary',desk=None,context={'rice':'old','pot':'induction','flame':'high','batch':'small'})['result']['result'],'ASK')
  self.assertEqual(self.post('boundary',desk=None,context={'rice':'old','pot':'thin','flame':'high','batch':'small'})['result']['result'],'FOLD' if False else 'SCORE')
  g=self.post('flag_gap',desk=None,context={'rice':'old','pot':'other','flame':'high','batch':'small'})['result'];self.assertEqual(g['context']['pot'],'other')
  self.assertEqual(len(self.get()['state']['gaps']),1)
  # R11: a correction about the sixteen situations cannot answer one it never mentioned, so the gap stays open.
  self.assertEqual([x['id'] for x in self.approve()['state']['gaps']],[g['id']])
 def test_health_schema_5_and_cache_busted_state(self):
  h=json.load(self.client.open(self.url+'/health'));self.assertEqual(h['state_schema'],5)
  self.assertEqual(json.load(self.client.open(self.url+'/api/state?schema=5'))['state']['learning']['supported'],0)
 def test_custom_domain_roundtrip(self):
  p={'title':'Pack the practice kit','axes':[{'name':k,'a':a,'b':b} for k,a,b in [('z preference','small','large'),('a trip','short','long'),('setting','indoors','outdoors'),('case','dry','wet')]],'actions':['Use pouch','Use bag','Use lined bag'],'source':'For small, use pouch; for large, use bag.'}
  self.assertEqual(self.status(self.post,'create_skill',desk=None,template='custom',approved=False,**p),400)
  x=self.post('create_skill',desk=None,template='custom',approved=True,**p);self.csrf=x['csrf']
  s=self.get()['state'];self.assertEqual(list(s['axes']),['z preference','a trip','setting','case']);self.assertEqual(s['attempts'],[])
  m=self.mission(s);expected='FOLD' if m['context']['z preference']=='small' else 'SCORE'
  self.assertEqual(self.post('attempt',mission=m['id'],response=expected,why='',desk=None)['result']['status'],'SUPPORTED')
  cond={'z preference':m['context']['z preference'],'case':m['context']['case']}
  s=self.post('correct',condition=cond,answer='REVERSE',note='lined bag',approved=True,version=1)['state'];self.assertEqual(s['attempts'][0]['status'],'REVIEW_REQUIRED')
  self.post('revoke',confirmed=True);self.assertNotIn('Pack the practice kit',json.dumps(self.get()['state']))
 def test_independent_practice_and_scheduled_worker(self):
  self.post('manual_tick',desk=None);m=self.mission()
  self.assertEqual(self.post('attempt',mission=m['id'],response='SCORE',why='',desk=None)['state']['learning']['needs_practice'],1)
  t=self.post('teachback',desk=None,text='I can explain it.',request_review=True)['result'];self.assertEqual(t['status'],'AWAITING_CONTRIBUTOR')
  server.scheduled('cron_exec');s=self.get()['state'];self.assertEqual(s['receipts'][-1]['source'],'cron_exec');self.assertTrue(s['learning']['pending_question'])
  m2=self.mission(s);self.assertNotEqual(m['context'],m2['context'])
  r=self.post('review',id=t['id'],approved=True,decision='APPROVED',note='yes')['result'];self.assertEqual(r['status'],'APPROVED')
 def test_custom_questions_opt_in_and_bounded_recheck(self):
  d=domain.custom({'title':'My fictional routine','axes':[{'name':'axis '+str(i),'a':'a','b':'b'} for i in range(4)],'actions':['One','Two','Three']})
  s=core.initial(d,'An approved fictional instruction',seed=False)
  self.assertFalse(core.tick(s,'cron_exec'));core.request_question(s);self.assertTrue(core.tick(s,'cron_exec'))
  core.respond(s,s['questions'][0]['id'],'UNKNOWN',True);self.assertFalse(core.public(s)['questions_enabled'])
  for i in range(16):
   m=core.mission(s);self.assertNotEqual(m['purpose'],'RECHECK');core.attempt(s,m['id'],'ASK','x')
  m=core.mission(s);self.assertEqual(m['purpose'],'RECHECK')
  for i in range(32):
   if not m:break
   core.attempt(s,m['id'],'ASK','x');m=core.mission(s)
  self.assertIsNone(m)
 def test_narration_is_keyed_by_fixed_text_cached_and_never_user_text(self):
  b=io.BytesIO()
  with wave.open(b,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\0\0'*16000)
  wav=b.getvalue()
  def req(which='v1',csrf=None,body=None):
   r=urllib.request.Request(self.url+'/api/narration',data=body or json.dumps({'which':which}).encode(),headers={'Content-Type':'application/json','X-HT-CSRF':csrf or self.csrf,'X-HT-Narration':'demo-only'});return self.client.open(r).read()
  with patch.object(server,'synthesize_demo',return_value=wav) as mock:
   self.assertEqual(self.status(req,body=b'{"text":"untrusted"}'),400);self.assertEqual(self.status(req,'who'),400);self.assertEqual(self.status(req,'v1','bad'),403)
   self.assertEqual(req('v1'),wav);self.assertEqual(req('v1'),wav);self.assertEqual(mock.call_count,1);self.assertIn(mock.call_args.args[0],domain.RICE_TEXT);self.assertNotIn('fictional recipe',mock.call_args.args[0])
   self.assertEqual(req('note'),wav);self.assertEqual(mock.call_count,2);self.assertTrue(mock.call_args.args[0].endswith(domain.RICE['exception']['note']));self.assertEqual(mock.call_args.args[1],server.VOICE)
   for w in ('hello','close','hello'):self.assertEqual(req(w),wav)
   self.assertEqual(mock.call_count,4)
   self.approve();self.assertEqual(self.status(req,'v1'),400)
  with patch.object(server,'synthesize_demo',side_effect=RuntimeError('down')):
   fresh=self.newclient();x=json.load(fresh.open(self.url+'/api/state'));
   r=urllib.request.Request(self.url+'/api/narration',data=b'{"which":"v1"}',headers={'Content-Type':'application/json','X-HT-CSRF':x['csrf'],'X-HT-Narration':'demo-only'})
   # cached for the identical fixed text: still served, no provider call
   self.assertEqual(fresh.open(r).read(),wav)
 def test_worker_log_says_how_each_run_started_and_repeats_are_harmless(self):
  def log():
   b=io.StringIO()
   with contextlib.redirect_stdout(b):server.receipts()
   return json.loads(b.getvalue())
  def run(src):
   b=io.StringIO()
   with contextlib.redirect_stdout(b):server.scheduled(src)
   return json.loads(b.getvalue())
  a=run('cron_exec');b=run('cron_exec');c=run('manual_cli');self.assertEqual(len({a['run'],b['run'],c['run']}),3);self.assertEqual(b['questions'],0);self.assertEqual(b['squares'],0)
  x=log();self.assertEqual(x['cloths_with_duplicate_work'],0);self.assertEqual(sorted(r['source'] for r in x['runs'][:3]),['cron_exec','cron_exec','manual_cli']);self.assertTrue(all(r['finished'] for r in x['runs'][:3]))
  self.assertNotIn('Nana',json.dumps(x));self.assertTrue(self.get()['state']['agent']['last_wake'])
 def test_manual_runs_alone_never_look_scheduled(self):
  with server.db() as c:c.execute('DELETE FROM runs')
  with contextlib.redirect_stdout(io.StringIO()):server.scheduled('manual_cli')
  g=self.get()['state']['agent'];self.assertIsNone(g['last_wake']);self.assertEqual(g['cron_runs'],0)
 def test_one_cloth_never_wakes_another(self):
  other=self.newclient();json.load(other.open(self.url+'/api/state'));self.post('manual_tick',desk=None)
  self.assertEqual(json.load(other.open(self.url+'/api/state'))['state']['receipts'],[])
 def test_full_house_makes_room_from_the_longest_idle_only(self):
  with server.db() as c:
   keep=c.execute('SELECT count(*) FROM sessions').fetchone()[0]
   with patch.object(server,'MAX_SESSIONS',keep):
    with self.assertRaises(ValueError):server.room(c)   # everybody is active: nobody is thrown out
    self.assertEqual(c.execute('SELECT count(*) FROM sessions').fetchone()[0],keep)
    old=c.execute('SELECT id FROM sessions LIMIT 1').fetchone()[0];c.execute('UPDATE sessions SET touched=? WHERE id=?',(core.now()-7200,old));server.room(c)
    self.assertIsNone(c.execute('SELECT id FROM sessions WHERE id=?',(old,)).fetchone());self.assertEqual(c.execute('SELECT count(*) FROM sessions').fetchone()[0],keep-1)
 def test_untouched_cloths_make_room_before_anyone_who_practised(self):
  with server.db() as c:
   sid=c.execute('SELECT id FROM sessions ORDER BY touched DESC LIMIT 1').fetchone()[0];me=self.mission()
  self.post('attempt',mission=me['id'],response='FOLD',why='',desk=None);self.newclient().open(self.url+'/api/state').read()
  with server.db() as c:
   c.execute('UPDATE sessions SET touched=?',(core.now()-300,));n=c.execute('SELECT count(*) FROM sessions').fetchone()[0]
   with patch.object(server,'MAX_SESSIONS',n):server.room(c)
   self.assertLess(c.execute('SELECT count(*) FROM sessions').fetchone()[0],n);c.commit()
  self.assertTrue(any(not a.get('seed') for a in self.get()['state']['attempts']))
 def test_a_crowd_never_costs_anyone_their_work(self):
  self.post('attempt',mission=self.mission()['id'],response='FOLD',why='',desk=None);linked=self.newclient();y=self.get(linked);self.post('desk_link',client=linked,csrf=y['csrf'],desk=None)
  for _ in range(4):self.get(self.newclient())
  with server.db() as c:
   keep=c.execute("SELECT count(*) FROM desks").fetchone()[0];c.execute('UPDATE sessions SET touched=?',(core.now()-7200,));c.commit();self.assertEqual(keep,1)
  with patch.object(server,'MAX_SESSIONS',6):
   for _ in range(4):self.get(self.newclient())
   self.assertEqual(self.status(self.newclient().open,self.url+'/api/state'),400) # only work and brand-new visitors are left: refuse, don't delete
  self.assertTrue(any(not a.get('seed') for a in self.get()['state']['attempts']));self.assertTrue(self.get(linked)['csrf']==y['csrf'])
 def test_slow_sender_never_holds_the_database(self):
  import socket,time as tm
  ck='; '.join(f'{k.name}={k.value}' for k in self.jar) if hasattr(self,'jar') else 'ht='+'a'*64
  h=self.url.split('//')[1].split(':');k=socket.create_connection((h[0],int(h[1])));k.sendall(f'POST /api/action HTTP/1.1\r\nHost: x\r\nCookie: {ck}\r\nX-HT-CSRF: {self.csrf}\r\nContent-Length: 20000\r\n\r\n{{'.encode());tm.sleep(.3)
  a=tm.time();self.post('manual_tick',desk=None);self.assertLess(tm.time()-a,3);k.close()
 def test_odd_characters_and_bad_bodies_do_not_break_a_cloth(self):
  self.post('flag_gap',desk=None,context={'rice':'old','pot':'other','flame':'high','batch':'small'},label='\ud800 pan');self.assertEqual(len(self.get()['state']['gaps']),1)
  r=urllib.request.Request(self.url+'/api/action',data=b'[]',headers={'X-HT-CSRF':self.csrf,'Content-Type':'application/json'});self.assertEqual(self.status(self.client.open,r),400)
 def test_she_is_not_asked_again_what_she_could_not_say(self):
  seen=[]
  for _ in range(3):
   x=self.post('ask_me')['state'];q=[q for q in x['questions'] if q['status']=='PENDING'][0];seen.append(core.canonical(q['context']));self.post('answer_question',question=q['id'],answer='UNKNOWN',approved=True)
  self.assertEqual(len(set(seen)),3)
 def test_keepsake_is_demo_fiction_and_never_part_of_a_rule(self):
  s=self.get()['state'];self.assertIn('keepsake',s);self.assertNotIn('three Sundays',json.dumps(s['versions']));self.assertIsNone(domain.spoken('anything else'))
  self.post('revoke',confirmed=True);self.assertNotIn('keepsake',self.get()['state'])
 def test_spoken_answer_is_transcribed_and_not_kept(self):
  b=io.BytesIO()
  with wave.open(b,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\0\0'*16000)
  def send(**h):
   r=urllib.request.Request(self.url+'/api/audio',data=b.getvalue(),headers={'Content-Type':'audio/wav','X-HT-CSRF':self.csrf,'X-HT-Consent':'fixture-only',**h});return json.load(self.client.open(r))
  with patch.object(server,'transcribe',return_value={'transcript':'right up to the knuckle','confidence':.9,'request_id':'r'}):
   with server.db() as c:n=c.execute('SELECT count(*) FROM clips').fetchone()[0]
   x=send(**{'X-HT-Purpose':'answer'});self.assertIsNone(x['id']);self.assertEqual(x['kept'],False)
   with server.db() as c:self.assertEqual(c.execute('SELECT count(*) FROM clips').fetchone()[0],n)
   self.assertTrue(send()['id'])
 def test_verifier_accepts_only_a_run_fly_says_was_due(self):
  import importlib.util,pathlib
  sp=importlib.util.spec_from_file_location('vw',pathlib.Path(__file__).parents[1]/'scripts'/'verify_worker.py');m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m)
  base=m.t('2027-01-01T20:00:00Z');fly={'automation':{'last_scheduled_at':'2027-01-01T20:00:00Z','last_triggered_at':'2027-01-01T20:00:03Z','last_finished_at':'2027-01-01T20:00:09Z','last_exit_code':0,'last_error':None}}
  run={'id':'a'*32,'started':int(base)+5,'finished':int(base)+6,'source':'cron_exec','revision':'r1','cloths':1,'questions':1,'squares':0};app={'cloths_with_duplicate_work':0,'runs':[run]}
  good=lambda f,a:{x for x,_ in m.verdict(f,a,'r1')[0]}=={'PASS'};A=fly['automation']
  self.assertTrue(good(fly,app))
  self.assertFalse(good({'automation':{**A,'last_scheduled_at':None}},app))                              # only ever run by hand
  self.assertFalse(good({'automation':{**A,'last_triggered_at':'2027-01-01T20:31:00Z','last_finished_at':'2027-01-01T20:31:09Z'}},{**app,'runs':[{**run,'started':int(base)+1862,'finished':int(base)+1863}]})) # pressed later
  self.assertFalse(good(fly,{**app,'runs':[]}));self.assertFalse(good(fly,{**app,'runs':[{**run,'source':'manual_cli'}]}));self.assertFalse(good(fly,{**app,'runs':[{**run,'revision':'old'}]}))
  again={**run,'id':'b'*32,'started':int(base)+62,'finished':int(base)+63};pressed={'automation':{**A,'last_triggered_at':'2027-01-01T20:01:00.123456789Z','last_finished_at':'2027-01-01T20:01:09Z'}}
  self.assertFalse(good(pressed,{**app,'runs':[again]}));self.assertFalse(good(pressed,{**app,'runs':[again,run]}))                    # pressed a minute after it was due
  self.assertIn('UNSURE',{x for x,_ in m.verdict(pressed,{**app,'runs':[again]},'r1')[0]})
  self.assertFalse(good({'automation':{**A,'last_exit_code':1}},app));self.assertFalse(good(fly,{**app,'cloths_with_duplicate_work':1}))
 def test_static_assets_and_r10_fallback(self):
  def get(p):
   r=self.client.open(self.url+p);return r.read(),r.headers
  html,h=get('/');html=html.decode();js=(get('/app.js')[0]+get('/cloth.js')[0]).decode();css=get('/style.css')[0].decode()
  for x in ('/app.js?r15','/cloth.js?r15','/style.css?r15','class="skip"','aria-live="polite"','b-diamond'):self.assertIn(x,html)
  for x in ('cloth-key','agent-note','drawFringe','drawFoldedStack','dyeBath'):self.assertIn(x,js)
  for x in ('.cloth-key','.agent-note','body[data-scene=square] #turner'):self.assertIn(x,css)
  for bad in (' style=','onclick=','http://','https://'):
   self.assertNotIn(bad,html.replace("xmlns='http://www.w3.org/2000/svg'",''));self.assertNotIn(bad,js)
  self.assertIn("default-src 'self'",h['Content-Security-Policy']);self.assertNotIn('unsafe',h['Content-Security-Policy'])
  self.assertIn('prefers-reduced-motion',css)
  for f in ('/caprasimo.woff2','/sofia.woff2','/hand.woff2'):
   d,h=get(f);self.assertEqual(d[:4],b'wOF2');self.assertEqual(h['Content-Type'],'font/woff2')
  old=get('/classic')[0].decode();self.assertIn('/classic/app.js',old);self.assertIn('Nana’s desk',old)
  self.assertIn('ripple-grid',get('/classic/style.css')[0].decode());self.assertTrue(get('/classic/app.js')[0])
  for p in ('/../server.py','/static/app.js','/fonts/OFL-caprasimo.txt','/classic/../app.js'):self.assertEqual(self.status(self.client.open,self.url+p),404)
 def test_gap_answer_needs_her_authority_and_never_generalises(self):
  ctx={'rice':'old','pot':'other','flame':'high','batch':'small'}
  g=self.post('flag_gap',desk=None,context=ctx,label='a  rice cooker')['result'];self.assertEqual(g['label'],'a rice cooker')
  h=self.get()['state']['versions'][-1]['hash'];ok=dict(gap=g['id'],note='Rinse it three times.',approved=True)
  self.assertEqual(self.status(self.post,'answer_gap',desk=None,**ok),403)
  self.assertEqual(self.status(self.post,'answer_gap',**{**ok,'approved':False}),400);self.assertEqual(self.status(self.post,'answer_gap',**{**ok,'note':'  '}),400)
  s=self.post('answer_gap',**ok)['state'];self.assertEqual(s['gaps'][0]['answer']['note'],'Rinse it three times.');self.assertEqual(s['gaps'][0]['answer']['via'],'demo')
  self.assertEqual(s['versions'][-1]['hash'],h);self.assertEqual(s['agent']['gaps'],0)
  self.assertEqual(self.post('boundary',desk=None,context=ctx)['result']['result'],'ASK') # the rule still does not reach there
  self.assertEqual(self.status(self.post,'answer_gap',**ok),400)
 def test_only_her_side_can_withdraw(self):
  self.assertEqual(self.status(self.post,'revoke',desk=None,confirmed=True),403);self.assertFalse(self.get()['state']['revoked'])
  self.assertTrue(self.post('revoke',confirmed=True)['state']['revoked'])
 def test_private_notes_stay_off_her_link(self):
  self.post('teachback',desk=None,text='just for me',request_review=False);tok=self.post('desk_link',desk=None)['result']['token']
  self.assertEqual(self.get(self.newclient(),desk=tok)['state']['teachbacks'],[]);self.assertEqual(len(self.get()['state']['teachbacks']),1)
 def test_news_is_told_even_seconds_later_and_survives_an_unaware_click(self):
  tok=self.post('desk_link',desk=None)['result']['token'];e=self.ex();m=self.mission()
  self.post('correct',desk=tok,condition=e['when'],answer=e['answer'],note=e['note'],approved=True,version=1)
  self.assertEqual(self.status(self.post,'attempt',mission=m['id'],response='FOLD',why='',desk=None),400) # stale square: refused, nothing stored
  self.post('boundary',desk=None,context={}) # a click that knows nothing about it must not swallow the news
  a=self.get()['away'];self.assertEqual([(i['kind'],i['source']) for i in a['items']],[('correction','linked_desk')]);self.assertIsNone(self.get()['away'])
 def test_learner_may_pick_a_square_and_the_suggestion_is_not_lost(self):
  m=self.mission();c={'rice':'old','pot':'thin','flame':'low','batch':'small'}
  n=self.post('next',desk=None,context=c)['result'];self.assertEqual((n['context'],n['purpose']),(c,'SELF_CHOSEN'));self.assertEqual(sum(x['status']=='PENDING' for x in self.get()['state']['missions']),1)
  self.post('attempt',mission=n['id'],response='SCORE',why='',desk=None);self.assertEqual(self.status(self.post,'next',desk=None,context=c),400);self.assertEqual(self.status(self.post,'next',desk=None,context={'rice':'old'}),400)
  s=self.approve()['state'];t=s['transfer']['cases'][1]['context'];self.assertEqual(self.post('next',desk=None,context=t)['result']['purpose'],'CONTRAST_CONTROL')
  self.assertEqual(self.post('next',desk=None,context=m['context'])['result']['context'],m['context'])
 def test_contributor_can_ask_for_a_question_and_it_is_logged_as_manual(self):
  self.assertEqual(self.status(self.post,'ask_me',desk=None),403)
  s=self.post('ask_me')['state'];self.assertTrue(s['learning']['pending_question']);self.assertEqual((s['agent']['manual_runs'],s['agent']['cron_runs']),(1,0))
 def test_chest_keeps_cloths_apart_and_hides_ids(self):
  m=self.mission();self.post('attempt',mission=m['id'],response='FOLD',why='',desk=None)
  x=self.post('create_skill',desk=None,template='welcome',approved=True);self.csrf=x['csrf'];self.assertEqual(x['state']['domain']['title'],domain.WELCOME['title'])
  raw=self.client.open(self.url+'/api/chest').read().decode();c=json.loads(raw)['cloths'];self.assertNotRegex(raw,'[a-f0-9]{64}')
  self.assertEqual([(i['current'],i['sewn']) for i in c],[(False,1),(True,0)])
  self.assertEqual(self.status(self.post,'open_cloth',desk=None,index=9),400);self.assertEqual(self.status(self.post,'open_cloth',desk=None,index=True),400)
  x=self.post('open_cloth',desk=None,index=0);self.csrf=x['csrf'];self.assertEqual(x['state']['learning']['supported'],1);self.assertEqual(self.get()['state']['domain']['title'],domain.RICE['title'])
  other=self.newclient();self.get(other);self.assertEqual(len(self.get(other,path='/api/chest')['cloths']),1)
  self.post('revoke',confirmed=True);self.assertEqual(self.get(path='/api/chest')['cloths'][-1]['title'],'Withdrawn')
  self.assertEqual(self.post('create_skill',desk=None,template='rice',approved=True)['state']['revoked'],False) # a withdrawn cloth is not a dead end
 def test_agent_brief_reports_real_reasoning_and_honest_counts(self):
  s=self.get()['state'];ag=s['agent']
  self.assertTrue(ag['active'])
  self.assertEqual(ag['coverage'],{'verified':0,'review_needed':0,'unseen':16,'total':16})
  self.assertEqual(ag['cron_runs'],0);self.assertEqual(ag['manual_runs'],0)
  self.assertEqual(ag['safety'],{'unapproved_active':0,'guesses_made':0})
  self.assertIsNotNone(ag['preview_question'])
  self.assertEqual(ag['preview_question']['yes_split']+ag['preview_question']['no_split'],ag['preview_question']['candidates'])
  # Manual tick increments manual_runs ONLY (never cron_runs)
  self.post('manual_tick',desk=None)
  ag2=self.get()['state']['agent']
  self.assertEqual(ag2['manual_runs'],1);self.assertEqual(ag2['cron_runs'],0)
  self.assertIsNotNone(ag2['queued_question'])
  # Correction updates review_needed and why_current honestly
  s2=self.approve()['state'];ag3=s2['agent']
  self.assertEqual(ag3['current_purpose'],'CORRECTION_TRANSFER')
  self.assertIn('Page 2 changed',ag3['why_current'])
  self.assertGreaterEqual(ag3['coverage']['review_needed'],1)
  # Scheduled cron increments cron_runs cleanly
  m=self.mission(s2);self.post('attempt',mission=m['id'],response='REVERSE',why='',desk=None)
  server.scheduled('cron_exec')
  ag4=self.get()['state']['agent']
  self.assertGreaterEqual(ag4['cron_runs'],1)
  # Revocation disables agent cleanly
  self.post('revoke',confirmed=True)
  a=self.get()['state']['agent'];self.assertFalse(a['active']);self.assertEqual((a['hypotheses'],a['draft'],a['upcoming']),([],None,[]))
 def test_full_judge_journey(self):
  m=self.mission();self.assertEqual(self.post('attempt',mission=m['id'],response='FOLD',why='',desk=None)['result']['status'],'SUPPORTED')
  s=self.approve()['state'];t=s['transfer'];a=self.mission(s)
  self.post('attempt',mission=a['id'],response='REVERSE',why='',desk=None);server.scheduled('cron_exec');self.post('manual_tick',desk=None)
  b=self.mission();exp='SCORE' if b['context']['rice']=='old' else 'FOLD'
  self.post('attempt',mission=b['id'],response=exp,why='',desk=None)
  s=self.get()['state'];self.assertEqual(s['transfer']['id'],t['id']);self.assertEqual(s['transfer']['supported'],2)
  self.assertEqual({r['source'] for r in s['receipts']}>={'cron_exec'},True)
  self.post('revoke',confirmed=True);self.assertTrue(self.get()['state']['revoked'])

 def test_legacy_schema4_sessions_still_load_and_work(self):
  old=core.initial(domain.WELCOME)
  for k in ('gaps','seen','desk_demo'):old.pop(k)
  sid=core.uid()+core.uid();csrf=core.uid()
  with server.db() as c:c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(sid,csrf,core.canonical(old),core.now()))
  cj=http.cookiejar.CookieJar();cl=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
  cj.set_cookie(http.cookiejar.Cookie(0,'ht',sid,None,False,'127.0.0.1',False,False,'/',True,False,None,True,None,None,{}))
  x=json.load(cl.open(self.url+'/api/state'));self.assertEqual(x['state']['domain']['title'],domain.WELCOME['title']);self.assertEqual(x['state']['gaps'],[])
  ex=domain.WELCOME['exception']
  s=self.post('correct',client=cl,csrf=x['csrf'],condition=ex['when'],answer=ex['answer'],note=ex['note'],approved=True,version=1)['state']
  self.assertEqual(s['versions'][-1]['version'],2)
  with server.db() as c:  # old single-row narration cache is still honoured for the old sentence
   c.execute('INSERT INTO demo_narration_pcm VALUES(1,1,?,?)',(core.now(),b'legacy-audio'))

if __name__=='__main__':unittest.main()

