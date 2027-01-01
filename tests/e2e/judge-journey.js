const { chromium } = require('playwright-core');
const assert=require('assert');
const OUT=process.env.OUT||'/private/tmp/claude-501/s/129877186191/scratchpad/pw/shots/';
const URL=process.env.URL||'http://localhost:8802/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const ctx=await b.newContext({viewport:{width:1280,height:800}});
 const p=await ctx.newPage(); const errs=[];
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 const t0=Date.now(); const T=[];const mark=s=>T.push([s,((Date.now()-t0)/1000).toFixed(1)]);
 await p.goto(URL);await p.waitForSelector('.choice');mark('first paint + case visible');
 await p.screenshot({path:OUT+'01-landing.png'});
 // first interaction: one tap
 await p.click('.choice[data-answer=FOLD]');await p.waitForSelector('.feedback.ok');mark('first answer');
 await p.screenshot({path:OUT+'02-feedback.png'});
 assert(await p.locator('.teaser').count()===1,'teaser');
 // Learner cannot approve: direct API without desk header must be refused
 const csrf=await p.evaluate(()=>csrf);
 const refused=await p.evaluate(async c=>{const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json','X-HT-CSRF':c},body:JSON.stringify({action:'correct',request_id:crypto.randomUUID(),condition:{pot:'thin'},answer:'REVERSE',note:'x',approved:true})});return r.status},csrf);
 assert.strictEqual(refused,403,'learner correct must be 403');
 await p.click('[data-act=open-desk]');await p.waitForSelector('#c-approve');
 assert((await p.textContent('#c-preview')).includes('4 of 16'),'preview');
 await sleep(300);await p.screenshot({path:OUT+'03-nanas-desk.png'});
 await p.click('#c-approve');await p.waitForSelector('.reveal');mark('correction approved + reveal');await sleep(500);
 await p.screenshot({path:OUT+'04-reveal.png'});
 assert((await p.textContent('.reveal')).includes('4'),'reveal 4');
 // two pots
 await p.click('.choice[data-answer=REVERSE]');await p.waitForSelector('.feedback');
 await p.screenshot({path:OUT+'05-transfer-a.png'});
 await p.click('[data-act=next]');await p.waitForSelector('.choice');
 const ctxT=await p.evaluate(()=>{const m=pending();return m.purpose+'|'+m.expected});
 const exp=await p.evaluate(()=>{const m=pending();return evalRule(active(),m.context)});
 await p.click(`.choice[data-answer=${exp}]`);await p.waitForSelector('.feedback.ok');
 assert((await p.textContent('.twopots')).includes('2/2'),'two pots 2/2');mark('two pots done');
 await p.click('[data-act=tick]');await sleep(300);
 await p.screenshot({path:OUT+'06-two-pots-agent.png',fullPage:true});
 // unsupported case
 await p.click('[data-probe=rice][data-v="something else"]');
 for(const [k,v] of [['pot','thin'],['flame','high'],['batch','small']])await p.click(`[data-probe=${k}][data-v=${v}]`);
 await p.waitForSelector('.probe-out.ask');mark('abstention');
 await p.click('[data-act=gap]');await sleep(300);
 await p.locator('.probe').scrollIntoViewIfNeeded();await p.screenshot({path:OUT+'07-abstain.png'});
 // teachback
 await p.fill('#teach','Old rice needs more water, but in a thin pot on a high flame you toast it first.');
 await p.click('[data-act=teach][data-review="1"]');await sleep(300);
 // desk: question + review + gap
 await p.click('#desk-btn');await p.waitForSelector('[data-rv]');
 await p.screenshot({path:OUT+'08-desk-inbox.png'});
 await p.click('[data-rv]:first-of-type');await sleep(400);
 if(await p.locator('[data-q]').count())await p.click('[data-q][data-a=NO]');
 await p.click('.x');
 await p.click('[data-go=book]');await sleep(300);
 await p.screenshot({path:OUT+'09-notebook.png',fullPage:true});
 // reload persistence
 await p.reload();await p.waitForSelector('.tab');assert((await p.textContent('.crumb, .hero')).length>0);
 // linked desk
 await p.click('#more-btn');await p.click('#desk-btn').catch(()=>{});
 await b.close();
 console.log(JSON.stringify(T));console.log('errors',errs);
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
