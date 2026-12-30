import io,json,os,tempfile,unittest,wave,sqlite3,threading,urllib.request,urllib.error, http.cookiejar
from pathlib import Path
from app import core,server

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

class HTTPTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.old=server.DB;server.DB=Path(self.tmp.name)/'db.sqlite';self.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler);self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start();self.url='http://127.0.0.1:'+str(self.http.server_port);self.client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));x=self.get();self.csrf=x['csrf'];self.state=x['state']
 def tearDown(self):self.http.shutdown();self.http.server_close();self.thread.join();server.DB=self.old;self.tmp.cleanup()
 def get(self,client=None):return json.load((client or self.client).open(self.url+'/api/state'))
 def post(self,action,id=None,csrf=None,**p):
  data=json.dumps({'action':action,'request_id':id or core.uid(),**p}).encode();r=urllib.request.Request(self.url+'/api/action',data=data,headers={'Content-Type':'application/json','X-HT-CSRF':self.csrf if csrf is None else csrf});return json.load(self.client.open(r))
 def test_flow_and_replay_isolation(self):
  m=self.state['missions'][0];rid=core.uid();x=self.post('attempt',id=rid,mission=m['id'],response='SCORE',why='first');self.assertEqual(x['result']['status'],'SUPPORTED');self.assertEqual(self.post('attempt',id=rid,mission=m['id'],response='SCORE',why='first')['result'],x['result']);self.assertRaises(urllib.error.HTTPError,self.post,'attempt',id=rid,mission=m['id'],response='ASK',why='different')
  self.assertRaises(urllib.error.HTTPError,self.post,'correct',condition={'paper':'stiff'},answer='REVERSE',note='demo',approved=False)
  x=self.post('correct',condition={'paper':'stiff','finish':'patterned'},answer='REVERSE',note='demo',approved=True);self.assertEqual(x['state']['versions'][-1]['version'],2);self.assertEqual(self.get()['state']['versions'][-1]['version'],2)
  self.assertEqual(self.get(urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())))['state']['versions'][-1]['version'],1)
  server.scheduled('cron_exec');s=self.get()['state'];self.assertEqual(s['receipts'][-1]['source'],'cron_exec');self.assertRaises(urllib.error.HTTPError,self.post,'manual_tick',csrf='bad')
  self.post('revoke',confirmed=True);self.assertTrue(self.get()['state']['revoked']);self.assertRaises(urllib.error.HTTPError,self.post,'next')

if __name__=='__main__':unittest.main()
