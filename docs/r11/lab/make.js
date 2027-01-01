// Key-frame sketches for the HT-R11 direction lab. node docs/r11/lab/make.js  -> PNGs beside this file.
const { chromium } = require('playwright'); const path = require('path');
const V = { rice: ['new', 'old'], pot: ['thin', 'heavy'], flame: ['low', 'high'], batch: ['small', 'large'] };
const cs = []; for (const r of V.rice) for (const p of V.pot) for (const f of V.flame) for (const b of V.batch) cs.push({ r, p, f, b });
const hit = c => c.p === 'thin' && c.f === 'high';
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const page = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" width="1280" height="800" style="display:block;background:${bg}">${inner}</svg>`;
const txt = (x, y, s, size, fill, font = 'Georgia,serif', extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-family="${font}" ${extra}>${s}</text>`;

/* A — Sixteen Windows: a night apartment block; each window is a relative's kitchen in one situation. */
function A(after) {
  let o = `<rect width="1280" height="800" fill="#0e1830"/><circle cx="1130" cy="110" r="34" fill="#f1e6c8"/><rect x="60" y="60" width="800" height="740" fill="#5b2a2e"/>`;
  cs.forEach((c, i) => {
    const x = 96 + (i % 4) * 188, y = 92 + (i >> 2) * 172, h = hit(c) && after, lit = [2, 3, 10, 12].includes(i) || h;
    const wall = h ? '#d8452e' : lit ? '#f3bd57' : '#2c2338', w = c.b === 'large' ? 62 : 40, t = c.p === 'thin' ? 3 : 8, px = x + 78 - w / 2;
    o += `<rect x="${x - 6}" y="${y - 6}" width="168" height="136" fill="#3b171b"/><rect x="${x}" y="${y}" width="156" height="124" fill="${wall}"/><rect x="${x}" y="${y + 92}" width="156" height="32" fill="#00000044"/>
    <rect x="${px}" y="${y + 52}" width="${w}" height="32" rx="6" fill="${c.r === 'old' ? '#e2c37d' : '#fff6e0'}" stroke="#1c1020" stroke-width="${t}"/>`;
    for (let k = 0; k < (c.f === 'high' ? 3 : 1); k++) o += `<path d="M${x + 66 + k * 9 - (c.f === 'high' ? 0 : -9)} 0" /><ellipse cx="${x + 78 + (c.f === 'high' ? (k - 1) * 13 : 0)}" cy="${y + 92}" rx="4" ry="${c.f === 'high' ? 9 : 4}" fill="#ff8a3c"/>`;
    if (lit) o += `<circle cx="${x + 128}" cy="${y + 50}" r="11" fill="#2a1420"/><path d="M${x + 112} ${y + 92}q16 -46 32 0z" fill="#2a1420"/>`;
  });
  if (after) o += `<path d="M1010 420C900 380 880 160 560 190S 400 560 620 530" fill="none" stroke="#ffd98a" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`;
  o += txt(920, 330, after ? 'She called back.' : 'Everyone is cooking', 38, '#f6ead0') + txt(920, 376, after ? 'Four kitchens change.' : 'Nana’s rice tonight.', 38, '#f6ead0');
  o += txt(920, 430, after ? 'The other twelve keep cooking.' : 'Each window is a kitchen she never saw.', 18, '#c9bfae');
  return page('#0e1830', o);
}
/* B — Chalk and Thread: one cloth; each woven square is a situation. People sew; the agent may only chalk. */
function B(after) {
  let o = `<rect width="1280" height="800" fill="#c98a4b"/><g transform="rotate(-1.5 640 400)"><rect x="50" y="52" width="850" height="690" fill="#1b2750"/>`;
  for (let i = 0; i < 90; i++) o += `<path d="M${50 + i * 9.5} 742v${14 + R() * 12}M${50 + i * 9.5} 52v-${14 + R() * 12}" stroke="#26366b" stroke-width="3"/>`;
  cs.forEach((c, i) => {
    const x = 92 + (i % 4) * 198, y = 90 + (i >> 2) * 158, known = [2, 3, 10, 12].includes(i), red = hit(c) && after;
    o += `<rect x="${x}" y="${y}" width="186" height="146" fill="#22315f"/>`;
    for (let yy = 0; yy < 18; yy++) for (let xx = 0; xx < 23; xx++) {
      const on = red ? (Math.abs((xx % 8) - 4) + yy) % 4 < 2 : known ? (c.r === 'new' ? yy % 5 < 2 : (Math.abs((xx % 8) - 4) + Math.abs((yy % 8) - 4)) % 4 < 2) : false;
      const mot = Math.abs(xx - 11) < (c.b === 'large' ? 6 : 4) && yy > 6 && yy < 12;
      o += `<rect x="${x + xx * 8 + 1}" y="${y + yy * 8 + 1}" width="6.6" height="6.2" rx="1.5" fill="${mot ? (known || red ? '#efe3c6' : '#3c4f8a') : on ? (red ? '#cf3b2c' : c.r === 'new' ? '#efe3c6' : '#e0a22b') : (xx + yy) % 2 ? '#2a3b72' : '#202e5c'}"/>`;
    }
    if (!after && i === 9) o += `<rect x="${x + 6}" y="${y + 6}" width="174" height="134" fill="none" stroke="#f4f7f6" stroke-width="4" stroke-dasharray="26 3 9 4" opacity=".9"/>`;
  });
  if (after) o += `<path d="M1240 120C1080 90 980 150 860 160S 600 150 500 165 700 320 860 480 560 470 490 480" fill="none" stroke="#e5422f" stroke-width="5" stroke-linecap="round"/>`;
  o += `</g>` + txt(945, 300, after ? 'Her thread runs' : 'Nana Rose won’t', 38, '#141b33') + txt(945, 346, after ? 'through four squares.' : 'always be here to ask.', 32, '#141b33') + txt(945, 400, after ? 'Twelve don’t move.' : 'Sew what she would do.', 20, '#3a1f10') + txt(945, 428, after ? '' : 'The agent may only draw in chalk.', 20, '#3a1f10');
  return page('#c98a4b', o);
}
/* C — Only What Was Said: a dark room; her voice is the only light. What she never said stays dark. */
function C(after) {
  let o = `<defs><radialGradient id="g"><stop offset="0" stop-color="#ffdf9e"/><stop offset=".5" stop-color="#c77a2a" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="r"><stop offset="0" stop-color="#ff9a7a"/><stop offset=".5" stop-color="#c22f20" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="1280" height="800" fill="#07080c"/>`;
  cs.forEach((c, i) => {
    const d = 1 - (i >> 2) * .14, x = 430 + (i % 4 - 1.5) * 235 * (1.15 - (i >> 2) * .12), y = 640 - (i >> 2) * 138, red = hit(c) && after, lit = [2, 3, 10, 12].includes(i) || red, w = (c.b === 'large' ? 84 : 58) * d;
    if (lit) o += `<ellipse cx="${x}" cy="${y}" rx="${130 * d}" ry="${78 * d}" fill="url(#${red ? 'r' : 'g'})"/>`;
    o += `<rect x="${x - w / 2}" y="${y - 30 * d}" width="${w}" height="${36 * d}" rx="6" fill="${lit ? '#1d120b' : '#101219'}" stroke="${lit ? '#f8d59a' : '#1b1e29'}" stroke-width="${c.p === 'thin' ? 1.5 : 5}"/>`;
  });
  const n = 90; let p = 'M930 250'; for (let i = 0; i < n; i++) p += `L${930 + i * 3.4} ${250 + Math.sin(i * .7) * 26 * Math.sin(i / n * 3.14) * (after ? 1.4 : .5)}`;
  o += `<path d="${p}" fill="none" stroke="${after ? '#ff7a5c' : '#ffd487'}" stroke-width="2.5"/>` + txt(930, 350, after ? 'She speaks again.' : 'Her voice is the', 36, '#f3e6cd') + txt(930, 394, after ? 'Four pots glow red.' : 'only light in here.', 36, '#f3e6cd') + txt(930, 440, after ? 'The rest keep their light.' : 'What she never said stays dark.', 18, '#a99b85');
  return page('#07080c', o);
}
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  for (const [n, f] of Object.entries({ A, B, C })) for (const s of [0, 1]) { await p.setContent(`<style>body{margin:0}</style>${f(s)}`); await p.screenshot({ path: path.join(__dirname, `${n}${s ? '-after' : '-before'}.png`) }); }
  await b.close();
})();
