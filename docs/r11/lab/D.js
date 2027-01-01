// Rough key frames: The Pleated Apron. Example answers are illustrative, not approved knowledge.
const fs=require('fs'),path=require('path');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'))}
const INK='#1f2747',BG='#ecd5c8',WHITE='#fff7e8',GOLD='#f3b32f',RED='#ff6a4d';
const gray=i=>i^(i>>1); // reflected order: folding ANY condition lays its two sides on each other
const rad=d=>d*Math.PI/180;
function P(c,r,a){return [c.x+r*Math.cos(rad(a)),c.y+r*Math.sin(rad(a))]}
const f=p=>p.map(v=>v.toFixed(1)).join(' ');
function gore(c,r0,r1,a0,a1,fill,extra=''){const m=(a0+a1)/2;
 return `<path d="M${f(P(c,r0,a0))} L${f(P(c,r1,a0))} Q${f(P(c,r1+(r1-r0)*.05,m))} ${f(P(c,r1,a1))} L${f(P(c,r0,a1))}Z" fill="${fill}" ${extra}/>`}
function arc(c,r,a0,a1,at){return `<path d="M${f(P(c,r,a0))} A${r} ${r} 0 0 1 ${f(P(c,r,a1))}" fill="none" ${at}/>`}
function bands(c,R,a0,a1,g,k=1){let s='';const pad=(a1-a0)*.08;const A=a0+pad,B=a1-pad;
 // hem weave, outside in: rice, batch, pot, flame. Each band has two weaves.
 const col='#a9c3e6';
 [3,2,1,0].forEach((b,n)=>{const r=R-(14+n*17)*k,on=g>>b&1;
  const at=[on?`stroke-width="${7*k}" stroke-dasharray="${2*k} ${5*k}"`:`stroke-width="${2*k}"`,
   on?`stroke-width="${10*k}" stroke-linecap="round" stroke-dasharray=".1 ${14*k}"`:`stroke-width="${4*k}" stroke-linecap="round" stroke-dasharray=".1 ${8*k}"`,
   on?`stroke-width="${1.5*k}"`:`stroke-width="${10*k}"`][n];
  if(n<3){s+=arc(c,r,A,B,`stroke="${col}" ${at}`)}
  else{const N=6;let p='';for(let i=0;i<=N;i++)p+=(i?'L':'M')+f(P(c,r+(i%2?1:-1)*(on?8:1.5)*k,A+(B-A)*i/N));s+=`<path d="${p}" fill="none" stroke="${col}" stroke-width="${2*k}"/>`}
 });return s}
function motif(x,y,a,t,k=1){const o=`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})" fill="none" stroke-linecap="round" stroke-width="5">`;
 if(t==='straight')return o+`<path stroke="${WHITE}" d="M0-44V-28M0-16V0M0 12V28M0 40V52"/></g>`;
 if(t==='soak')return o+`<path stroke="${GOLD}" d="M-16-36q16 18 32 0M-16-10q16 18 32 0M-16 16q16 18 32 0M-16 42q16 18 32 0"/></g>`;
 if(t==='toast')return o+`<path stroke="${RED}" stroke-width="6.5" d="M-17-46L17-16M17-46L-17-16M-17-12L17 18M17-12L-17 18M-17 22L17 52M17 22L-17 52"/></g>`;
 return ''}
const T=(x,y,s,t,o='')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${INK}" ${o}>${t}</text>`;
function needle(x,y,a,k=1){return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0L-5-100Q0-124 5-100Z" fill="#f7f7f4" stroke="${INK}" stroke-width="2"/><path d="M0-112V-98" stroke="${INK}" stroke-width="3"/></g>`}
function frame(after){
 const c={x:640,y:-10},R=595,r0=170,S=25,E=155,w=(E-S)/16;let s='',loose='',hit=[];
 s+=`<rect width="1280" height="800" fill="${BG}"/><path d="M0 96Q640 62 1280 96" stroke="${INK}" stroke-width="3" fill="none"/>`;
 s+=`<g transform="translate(14 18)" opacity=".16">`;for(let i=0;i<16;i++)s+=gore(c,r0,R,S+i*w,S+(i+1)*w,INK);s+='</g>';
 for(let i=0;i<16;i++){const a0=S+i*w,a1=a0+w,g=gray(i),m=(a0+a1)/2;
  const thin=g>>1&1,high=g&1,old=g>>3&1,big=g>>2&1,isHit=thin&&high;
  const bare=old&&big&&!thin&&!high;
  const act=bare?'':after&&isHit?'toast':old?'soak':'straight';
  s+=gore(c,r0,R,a0,a1,i%2?'#2c4a8c':'#35569c');
  s+=gore(c,r0,R,a0,a0+w*.16,'#213a72');
  s+=bands(c,R,a0,a1,g);
  const [x,y]=P(c,R-205,m);s+=motif(x,y,m-90,act);
  // learner's own running stitch beside hers
  if(!bare&&i%5!==4){const q0=P(c,R-265,m),q1=P(c,R-365,m);
   if(after&&isHit){loose+=`<path d="M${f(q1)}q-26 24 2 44q34 16 6 38q-20 14 4 30" fill="none" stroke="#a7e0c0" stroke-width="3" stroke-linecap="round"/>`}
   else s+=`<path d="M${f(q1)}L${f(q0)}" stroke="#a7e0c0" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>`}
  if(isHit)hit.push([x,y]);
  if(bare){s+=`<circle cx="${x}" cy="${y}" r="11" fill="#fff" stroke="${INK}" stroke-width="2.5"/><path d="M${x} ${y}l16 30" stroke="#fff" stroke-width="3"/>`;s.bare=1;frame.b=[x,y]}
  if(bare)frame.b=[x,y];
 }
 s+=loose;
 // waistband and the four ties (pull = fold that condition away)
 s+=arc(c,r0-12,S-3,E+3,`stroke="${INK}" stroke-width="46"`)+arc(c,r0-12,S-2,E+2,`stroke="${RED}" stroke-width="34"`);
 [['rice','new / old',14,58,150],['pot','heavy / thin',14,0,250],['flame','low / high',0,0,0],['batch','small / large',0,0,0]].forEach((t,n)=>{
  const right=n>1,x=right?1266:14,y=150+(n%2)*92,folded=after&&0;
  const kx=right?x-128:x+128;
  s+=`<path d="M${right?800:480} ${60+(n%2)*22}Q${right?960:320} ${y-60} ${kx} ${y-6}" stroke="${INK}" stroke-width="9" fill="none"/><path d="M${right?800:480} ${60+(n%2)*22}Q${right?960:320} ${y-60} ${kx} ${y-6}" stroke="${RED}" stroke-width="5" fill="none"/><circle cx="${kx}" cy="${y-6}" r="9" fill="${RED}" stroke="${INK}" stroke-width="2"/>`;
  const an=right?'text-anchor="end"':'';s+=T(x,y-4,25,t[0],an+' font-weight="700"')+T(x,y+18,17,t[1],an)});
 if(!after){
  s+=T(28,694,38,'Her apron, opened out.','font-weight="700"')+T(28,728,20,'Each pleat is a way the day can go.')+T(28,754,20,'Each stitch is what she does then.');
  const [x,y]=frame.b;
  s+=`<path d="M${x+14} ${y+30}Q${x+60} 640 ${920} 676" stroke="${INK}" stroke-width="2" fill="none"/>`;
  s+=T(930,682,22,'A bare pleat. She never said.','font-weight="700"')+T(930,710,19,'Pinned as the next thing to ask her.');
 }else{
  // folded packet: rice + batch tucked away => 4 gores, 4 layers; needle through one
  const k={x:158,y:478},q0=50,q1=250;s+=`<g>`;
  for(let L=3;L>=0;L--)for(let i=0;i<4;i++){const kk={x:k.x+L*7,y:k.y+L*7},a0=56+i*17;s+=gore(kk,q0,q1,a0,a0+17,L?['','#5d7ab8','#7f98cb','#a3b6dc'][L]:(i%2?'#2c4a8c':'#35569c'),`stroke="${INK}" stroke-width="1"`);if(!L)s+=bands(kk,q1,a0,a0+17,gray(i),.75)}
  const hp=P(k,148,56+2.5*17);s+=motif(hp[0],hp[1],8,'toast',.66);
  s+=arc(k,q0-4,52,128,`stroke="${INK}" stroke-width="24"`)+arc(k,q0-4,53,127,`stroke="${RED}" stroke-width="16"`);
  s+='</g>';
  s+=`<path d="M${hp[0]} ${hp[1]+32}C${hp[0]-90} 700 ${hp[0]-130} 600 36 530" stroke="${RED}" stroke-width="3.5" fill="none"/>`+needle(32,630,-4,.8);
  s+=T(330,706,34,'One stitch, through four layers.','font-weight="700"')+T(330,738,20,'Rice and batch folded away: they don’t matter here. Thin pot, high flame: toast first.')+T(330,766,20,'Opened again, it shows in four pleats. Her thread never entered the other twelve.');
  const [hx,hy]=hit[0];s+=`<path d="M1060 604Q1085 520 ${P(c,R+4,S+2.5*w).map(v=>v.toFixed(0)).join(' ')}" stroke="${INK}" stroke-width="2" fill="none"/>`+T(1262,626,19,'Your own stitch came loose here.','text-anchor="end" font-weight="700"')+T(1262,650,18,'Worth another try.','text-anchor="end"');
 }
 // thread key
 const ky=after?0:0;if(!after){[['straight','straight in'],['soak','soak first'],['toast','toast first']].forEach((t,n)=>{const x=470+n*145;s+=`<rect x="${x-18}" y="722" width="36" height="54" rx="4" fill="#2c4a8c"/>`+motif(x,748,0,t[0],.42)+T(x+26,755,18,t[1])})}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" font-family="Georgia,serif">${s}</svg>`}
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:800}});
for(const [n,a] of [['before',0],['after',1]]){await p.setContent(`<body style="margin:0">${frame(a)}`);await p.screenshot({path:path.join(__dirname,`D-${n}.png`)})}await b.close()})();
