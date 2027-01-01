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
   wav=server.synthesize_demo()
   req=opener.return_value.open.call_args.args[0]
   self.assertIn('container=none&sample_rate=24000',req.full_url)
   self.assertEqual(json.loads(req.data)['text'],core.WELCOME_TEXT)
   self.assertEqual(server.validate_wave(wav),1)
   headers.replace_header('Content-Type','application/json')
   self.assertRaises(ValueError,server.synthesize_demo)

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

class HTTPTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.old=server.DB;server.DB=Path(self.tmp.name)/'db.sqlite';self.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler);self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start();self.url='http://127.0.0.1:'+str(self.http.server_port);self.client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));x=self.get();self.csrf=x['csrf'];self.state=x['state']
 def tearDown(self):self.http.shutdown();self.http.server_close();self.thread.join();server.DB=self.old;self.tmp.cleanup()
 def get(self,client=None):return json.load((client or self.client).open(self.url+'/api/state'))
 def post(self,action,id=None,csrf=None,**p):
  data=json.dumps({'action':action,'request_id':id or core.uid(),**p}).encode();r=urllib.request.Request(self.url+'/api/action',data=data,headers={'Content-Type':'application/json','X-HT-CSRF':self.csrf if csrf is None else csrf});return json.load(self.client.open(r))
 def test_flow_and_replay_isolation(self):
  m=self.state['missions'][0];rid=core.uid();x=self.post('attempt',id=rid,mission=m['id'],response='SCORE',why='first');self.assertEqual(x['result']['status'],'SUPPORTED');self.assertEqual(self.post('attempt',id=rid,mission=m['id'],response='SCORE',why='first')['result'],x['result']);self.assertRaises(urllib.error.HTTPError,self.post,'attempt',id=rid,mission=m['id'],response='ASK',why='different')
  self.assertRaises(urllib.error.HTTPError,self.post,'correct',condition={'guest preference':'quiet'},answer='REVERSE',note='demo',approved=False)
  x=self.post('correct',condition={'guest preference':'quiet','room':'busy'},answer='REVERSE',note='demo',approved=True);self.assertEqual(x['state']['versions'][-1]['version'],2);self.assertEqual(self.get()['state']['versions'][-1]['version'],2)
  self.assertEqual(self.get(urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())))['state']['versions'][-1]['version'],1)
  server.scheduled('cron_exec');s=self.get()['state'];self.assertEqual(s['receipts'][-1]['source'],'cron_exec');self.assertRaises(urllib.error.HTTPError,self.post,'manual_tick',csrf='bad')
  self.post('revoke',confirmed=True);self.assertTrue(self.get()['state']['revoked']);self.assertRaises(urllib.error.HTTPError,self.post,'next')

 def test_custom_domain_and_session_roundtrip(self):
  p={'title':'Pack the practice kit','axes':[{'name':k,'a':a,'b':b} for k,a,b in [('z preference','small','large'),('a trip','short','long'),('setting','indoors','outdoors'),('case','dry','wet')]],'actions':['Use pouch','Use bag','Use lined bag'],'source':'For small, use pouch; for large, use bag.'}
  self.assertRaises(urllib.error.HTTPError,self.post,'create_skill',template='custom',approved=False,**p)
  x=self.post('create_skill',template='custom',approved=True,**p);self.csrf=x['csrf']
  s=self.get()['state'];self.assertEqual(s['domain']['title'],p['title']);self.assertEqual(list(s['axes']),['z preference','a trip','setting','case']);self.assertEqual(s['attempts'],[])
  m=next(m for m in s['missions'] if m['status']=='PENDING');self.assertNotIn('expected',m)
  expected='FOLD' if m['context']['z preference']=='small' else 'SCORE'
  self.assertEqual(self.post('attempt',mission=m['id'],response=expected,why='practice')['result']['status'],'SUPPORTED')
  condition={'z preference':m['context']['z preference'],'case':m['context']['case']}
  x=self.post('correct',condition=condition,answer='REVERSE',note='Use lined bag for this case',approved=True,version=1)
  s=x['state'];self.assertEqual(s['attempts'][0]['status'],'REVIEW_REQUIRED');self.assertEqual(s['versions'][-1]['version'],2)
  m2=next(m for m in s['missions'] if m['status']=='PENDING');self.assertTrue(m2['bridge']);self.assertNotEqual(m2['context'],m['context'])
  self.assertRaises(urllib.error.HTTPError,self.post,'correct',condition=condition,answer='SCORE',note='stale',approved=True,version=1)
  self.assertEqual(self.post('attempt',mission=m2['id'],response='REVERSE',why='new')['result']['status'],'SUPPORTED')
  server.scheduled('cron_exec');self.assertEqual(self.get()['state']['receipts'][-1]['source'],'cron_exec')
  self.post('revoke',confirmed=True);self.assertNotIn('Pack the practice kit',json.dumps(self.get()['state']))
 def test_welcome_delta(self):
  s=self.state;m=s['missions'][0];self.post('attempt',mission=m['id'],response='SCORE',why='quiet')
  x=self.post('correct',condition=domain.WELCOME['exception']['when'],answer='REVERSE',note=domain.WELCOME['exception']['note'],approved=True,version=1)
  s=x['state'];self.assertEqual(sum(a['status']=='REVIEW_REQUIRED' for a in s['attempts']),3)
  self.assertEqual(sum(a['status']=='SUPPORTED' for a in s['attempts']),1)
  self.assertTrue(next(m for m in s['missions'] if m['status']=='PENDING')['bridge'])

 def test_health_and_cache_busted_state(self):
  h=json.load(self.client.open(self.url+'/health'));self.assertEqual(h['state_schema'],4)
  x=json.load(self.client.open(self.url+'/api/state?schema=4'));self.assertEqual(x['state']['learning']['supported'],0)
 def test_independent_learning_and_scheduled_practice(self):
  s=self.state;self.assertEqual(s['learning']['supported'],0)
  self.post('manual_tick');m=s['missions'][0]
  x=self.post('attempt',mission=m['id'],response='FOLD',why='mistake');self.assertEqual(x['state']['learning']['needs_practice'],1)
  t=self.post('teachback',text='I can explain the principle.',request_review=False)['result'];self.assertEqual(t['status'],'SELF_PRACTICE')
  body=json.dumps({'action':'request_review','request_id':core.uid(),'id':t['id']}).encode()
  req=urllib.request.Request(self.url+'/api/action',data=body,headers={'Content-Type':'application/json','X-HT-CSRF':self.csrf})
  self.assertEqual(json.load(self.client.open(req))['result']['status'],'AWAITING_CONTRIBUTOR')
  server.scheduled('cron_exec');s=self.get()['state']
  self.assertEqual(s['learning']['pending_review'],1);self.assertTrue(s['learning']['pending_question'])
  m2=next(m for m in s['missions'] if m['status']=='PENDING');self.assertEqual(m2['purpose'],'TARGETED_PRACTICE')
  self.assertNotEqual(m['context'],m2['context']);self.assertEqual(s['receipts'][-1]['kind'],'practice_prepared');self.assertEqual(s['receipts'][-1]['source'],'cron_exec')
  self.assertEqual(self.post('attempt',mission=m2['id'],response='SCORE',why='correct')['state']['learning']['supported'],1)
 def test_custom_questions_opt_in_and_bounded_recheck(self):
  d=domain.custom({'title':'My fictional routine','axes':[{'name':'axis '+str(i),'a':'a','b':'b'} for i in range(4)],'actions':['One','Two','Three']})
  s=core.initial(d,'An approved fictional instruction',seed=False)
  self.assertFalse(core.tick(s,'cron_exec'));self.assertFalse(core.public(s)['questions_enabled'])
  core.request_question(s);self.assertTrue(core.tick(s,'cron_exec'))
  q=s['questions'][0];core.respond(s,q['id'],'UNKNOWN',True);self.assertFalse(core.public(s)['questions_enabled'])
  for i in range(16):
   m=core.mission(s);self.assertNotEqual(m['purpose'],'RECHECK');core.attempt(s,m['id'],'ASK','incorrect')
  m=core.mission(s);self.assertEqual(m['purpose'],'RECHECK');self.assertFalse(m['bridge'])
  for i in range(32):
   if not m:break
   core.attempt(s,m['id'],'ASK','incorrect');m=core.mission(s)
  self.assertIsNone(m)
 def test_demo_narration_fixed_cached_no_actual_provider_call(self):
  b=io.BytesIO()
  with wave.open(b,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\0\0'*16000)
  wav=b.getvalue()
  def req(data=b'{}',csrf=None):
   r=urllib.request.Request(self.url+'/api/narration',data=data,headers={'Content-Type':'application/json','X-HT-CSRF':csrf or self.csrf,'X-HT-Narration':'demo-only'})
   return self.client.open(r).read()
  with server.db() as c:c.execute('INSERT INTO demo_narration VALUES(1,3,?,NULL)',(core.now(),))
  with patch.object(server,'synthesize_demo',return_value=wav) as mock:
   self.assertRaises(urllib.error.HTTPError,req,b'{"text":"untrusted"}')
   self.assertRaises(urllib.error.HTTPError,req,b'{}','bad')
   self.assertEqual(req(),wav);self.assertEqual(req(),wav);mock.assert_called_once_with()
   self.post('correct',condition=domain.WELCOME['exception']['when'],answer='REVERSE',note=domain.WELCOME['exception']['note'],approved=True,version=1)
   self.assertRaises(urllib.error.HTTPError,req);mock.assert_called_once_with()

 def test_contrast_http_ledger_survives_reload(self):
  m=self.state['missions'][0];self.post('attempt',mission=m['id'],response='SCORE',why='initial')
  ex=domain.WELCOME['exception'];x=self.post('correct',condition=ex['when'],answer=ex['answer'],note=ex['note'],approved=True,version=1)
  t=x['state']['transfer'];self.assertEqual(t['supported'],0)
  m=next(m for m in x['state']['missions'] if m['status']=='PENDING');self.assertNotIn('expected',m)
  self.post('attempt',mission=m['id'],response='REVERSE',why='corrected')
  server.scheduled('cron_exec');s=self.get()['state'];self.assertEqual(s['transfer']['id'],t['id']);self.assertEqual(s['transfer']['supported'],1)
  m=next(m for m in s['missions'] if m['status']=='PENDING');self.assertEqual(m['purpose'],'CONTRAST_CONTROL')
  expected='FOLD' if m['context']['guest preference']=='conversation' else 'SCORE'
  self.post('attempt',mission=m['id'],response=expected,why='unchanged')
  self.assertEqual(self.get()['state']['transfer']['supported'],2)

 def test_static_assets_r8_and_no_duplicate_nav_ids(self):
  html=self.client.open(self.url+'/').read().decode()
  js=self.client.open(self.url+'/app.js').read().decode()
  css=self.client.open(self.url+'/style.css').read().decode()
  self.assertIn('/style.css?r8',html)
  self.assertIn('/app.js?r8',html)
  self.assertIn('data-role="learner"',html)
  self.assertIn('data-role="contributor"',html)
  self.assertIn('data-nav="practice"',html)
  self.assertIn('data-nav="impact"',html)
  self.assertIn('data-nav="handoff"',html)
  self.assertNotIn("id=\"to-handoff\"",js)
  self.assertNotIn("on('to-handoff'",js)
  self.assertNotIn('style="',js)
  self.assertIn('.role-switch',css)

 def test_full_solo_judge_journey_regression(self):
  # Fresh session -> initial attempt -> boundary abstention -> v2 correction
  m=self.state['missions'][0]
  a=self.post('attempt',mission=m['id'],response='SCORE',why='initial check')['result']
  self.assertEqual(a['status'],'SUPPORTED')
  self.assertEqual(self.post('boundary',context={'unknown_condition':'unapproved'})['result']['result'],'ASK')
  self.assertEqual(self.post('boundary',context={})['result']['result'],'ASK')
  ex=domain.WELCOME['exception']
  s=self.post('correct',condition=ex['when'],answer=ex['answer'],note=ex['note'],approved=True,version=1)['state']
  self.assertEqual(s['versions'][-1]['version'],2)
  self.assertEqual(sum(x['status']=='REVIEW_REQUIRED' for x in s['attempts']),3)
  self.assertEqual(sum(x['status']=='SUPPORTED' for x in s['attempts']),1)
  # Transfer contrast pair: Case A changed, Case B unchanged
  t=s['transfer'];self.assertEqual(len(t['cases']),2);self.assertEqual(t['supported'],0)
  m1=next(x for x in s['missions'] if x['status']=='PENDING')
  self.post('attempt',mission=m1['id'],response='REVERSE',why='case A')
  # Manual question vs scheduled worker receipt distinction
  self.post('manual_tick')
  s=self.get()['state']
  m2=next(x for x in s['missions'] if x['status']=='PENDING')
  expected2='FOLD' if m2['context']['guest preference']=='conversation' else 'SCORE'
  self.post('attempt',mission=m2['id'],response=expected2,why='case B')
  server.scheduled('cron_exec')
  s=self.get()['state']
  self.assertIn('manual_ui',[r['source'] for r in s['receipts']])
  self.assertIn('cron_exec',[r['source'] for r in s['receipts']])
  # Teach-back & Contributor review
  tb=self.post('teachback',text='Ask where quiet guests feel comfortable when the room is busy.',request_review=True)['result']
  self.assertEqual(tb['status'],'AWAITING_CONTRIBUTOR')
  rbody=json.dumps({'action':'review','request_id':core.uid(),'id':tb['id'],'approved':True,'decision':'APPROVED','note':'Clear and accurate.'}).encode()
  rreq=urllib.request.Request(self.url+'/api/action',data=rbody,headers={'Content-Type':'application/json','X-HT-CSRF':self.csrf})
  rev=json.load(self.client.open(rreq))['result']
  self.assertEqual(rev['status'],'APPROVED')
  # Reload persistence + withdrawal
  s=self.get()['state']
  self.assertEqual(s['transfer']['supported'],2)
  self.assertEqual(s['teachbacks'][0]['status'],'APPROVED')
  self.post('revoke',confirmed=True)
  self.assertTrue(self.get()['state']['revoked'])

if __name__=='__main__':unittest.main()


