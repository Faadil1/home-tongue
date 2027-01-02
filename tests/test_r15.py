"""Adversarial R15 tests: no provider, no live cloud and no real family data."""
import copy,io,json,unittest,urllib.request,wave
from unittest.mock import patch
from app import core,domain,server
import test_product

def gap(s,d):
    ctx=domain.contexts(d)[0].copy()
    k=list(d['axes'])[1];ctx[k]='other'
    return core.flag_gap(s,ctx,'fictional third value')

class PatchEngine(unittest.TestCase):
    def test_two_domains_exact_scope_and_real_practice(self):
        for d in (domain.RICE,domain.WELCOME):
            with self.subTest(domain=d['title']):
                s=core.initial(d);g=gap(s,d);before=copy.deepcopy(core.active(s))
                self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),core.ASK)
                core.answer_gap(s,g['id'],'Fictional instruction only',True,'linked_desk','REVERSE',1)
                self.assertEqual(core.active(s),before)
                self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),'REVERSE')
                self.assertEqual(core.answer_for(s,g['context']),core.ASK)
                self.assertEqual(core.patch_answer_for(s,g['context'],'another unknown'),core.ASK)
                neighbor={**g['context'],next(iter(d['axes'])):d['axes'][next(iter(d['axes']))][1]}
                self.assertEqual(core.patch_answer_for(s,neighbor,g['label']),core.ASK)
                self.assertEqual(core.patch_summary(s)['supported'],0)
                core.tick(s,'cron_exec');p=core.patch_pending(s)
                self.assertIsNotNone(p)
                core.tick(s,'cron_exec')
                self.assertEqual(len([r for r in s['receipts'] if r['kind']=='patch_practice_prepared']),1)
                self.assertFalse(core.attempt_patch(s,g['id'],p['practice']['id'],'ASK')['supported'])
                core.tick(s,'cron_exec');p=core.patch_pending(s)
                self.assertTrue(core.attempt_patch(s,g['id'],p['practice']['id'],'REVERSE')['supported'])
                self.assertEqual(core.patch_summary(s)['supported'],1)
                self.assertEqual(core.learning(s)['total'],16)
                core.tick(s,'cron_exec');self.assertIsNone(core.patch_pending(s))
    def test_reject_unapproved_ambiguous_and_tampered(self):
        s=core.initial(domain.RICE);g=gap(s,domain.RICE)
        for a,v in [('REVERSE',2),('ASK',1),('bogus',1)]:
            with self.assertRaises(ValueError):core.answer_gap(s,g['id'],'note',True,'demo',a,v)
        with self.assertRaises(ValueError):core.answer_gap(s,g['id'],'note',False,'demo','FOLD',1)
        self.assertIsNone(core.prepare_patch(s,'cron_exec'))
        bad=core.flag_gap(s,{'rice':'old'},'some thing')
        with self.assertRaises(ValueError):core.answer_gap(s,bad['id'],'note',True,'demo','FOLD',1)
        core.answer_gap(s,g['id'],'note',True,'demo','FOLD',1);core.prepare_patch(s,'cron_exec')
        g['answer']['note']='tampered'
        self.assertFalse(core.patch_active(s,g));self.assertIsNone(core.patch_pending(s))
        self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),core.ASK)
    def test_correction_stales_patch_and_reapproval_required(self):
        s=core.initial(domain.RICE);g=gap(s,domain.RICE)
        core.answer_gap(s,g['id'],'note',True,'demo','FOLD',1)
        p=core.prepare_patch(s,'cron_exec')['practice']['id']
        e=domain.RICE['exception'];core.correct(s,e['when'],e['answer'],e['note'],True)
        with self.assertRaises(ValueError):core.attempt_patch(s,g['id'],p,'FOLD')
        self.assertTrue(core.public(s)['gaps'][0]['historical'])
        core.answer_gap(s,g['id'],'new note',True,'demo','SCORE',2)
        self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),'SCORE')
        core.revoke(s);self.assertEqual(s['gaps'],[]);self.assertIsNone(core.prepare_patch(s,'cron_exec'))
    def test_patch_taken_back_leaves_the_question_and_forgets_the_learning(self):
        s=core.initial(domain.RICE);g=gap(s,domain.RICE)
        with self.assertRaises(ValueError):core.unsew_gap(s,g['id'],True)
        core.answer_gap(s,g['id'],'note',True,'demo','FOLD',1,'a'*32)
        p=core.prepare_patch(s,'cron_exec')['practice']['id'];core.attempt_patch(s,g['id'],p,'FOLD')
        with self.assertRaises(ValueError):core.unsew_gap(s,g['id'],False)
        self.assertEqual(core.unsew_gap(s,g['id'],True),'a'*32)
        self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),core.ASK)
        self.assertEqual(core.patch_summary(s),{'approved':0,'supported':0,'pending':None,'available':0})
        self.assertIsNone(core.prepare_patch(s,'cron_exec'));self.assertFalse({'answer','practice','patch_attempts'}&set(s['gaps'][0]))
        core.answer_gap(s,g['id'],'again',True,'demo','SCORE',1)
        self.assertEqual(core.patch_answer_for(s,g['context'],g['label']),'SCORE')
    def test_asking_for_one_patch_gets_that_patch(self):
        s=core.initial(domain.RICE);ids=[]
        for name in ('clay pot','wok'):
            g=core.flag_gap(s,{'rice':'old','pot':'other','flame':'high','batch':'small'},name);ids.append(g['id'])
            core.answer_gap(s,g['id'],'note',True,'demo','FOLD',1)
        self.assertEqual(core.prepare_patch(s,'manual_ui',gid=ids[0])['id'],ids[0])
        self.assertEqual(core.prepare_patch(s,'manual_ui',gid=ids[1])['id'],ids[1])
        self.assertEqual(core.patch_pending(s)['id'],ids[1])
        self.assertEqual(sum((g.get('practice') or {}).get('status')=='PENDING' for g in s['gaps']),1)
    def test_legacy_note_only_and_casefold_duplicate(self):
        s=core.initial(domain.RICE);g=gap(s,domain.RICE)
        self.assertEqual(core.flag_gap(s,g['context'],'  FICTIONAL third VALUE ')['id'],g['id'])
        core.answer_gap(s,g['id'],'note',True)
        self.assertIsNone(core.prepare_patch(s,'cron_exec'));self.assertEqual(core.patch_summary(s)['approved'],0)
    def test_true_learning_histories_change_questions_and_missions(self):
        for d in (domain.RICE,domain.WELCOME):
            choices=[];missions=[]
            cs=domain.contexts(d)
            for i in (0,13):
                s=core.initial(d,seed=False)
                m=core.choose(s,cs[i]);core.attempt(s,m['id'],'ASK','actual wrong choice')
                q,_=core.select(s);choices.append(q['context'])
                missions.append(core.mission(s)['context'])
                self.assertEqual(q['learner_focus'],cs[i])
            self.assertNotEqual(*choices);self.assertNotEqual(*missions)
    def test_unseen_changed_and_control_transfer_two_domains(self):
        for d in (domain.RICE,domain.WELCOME):
            with self.subTest(domain=d['title']):
                s=core.initial(d,seed=False)
                m=core.mission(s);core.attempt(s,m['id'],'ASK','initial mistake')
                old=core.active(s);seen={core.canonical(a['context']) for a in s['attempts']}|{core.canonical(m['context']) for m in s['missions']}
                e=d['exception'];new=core.correct(s,e['when'],e['answer'],e['note'],True)
                t=core.public(s)['transfer'];a,b=[x['context'] for x in t['cases']]
                self.assertNotIn(core.canonical(a),seen);self.assertNotIn(core.canonical(b),seen)
                self.assertNotEqual(core.evaluate(old,a),core.evaluate(new,a));self.assertEqual(core.evaluate(old,b),core.evaluate(new,b))
                for expected in (a,b):
                    m=core.mission(s);self.assertEqual(m['context'],expected)
                    core.attempt(s,m['id'],core.evaluate(new,expected),'synthetic oracle response')
                self.assertEqual(core.public(s)['transfer']['supported'],2)
    def test_bounded_rechecks(self):
        s=core.initial(domain.RICE);g=gap(s,domain.RICE);core.answer_gap(s,g['id'],'note',True,'demo','FOLD',1)
        for i in range(3):
            p=core.prepare_patch(s,'cron_exec');self.assertIsNotNone(p)
            core.attempt_patch(s,g['id'],p['practice']['id'],'ASK')
        self.assertIsNone(core.prepare_patch(s,'cron_exec'))

class PatchHTTP(unittest.TestCase):
    # Reuse the proven HTTP harness without inheriting and duplicating its test suite.
    setUp=test_product.HTTPTests.setUp;tearDown=test_product.HTTPTests.tearDown;newclient=test_product.HTTPTests.newclient
    get=test_product.HTTPTests.get;post=test_product.HTTPTests.post;status=test_product.HTTPTests.status
    def test_voice_mock_requires_approval_and_keeps_original(self):
        ctx={'rice':'old','pot':'other','flame':'high','batch':'small'}
        gid=self.post('flag_gap',desk=None,context=ctx,label='clay pot')['result']['id']
        b=io.BytesIO()
        with wave.open(b,'wb') as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\0\0'*16000)
        req=urllib.request.Request(self.url+'/api/audio',data=b.getvalue(),headers={'Content-Type':'audio/wav','X-HT-CSRF':self.csrf,'X-HT-Consent':'fixture-only','X-HT-Desk':'demo'})
        with patch.object(server,'transcribe',return_value={'transcript':'Fictional exception','confidence':.9,'request_id':'mock'}):
            clip=json.load(self.client.open(req))['id']
        self.assertEqual(self.get()['state']['patches']['approved'],0)
        p=dict(gap=gid,note='Fictional exception',decision='REVERSE',version=1,clip=clip)
        self.assertEqual(self.status(self.post,'answer_gap',approved=False,**p),400)
        self.post('answer_gap',approved=True,**p)
        self.assertEqual(self.get()['state']['gaps'][0]['answer']['media'],clip)
        self.assertEqual(self.client.open(self.url+'/api/clip/'+clip).read(),b.getvalue())
        self.post('revoke',confirmed=True)
        self.assertEqual(self.status(self.client.open,self.url+'/api/clip/'+clip),404)
    def test_linked_authority_worker_persistence_and_replay(self):
        ctx={'rice':'old','pot':'other','flame':'high','batch':'small'}
        gid=self.post('flag_gap',desk=None,context=ctx,label='clay pot')['result']['id']
        payload=dict(gap=gid,note='Fictional example',decision='REVERSE',version=1,approved=True)
        self.assertEqual(self.status(self.post,'answer_gap',desk=None,**payload),403)
        tok=self.post('desk_link',desk=None)['result']['token']
        self.assertEqual(self.status(self.post,'answer_gap',desk=tok,**{**payload,'clip':'wrong-session'}),400)
        self.post('answer_gap',desk=tok,**payload)
        self.assertEqual(self.get()['state']['patches']['approved'],1)
        server.scheduled('cron_exec');server.scheduled('cron_exec')
        x=self.get()['state'];g=x['gaps'][0];mid=g['practice']['id']
        self.assertEqual(g['practice']['source'],'cron_exec')
        self.assertEqual(len([r for r in x['receipts'] if r['kind']=='patch_practice_prepared']),1)
        self.assertEqual(self.status(self.post,'attempt_patch',desk=tok,gap=gid,practice=mid,response='REVERSE'),403)
        rid=core.uid()
        a=self.post('attempt_patch',rid=rid,desk=None,gap=gid,practice=mid,response='REVERSE')
        b=self.post('attempt_patch',rid=rid,desk=None,gap=gid,practice=mid,response='REVERSE')
        self.assertEqual(a['result'],b['result'])
        self.assertEqual(len(self.get()['state']['gaps'][0]['patch_attempts']),1)
        self.assertEqual(self.get()['state']['patches']['supported'],1)
        self.assertEqual(self.status(self.post,'attempt_patch',desk=None,gap=gid,practice=mid,response='REVERSE'),400)
        self.post('revoke',confirmed=True,desk=tok);self.assertEqual(self.get()['state']['gaps'],[])

class R16TakeBack(unittest.TestCase):
    setUp=test_product.HTTPTests.setUp;tearDown=test_product.HTTPTests.tearDown
    get=test_product.HTTPTests.get;post=test_product.HTTPTests.post;status=test_product.HTTPTests.status;newclient=test_product.HTTPTests.newclient
    def test_only_a_contributor_takes_a_patch_back_and_its_recording_goes(self):
        ctx={'rice':'old','pot':'other','flame':'high','batch':'small'}
        gid=self.post('flag_gap',desk=None,context=ctx,label='clay pot')['result']['id']
        self.post('answer_gap',gap=gid,note='Fictional example',decision='REVERSE',version=1,approved=True)
        with server.db() as c:
            row=c.execute('SELECT id,state FROM sessions').fetchone();s=json.loads(row['state']);g=s['gaps'][0]
            g['answer']['media']='a'*32;g['answer']['fingerprint']=core.patch_hash(g)
            c.execute('INSERT INTO clips VALUES(?,?,?,?)',('a'*32,row['id'],b'RIFF','x'));c.execute('UPDATE sessions SET state=? WHERE id=?',(json.dumps(s),row['id']));c.commit()
        self.assertEqual(self.status(self.post,'unsew_gap',desk=None,gap=gid,approved=True),403)
        self.post('unsew_gap',gap=gid,approved=True)
        self.assertEqual(self.get()['state']['patches']['approved'],0)
        with server.db() as c:self.assertEqual(c.execute('SELECT count(*) FROM clips').fetchone()[0],0)
