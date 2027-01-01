const { chromium } = require('playwright-core');const assert=require('assert');const {execSync}=require('child_process');
const OUT='/private/tmp/claude-501/s/129877186191/scratchpad/pw/shots/';const URL='http://localhost:8802/';const DB='/private/tmp/claude-501/s/129877186191/scratchpad/after.sqlite';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const errs=[];
 // ---- mobile learner
 const mc=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const m=await mc.newPage();m.on('pageerror',e=>errs.push(e.message));
 await m.goto(URL);await m.waitForSelector('.choice');await m.screenshot({path:OUT+'m1-landing.png'});
 const ow=await m.evaluate(()=>document.documentElement.scrollWidth);assert(ow<=390,'horizontal overflow '+ow);
 await m.tap('.choice[data-answer=FOLD]');await m.waitForSelector('.feedback');await m.screenshot({path:OUT+'m2-feedback.png'});
 await m.click('[data-act=open-desk]');await sleep(500);await m.screenshot({path:OUT+'m3-desk.png'});
 // get private link
 await m.click('[data-act=desk-link]');await m.waitForSelector('#link-out input');
 const link=await m.inputValue('#link-out input');assert(/\/nana\/[A-Za-z0-9_-]{20,}$/.test(link),link);
 await m.click('.x');
 // ---- Nana on her own device via link
 const nc=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const n=await nc.newPage();n.on('pageerror',e=>errs.push(e.message));
 await n.goto(link);await n.waitForSelector('#c-approve');await n.screenshot({path:OUT+'m4-nana-link.png'});
 assert((await n.textContent('#main')).includes('this is yours'));
 await n.click('#c-approve');await sleep(600);
 assert((await n.textContent('#main')).includes('Page 2'),'nana sees page 2');
 // learner was "away": age the seen marker, then reload
 execSync(`python3 -c "import sqlite3,json;c=sqlite3.connect('${DB}');[c.execute('update sessions set state=? where id=?',(json.dumps({**json.loads(s),'seen':json.loads(s)['seen']-7200}),i)) for i,s in c.execute('select id,state from sessions').fetchall()];c.commit()"`);
 await m.reload();await m.waitForSelector('.away');await m.screenshot({path:OUT+'m5-welcome-back.png'});
 const txt=await m.textContent('.away');assert(txt.includes('Nana, from her private link'),txt);
 assert((await m.textContent('.reveal')).includes('Page 2'),'reveal after async approval');
 await m.screenshot({path:OUT+'m6-full.png',fullPage:true});
 console.log('OK mobile+link+away',errs);
 await b.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
