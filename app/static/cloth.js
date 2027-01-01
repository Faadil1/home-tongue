'use strict';
/* Home Tongue, HT-R13. Handcrafted indigo-dyed woven cloth rendered thread by thread.
   16 squares in mirrored (Gray) order so folding any condition lays its two sides exactly together.
   Visual grammar (never colour alone):
     - Burnished gold weave / diamond border: human-confirmed knowledge
     - White tailor's chalk: agent hypotheses, ranked questions, prepared square
     - Crimson mending thread: human-approved corrections & selective blast radius
     - Open frayed linen threads: unknown / unresolved / loose evidence */
const Cloth = (() => {
  const C = {
    deep: '#0f1736',
    warp: ['#1f2e66', '#1b285c', '#253572', '#17234f'],
    weft: ['#182452', '#1c295a', '#151f49', '#213068'],
    tone: ['#738cd1', '#657ec4', '#819add'],
    FOLD: ['#f3e7cb', '#e9dbba', '#f8efdc'],
    SCORE: ['#ebb238', '#dfa428', '#f5c34f'],
    REVERSE: ['#d93c2a', '#c93120', '#e84d39'],
    fire: ['#ff7d3a', '#f26522', '#ff9652'],
    bone: ['#f7eed8', '#ede0c2', '#fcf6e6']
  };
  const SP = 12, G = 3, M = 8, FR = 7.5, GRAY = [[0, 0], [0, 1], [1, 1], [1, 0]];
  let cv, cx, fx, fc, hooks = {}, dpr = 1, stage = { x: 0, y: 0, w: 1, h: 1 }, W = 48, H = 36, TW = 0, TH = 0, portrait = false;
  let hem = false, axes = [], motif = 'rice', cells = [], patches = [], vis = { c: [0, 1, 2, 3], r: [0, 1, 2, 3] }, foldAnim = null, back = false;
  let tens = null, tensT = null, tail = null, prick = null;
  let cam = { s: 3, x: 0, y: 0, rot: 0 }, camT = null, raf = 0, dirty = true, base = null, backBase = null, cache = new Map(), drag = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = n => { let s = (n * 7919 + 13) | 0; if (s <= 0) s = 17; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* ---- one physical yarn crossing with slub variation, micro-shadow, and ridge highlight ---- */
  function crossing(c, x, y, S, weft, col, r) {
    const X = x * S, Y = y * S;
    const slub = (r() - .5) * S * .08;
    c.fillStyle = col;
    if (weft) {
      const h = Math.max(1, S * .86 + slub), oy = (S - h) * .5;
      c.fillRect(X - .25, Y + oy, S + .5, h);
      // rounded top highlight along spun weft fiber
      c.fillStyle = 'rgba(255,244,218,.18)';
      c.fillRect(X, Y + oy + h * .14, S, Math.max(.7, h * .19));
      // underside cast shadow
      c.fillStyle = 'rgba(4,6,24,.34)';
      c.fillRect(X, Y + oy + h * .73, S, Math.max(.7, h * .27));
      // subtle Z-twist fiber grooves
      c.fillStyle = 'rgba(4,6,24,.12)';
      c.fillRect(X + S * .16, Y + oy + h * .12, S * .09, h * .76);
      c.fillRect(X + S * .6, Y + oy + h * .12, S * .09, h * .76);
      // tiny warm specular speck
      if (r() < .22) { c.fillStyle = 'rgba(255,248,230,.14)'; c.fillRect(X + r() * S * .7, Y + oy + h * .22, S * .18, S * .09); }
    } else {
      const w = Math.max(1, S * .80 + slub), ox = (S - w) * .5;
      c.fillRect(X + ox, Y - .25, w, S + .5);
      c.fillStyle = 'rgba(255,244,218,.14)';
      c.fillRect(X + ox + w * .15, Y, Math.max(.7, w * .18), S);
      c.fillStyle = 'rgba(4,6,24,.36)';
      c.fillRect(X + ox + w * .74, Y, Math.max(.7, w * .26), S);
      if (r() < .2) { c.fillStyle = 'rgba(255,248,230,.12)'; c.fillRect(X + ox + w * .2, Y + r() * S * .7, S * .09, S * .18); }
    }
  }

  function dyeBath(c, pw, ph, seed) {
    // Organic indigo vat pooling — subtle warm/cool density shifts so the cloth breathes
    const r = rnd(seed + 101);
    c.save();
    for (let i = 0; i < 18; i++) {
      const x = r() * pw, y = r() * ph, R = Math.min(pw, ph) * (.22 + r() * .38);
      const q = c.createRadialGradient(x, y, 0, x, y, R);
      q.addColorStop(0, r() < .52 ? 'rgba(96,128,214,.095)' : 'rgba(5,9,32,.14)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = q;
      c.fillRect(x - R, y - R, R * 2, R * 2);
    }
    c.restore();
  }

  function weave(c, w, h, S, pick, seed = 1) {
    const r = rnd(seed);
    c.fillStyle = '#0a102b';
    c.fillRect(0, 0, w * S, h * S);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = pick(x, y);
      const over = p ? !((x * 3 + y * 5) % 11 === 0) : (x + y) % 2 === 0;
      const set = p && over ? C[p] : over ? C.weft : C.warp;
      crossing(c, x, y, S, over, set[(r() * set.length) | 0], r);
    }
    dyeBath(c, w * S, h * S, seed);
  }

  /* ---- three answers, three woven patterns: never colour alone ---- */
  const PAT = {
    FOLD: (x, y) => (((x / 4) | 0) + ((y / 3) | 0)) % 2 === 0,
    SCORE: (x, y) => (Math.abs(x % 12 - 6) + Math.abs(y % 12 - 6)) % 6 < 3,
    REVERSE: (x, y) => (y + Math.abs(x % 10 - 5) * 2) % 7 < 4
  };

  /* ---- woven situation motifs ---- */
  function riceMotif(c, x, y) {
    const [rice, pot, flame, batch] = axes.map(a => c[a.k] === undefined ? null : a.v.indexOf(c[a.k]));
    const hw = batch === null ? 8 : batch ? 11 : 6, wall = pot === null ? 2 : pot ? 3 : 1, ax = Math.abs(x);
    if (y >= -5 && y <= 4 && ax <= hw) {
      if (ax > hw - wall || y > 4 - wall) return 'bone';
      if (y < -4) return null;
      return rice === null ? null : rice ? 'SCORE' : (x + y * 2 + 60) % 3 === 0 ? 'bone' : null;
    }
    if (y >= -3 && y <= -2 && ax > hw && ax <= hw + 2) return 'bone';
    if (flame !== null && y > 5) {
      const t = Math.min(Math.abs(x), Math.abs(x - 5), Math.abs(x + 5));
      if (flame ? y <= 11 && t <= (y < 7 ? 0 : y < 10 ? 1 : 2) : y > 8 && y <= 11 && t <= (y < 10 ? 0 : 1)) return 'fire';
    }
    if (y < -6 && y > -11 && ax === 3 && (y + (x > 0 ? 1 : 0)) % 4 !== 0) return 'bone';
    return null;
  }
  function plainMotif(c, x, y) {
    const q = (x < 0 ? 0 : 1) + (y < 0 ? 0 : 2), a = axes[q], v = c[a.k] === undefined ? -1 : a.v.indexOf(c[a.k]);
    if (v < 0) return null;
    const u = x < 0 ? x + 7 : x - 6, w = y < 0 ? y + 6 : y - 6, d = Math.abs(u) + Math.abs(w), m = Math.max(Math.abs(u), Math.abs(w));
    if (q === 0) return v ? (d < 5 ? 'SCORE' : null) : d === 4 || d === 3 ? 'bone' : null;
    if (q === 1) return Math.abs(w) < 4 && (v ? Math.abs(Math.abs(u) - 2) < 1 : Math.abs(u) < 2) ? (v ? 'SCORE' : 'bone') : null;
    if (q === 2) return Math.abs(w) < 4 && Math.abs(u) <= (v ? 3 - w : w + 3) / 1.5 ? (v ? 'SCORE' : 'bone') : null;
    return v ? (m === 4 || m < 2 ? 'SCORE' : null) : m < 2 ? 'bone' : null;
  }
  const motifAt = (c, x, y) => { const X = x - (W >> 1), Y = y - (H >> 1); return motif === 'rice' ? riceMotif(c, X, Y) : plainMotif(c, X, Y); };

  /* ---- powdery tailor's chalk with soft dust halo ---- */
  function chalkLine(c, pts, w = 5, a = .86, seed = 3) {
    const r = rnd(seed);
    c.save();
    // faint chalk dust bloom
    c.strokeStyle = 'rgba(245,250,248,.16)';
    c.lineWidth = w * 2.1;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
    c.stroke();
    c.fillStyle = '#f6faf8';
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, L / 1.1);
      for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) {
        const t = k / n, off = (r() - .5) * w;
        if (r() < .18) continue;
        c.globalAlpha = a * (.32 + r() * .68);
        const s = .8 + r() * 1.9;
        c.fillRect(x0 + (x1 - x0) * t + off + (r() - .5), y0 + (y1 - y0) * t + (r() - .5) * w, s, s);
      }
    }
    c.restore();
  }
  const arc = (x, y, rx, ry, a0 = 0, a1 = 6.35, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });

  function chalkScene(c, ctx, w, h) {
    const x = w / 2, y = h / 2, u = Math.min(w, h) / 36;
    if (motif === 'rice') {
      const [rice, pot, flame, batch] = axes.map(a => a.v.indexOf(ctx[a.k])), hw = (batch ? 12.5 : 7.5) * u, t = y - 5.5 * u, b = y + 5 * u, th = pot ? 2.6 * u : 0;
      const body = k => [[x - hw + k, t], [x - hw + k, b - k - 2 * u], [x - hw + k + 2 * u, b - k], [x + hw - k - 2 * u, b - k], [x + hw - k, b - k - 2 * u], [x + hw - k, t]];
      chalkLine(c, body(0), 6, .95);
      if (pot) { chalkLine(c, body(th), 5, .9, 5); for (let k = 1; k < 8; k++) chalkLine(c, [[x - hw + k * hw / 4, b - th], [x - hw + k * hw / 4 - u, b]], 3, .55, k); }
      chalkLine(c, [[x - hw - 3 * u, t + 1.5 * u], [x - hw, t + 1.5 * u]], 7);
      chalkLine(c, [[x + hw, t + 1.5 * u], [x + hw + 3 * u, t + 1.5 * u]], 7);
      const r = rnd(9), top = t + 2.6 * u;
      chalkLine(c, [[x - hw + th + u, top], [x + hw - th - u, top]], 3, .7, 8);
      for (let k = 0; k < (batch ? 46 : 24); k++) {
        const gx = x + (r() - .5) * 2 * (hw - th - 1.6 * u), gy = top + u + r() * (b - th - top - 2.2 * u), q = r() * 3;
        rice ? chalkLine(c, [[gx, gy], [gx + Math.cos(q) * 1.5 * u, gy + Math.sin(q) * .8 * u]], 4, .9, k) : chalkLine(c, [[gx, gy], [gx + .6 * u, gy]], 2.5, .6, k);
      }
      for (const d of [-5, 0, 5]) {
        const f = (flame ? 6.5 : 2.4) * u, X = x + d * u, B = b + (flame ? 8 : 5.6) * u;
        chalkLine(c, [[X - 1.7 * u, B], [X - 1.5 * u, B - f * .5], [X + .2 * u, B - f], [X + 1.6 * u, B - f * .45], [X + 1.5 * u, B]], 4, .9, d + 9);
      }
      for (const d of [-3.5, 3.5]) chalkLine(c, arc(x + d * u, t - 4 * u, 1.1 * u, 2.6 * u, 1.6, 4.7, 12), 3, .5, d + 20);
    } else {
      axes.forEach((a, i) => {
        const v = a.v.indexOf(ctx[a.k]), X = x + (i % 2 ? 1 : -1) * w * .2, Y = y + (i > 1 ? 1 : -1) * h * .2, s = 4.6 * u;
        if (i === 0) { const d = k => [[X, Y - k], [X + k, Y], [X, Y + k], [X - k, Y], [X, Y - k]]; chalkLine(c, d(s), 5); if (v) chalkLine(c, d(s * .5), 9); }
        if (i === 1) (v ? [-2, 2] : [0]).forEach(k => chalkLine(c, [[X + k * u, Y - s], [X + k * u, Y + s]], 8));
        if (i === 2) { const k = v ? -1 : 1; chalkLine(c, [[X - s, Y + s * .7 * k], [X, Y - s * .8 * k], [X + s, Y + s * .7 * k], [X - s, Y + s * .7 * k]], 6); }
        if (i === 3) { chalkLine(c, arc(X, Y, v ? s : s * .35, v ? s : s * .35), 6); if (v) chalkLine(c, arc(X, Y, 3, 3), 6); }
      });
    }
  }

  /* ---- woven square sprites ---- */
  function sprite(sp) {
    const k = JSON.stringify(sp) + W + motif + axes.map(a => a.v).join();
    if (cache.has(k)) return cache.get(k);
    const c = mk(W * SP, H * SP), g = c.getContext('2d'), seed = (sp.i || 0) + 2;
    if (sp.layer === 'chalk') {
      weave(g, W, H, SP, () => null, seed);
      chalkScene(g, sp.ctx, W * SP, H * SP);
      chalkLine(g, [[14, 14], [W * SP - 14, 13], [W * SP - 13, H * SP - 14], [14, H * SP - 13], [14, 14]], 5, .78, 31);
    } else {
      weave(g, W, H, SP, (x, y) => {
        const ax = Math.abs(x - W / 2 + .5), ay = Math.abs(y - H / 2 + .5), m = motifAt(sp.ctx, x, y);
        if (sp.layer === 'plain') return m ? 'tone' : null;
        if (m) return m;
        if (ax < 14 && ay < 12.5) return null;
        if (ax < 15 && ay < 13.5) return sp.ans;
        return PAT[sp.ans](x, y) ? sp.ans : null;
      }, seed);
    }
    if (cache.size > 90) cache.delete(cache.keys().next().value);
    cache.set(k, c); return c;
  }

  /* ---- hand-knotted twisted fringe (used on BOTH front and back!) ---- */
  function drawFringe(g, w, h, S, seed = 5) {
    const r = rnd(seed);
    for (const top of [1, 0]) {
      for (let x = 0.4; x < w; x += 1.55) {
        const jitter = (r() - .5) * .6;
        const px = (x + jitter) * S;
        const y0 = top ? FR * S : (h + FR) * S;
        const len = (FR - 1.1 - r() * 2.1) * S * (top ? -1 : 1);
        const bow = (r() - .5) * S * 2.4;
        const col = ['#273a7d', '#1c2a5e', '#e7d7b4', '#d8a641'][r() < .11 ? 2 : r() < .04 ? 3 : (r() * 2) | 0];
        // knot bead at cloth edge
        g.fillStyle = 'rgba(6,8,28,.45)';
        g.beginPath(); g.arc(px + .6, y0 + (top ? -1 : 1) * S * .3 + .8, S * .38, 0, 7); g.fill();
        g.fillStyle = col;
        g.beginPath(); g.arc(px, y0 + (top ? -1 : 1) * S * .3, S * .36, 0, 7); g.fill();
        // twisted strand shadow + yarn
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(24,10,4,.32)';
        g.lineWidth = S * .5;
        g.beginPath(); g.moveTo(px + .8, y0); g.quadraticCurveTo(px + bow + .8, y0 + len * .55, px + bow * .35 + .8, y0 + len); g.stroke();
        g.strokeStyle = col;
        g.lineWidth = S * .46;
        g.beginPath(); g.moveTo(px, y0); g.quadraticCurveTo(px + bow, y0 + len * .55, px + bow * .35, y0 + len); g.stroke();
      }
    }
  }

  function applyDirectionalLight(o, pw, ph) {
    // Soft warm afternoon lamp glow from top-left + deep valley falloff bottom-right
    const q = o.createLinearGradient(0, 0, pw, ph);
    q.addColorStop(0, 'rgba(255,232,190,.14)');
    q.addColorStop(0.45, 'rgba(255,232,190,.02)');
    q.addColorStop(1, 'rgba(4,7,26,.22)');
    o.fillStyle = q;
    o.fillRect(0, 0, pw, ph);
  }

  function buildBase() {
    const S = 8, w = TW, h = TH;
    base = mk(w * S, (h + FR * 2) * S);
    const g = base.getContext('2d'), off = mk(w * S, h * S), o = off.getContext('2d');
    weave(o, w, h, S, (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y), t = e === y || e === h - 1 - y ? x : y;
      if (e === 1) return 'bone';
      if (e === 2 && t % 2) return 'REVERSE';
      if (e >= 3 && e <= 6) return Math.abs(t % 8 - 4) + (e - 3) < 4 ? 'SCORE' : null;
      if (e === 7) return 'bone';
      return null;
    }, 77);
    // Soft organic fold memory creases
    for (let k = 1; k < 4; k++) for (const v of [0, 1]) {
      const p = (v ? crease(k, H) : crease(k, W)) * S;
      const gr = v ? o.createLinearGradient(0, p - 10, 0, p + 12) : o.createLinearGradient(p - 10, 0, p + 12, 0);
      gr.addColorStop(0, 'rgba(255,246,225,0)');
      gr.addColorStop(.38, 'rgba(255,246,225,.13)');
      gr.addColorStop(.52, 'rgba(4,7,26,.34)');
      gr.addColorStop(1, 'rgba(4,7,26,0)');
      o.fillStyle = gr;
      v ? o.fillRect(0, p - 10, w * S, 22) : o.fillRect(p - 10, 0, 22, h * S);
    }
    // Delicate selvage stitched edge on left & right borders
    for (const side of [0, 1]) {
      const sx = side ? (w - .5) * S : .5 * S;
      o.strokeStyle = 'rgba(247,238,216,.28)';
      o.lineWidth = S * .28;
      o.setLineDash([S * 1.1, S * .9]);
      o.beginPath(); o.moveTo(sx, S); o.lineTo(sx, (h - 1) * S); o.stroke();
      o.setLineDash([]);
    }
    applyDirectionalLight(o, w * S, h * S);
    g.drawImage(off, 0, FR * S);
    drawFringe(g, w, h, S, 5);

    // Back of the cloth KEEPS its fringe, selvage, and indigo vat texture for material continuity!
    backBase = mk(w * S, (h + FR * 2) * S);
    const qb = backBase.getContext('2d'), boff = mk(w * S, h * S), q = boff.getContext('2d');
    weave(q, w, h, S, (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y);
      return e === 1 ? 'tone' : e === 2 && (x + y) % 3 === 0 ? 'bone' : null;
    }, 78);
    // Faint reversed fold creases on back
    for (let k = 1; k < 4; k++) for (const v of [0, 1]) {
      const p = (v ? crease(k, H) : crease(k, W)) * S;
      const gr = v ? q.createLinearGradient(0, p - 8, 0, p + 8) : q.createLinearGradient(p - 8, 0, p + 8, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(.45, 'rgba(255,244,220,.09)');
      gr.addColorStop(.55, 'rgba(4,7,26,.28)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = gr;
      v ? q.fillRect(0, p - 8, w * S, 16) : q.fillRect(p - 8, 0, 16, h * S);
    }
    applyDirectionalLight(q, w * S, h * S);
    qb.drawImage(boff, 0, FR * S);
    drawFringe(qb, w, h, S, 19);
  }

  const crease = (k, n) => M + G / 2 + k * (n + G);
  const cellX = c => M + G + c * (W + G), cellY = r => M + G + r * (H + G);
  const rc = i => { const b = [i >> 3 & 1, i >> 2 & 1, i >> 1 & 1, i & 1]; return { r: GRAY.findIndex(g => g[0] === b[0] && g[1] === b[1]), c: GRAY.findIndex(g => g[0] === b[2] && g[1] === b[3]) }; };
  const at = (r, c) => GRAY[r][0] * 8 + GRAY[r][1] * 4 + GRAY[c][0] * 2 + GRAY[c][1];

  /* ---- tactile hand stitches with needle-puncture dimples, cast shadows, and thread sheen ---- */
  function running(g, w, h, loose, seed) {
    const r = rnd(seed + 40), e = w * .03 + 8;
    const per = [[e, e, 1, 0, w - 2 * e], [w - e, e, 0, 1, h - 2 * e], [w - e, h - e, -1, 0, w - 2 * e], [e, h - e, 0, -1, h - 2 * e]];
    const lw = Math.max(5.5, w / 72);
    g.lineCap = 'round';
    for (const [x, y, dx, dy, L] of per) {
      const n = Math.round(L / (w / 14)), st = L / n;
      for (let k = 0; k < n; k++) {
        if (loose && r() < .36) continue;
        const a = (r() - .5) * (loose ? 1.05 : .08);
        const X = x + dx * st * (k + .5) + (loose ? (r() - .5) * 14 : (r() - .5) * 2);
        const Y = y + dy * st * (k + .5) + (loose ? (r() - .5) * 14 : (r() - .5) * 2);
        const ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a), q = st * .31;
        const x1 = X - ux * q, y1 = Y - uy * q, x2 = X + ux * q, y2 = Y + uy * q;
        // needle puncture dimples
        g.fillStyle = 'rgba(4,6,22,.65)';
        g.beginPath(); g.arc(x1, y1, lw * .42, 0, 7); g.arc(x2, y2, lw * .42, 0, 7); g.fill();
        // drop shadow
        g.strokeStyle = 'rgba(4,6,26,.58)'; g.lineWidth = lw + 1;
        g.beginPath(); g.moveTo(x1 + 2, y1 + 4); g.lineTo(x2 + 2, y2 + 4); g.stroke();
        // main thread
        g.strokeStyle = loose ? '#dfeadc' : '#c6f4df'; g.lineWidth = lw;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        // specular crown
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = lw * .32;
        g.beginPath(); g.moveTo(x1 - .5, y1 - 1); g.lineTo(x2 - .5, y2 - 1); g.stroke();
      }
    }
    if (loose) {
      for (const [x, y, s] of [[w * .8, h - e, 1], [w - e, h * .3, .8]]) {
        for (const [col, o, lw2] of [['rgba(4,6,26,.52)', 4, lw], ['#dfeadc', 0, lw], ['rgba(255,255,255,.4)', -1, lw * .3]]) {
          g.strokeStyle = col; g.lineWidth = lw2;
          g.beginPath(); g.moveTo(x + o, y + o);
          g.bezierCurveTo(x + 48 * s + o, y + 18 + o, x - 48 * s + o, y + 52 * s + o, x + 16 * s + o, y + 72 * s + o);
          g.bezierCurveTo(x + 48 * s + o, y + 84 * s + o, x + 38 * s + o, y + 32 * s + o, x + 4 + o, y + 48 * s + o);
          g.stroke();
        }
      }
    }
  }

  /* three stitches per square. Slack until somebody pulls: t = 0 loops, t = 1 tight */
  function crosses(g, x, y, w, h, t) {
    const q = Math.min(w, h) * .16, lw = Math.max(.9, w / 42), sl = (1 - t) * q * 1.15;
    g.lineCap = 'round';
    for (let k = -1; k < 2; k++) {
      const X = x + w / 2 + k * q * 2.55, Y = y + h / 2, ax = X - q * .8, ay = Y + q * 1.48, bx = X + q * .8, by = Y - q * 1.48;
      g.fillStyle = 'rgba(3,5,20,.75)'; g.beginPath(); g.arc(ax, ay, lw * .8, 0, 7); g.arc(bx, by, lw * .8, 0, 7); g.fill();
      for (const [o, col, l] of [[lw * .5, 'rgba(4,6,26,.55)', lw * 1.1], [0, '#f0422e', lw], [-lw * .15, '#ffa08f', lw * .3]]) {
        g.strokeStyle = col; g.lineWidth = l; g.beginPath(); g.moveTo(ax + o, ay + o);
        g.bezierCurveTo(ax + sl * 1.5 + o, ay - q * .5 + sl * .7 + o, bx + sl * 1.3 + o, by + q * .9 + sl + o, bx + o, by + o); g.stroke();
      }
    }
  }
  /* the one thread, running on from square to square and out to the needle */
  function drawRun(g, now) {
    const on = cells.filter(c => c.cross); if (!on.length || tens === null || folded().length) return;
    const pts = on.map(c => { const q = rc(c.i); return { r: q.r, c: q.c, x: cellX(q.c) + W / 2, y: cellY(q.r) + H / 2 }; }).sort((a, b) => a.r - b.r || (a.r % 2 ? b.c - a.c : a.c - b.c)), q = Math.min(W, H) * .16, loose = 1 - tens;
    const P = pts.flatMap((p, n) => { const back = n && pts[n - 1].r === p.r && pts[n - 1].c > p.c, L = [p.x - q * 3.35, p.y + q * 1.48], R = [p.x + q * 3.35, p.y - q * 1.48]; return back ? [R, L] : [L, R]; });
    if (tail) P.push(tail);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [o, col, l] of [[1.1, 'rgba(3,5,20,.5)', 1.5], [0, '#e6422e', 1.15], [-.2, 'rgba(255,190,175,.8)', .32]]) {
      g.strokeStyle = col; g.lineWidth = l; g.beginPath();
      for (let k = 1; k < P.length; k += 2) { if (!P[k + 1]) break; const [x0, y0] = P[k], [x1, y1] = P[k + 1], d = Math.hypot(x1 - x0, y1 - y0), sag = loose * Math.min(34, d * .36) + 1, sway = loose * 2 * Math.sin(now / 420 + k); g.moveTo(x0 + o, y0 + o); g.bezierCurveTo(x0 + (x1 - x0) * .2 + sag * .8 + sway + o, y0 + (y1 - y0) * .25 + sag + o, x0 + (x1 - x0) * .75 - sag * .5 + sway + o, y0 + (y1 - y0) * .8 + sag + o, x1 + o, y1 + o); }
      g.stroke();
    }
    g.restore();
  }
  /* what the thread doesn't reach goes quiet as it tightens */
  function hush(g) {
    if (!tens || folded().length || !cells.some(c => c.cross || c.lit)) return;
    g.fillStyle = `rgba(7,9,26,${.62 * tens})`;
    for (const c of cells) if (!c.cross && !c.lit) { const q = rc(c.i); g.fillRect(cellX(q.c) - .5, cellY(q.r) - .5, W + 1, H + 1); }
    g.save(); g.globalCompositeOperation = 'lighter'; for (const c of cells) if (c.cross || c.lit) { const q = rc(c.i); g.fillStyle = `rgba(90,40,16,${.3 * tens})`; g.fillRect(cellX(q.c), cellY(q.r), W, H); } g.restore();
  }

  function overlay(kind, i, extra) {
    const k = 'o' + kind + (kind === 'ticks' ? extra : i) + W;
    if (cache.has(k)) return cache.get(k);
    const c = mk(W * SP, H * SP), g = c.getContext('2d'), w = c.width, h = c.height;
    if (kind === 'ok' || kind === 'loose') running(g, w, h, kind === 'loose', i);
    if (kind === 'plan') {
      chalkLine(g, [[22, 54], [22, 22], [58, 22]], 6, .88, i);
      chalkLine(g, [[w - 58, h - 22], [w - 22, h - 22], [w - 22, h - 54]], 6, .88, i);
    }
    if (kind === 'trace' || kind === 'doubt' || kind === 'maybe') {
      const d = kind !== 'trace', e = w * .07;
      g.lineCap = 'round';
      for (const [o, col] of d ? [[4, 'rgba(5,8,28,.55)'], [0, kind === 'maybe' ? '#f6f3ec' : '#f0422e']] : [[0, 'rgba(235,70,50,.72)']]) {
        g.strokeStyle = col; g.lineWidth = d ? 9 : 6;
        g.setLineDash(d ? [34, 26] : [12, 14]);
        g.beginPath(); g.rect(e + o, e + o, w - 2 * e, h - 2 * e); g.stroke();
      }
      g.setLineDash([]);
    }
    if (kind === 'ask') {
      chalkLine(g, arc(w / 2, h / 2, w * .44, h * .45, -.4, 6.2), 7, .95, 4);
      g.fillStyle = 'rgba(12,18,46,.82)'; g.beginPath(); g.arc(w * .84, h * .2, 54, 0, 7); g.fill();
      chalkLine(g, [...arc(w * .84, h * .17, 22, 22, -3.1, 1.2, 16), [w * .84 + 2, h * .17 + 42]], 7, 1, 6);
      chalkLine(g, [[w * .84 + 1, h * .17 + 56], [w * .84 + 4, h * .17 + 58]], 9, 1, 7);
    }
    if (kind === 'ticks') {
      const n = extra;
      if (n) { g.fillStyle = 'rgba(12,18,46,.76)'; g.beginPath(); g.roundRect(w / 2 - 22 - n * 17, h - 94, 44 + n * 34, 72, 16); g.fill(); }
      for (let j = 0; j < n; j++) chalkLine(g, [[w / 2 + (j - (n - 1) / 2) * 34 + 5, h - 80], [w / 2 + (j - (n - 1) / 2) * 34 - 5, h - 34]], 6, 1, j);
    }
    cache.set(k, c); return c;
  }

  /* ---- drawing ---- */
  const bounds = v => {
    const c0 = v.c[0], c1 = v.c[v.c.length - 1], r0 = v.r[0], r1 = v.r[v.r.length - 1];
    return { x0: c0 ? crease(c0, W) : 0, x1: c1 < 3 ? crease(c1 + 1, W) : TW, y0: r0 ? crease(r0, H) : -FR, y1: r1 < 3 ? crease(r1 + 1, H) : TH + FR };
  };

  function drawCell(g, c, now) {
    const { r, c: col } = rc(c.i), x = cellX(col), y = cellY(r);
    let sp = { layer: c.layer, ans: c.ans, ctx: c.ctx, i: c.i };
    const draw = (s, a = 1) => { g.globalAlpha = a; g.drawImage(s, x, y, W, H); g.globalAlpha = 1; };
    const partial = folded().length > 0;
    if (partial) { const ctx = {}; axes.forEach((a, k) => { if (!folded().includes(k)) ctx[a.k] = c.ctx[a.k]; }); sp = { layer: 'plain', ctx, i: c.i }; }
    if (c.anim) {
      const a = c.anim, t = Math.min(1, Math.max(0, (now - a.t0) / a.dur)), p = a.kind === 'slip' ? (t < .55 ? t / .55 * .42 : (1 - t) / .45 * .42) : t;
      draw(sprite(a.from));
      const rows = p * H, full = rows | 0, part = rows - full, L = full % 2 === 0, S = SP, spN = sprite(a.to);
      if (full) g.drawImage(spN, 0, 0, W * S, full * S, x, y, W, full);
      if (full < H && p > 0) {
        const w = Math.max(.01, part * W), sx = L ? 0 : W - w;
        g.drawImage(spN, sx * S, full * S, w * S, S, x + sx, y + full, w, 1);
        if (t < 1) needle(g, x + (L ? w : W - w), y + full + .5, a.col, L ? 1 : -1);
      }
      if (a.sash0) draw(overlay(a.sash0, c.i), 1 - t);
      if (t >= 1) { c.layer = a.to.layer; c.ans = a.to.ans; const done = a.done; c.anim = null; done(); }
      return;
    }
    draw(sprite(sp));
    if (partial) { if (c.cross) crosses(g, x, y, W, H, 1); return; }
    if (c.doubt) draw(overlay(c.doubt, 0)); else if (c.trace) draw(overlay('trace', 0));
    if (c.cross) crosses(g, x, y, W, H, tens ?? 1);
    if (c.sash) draw(overlay(c.sash, c.i));
    if (c.plan) draw(overlay('plan', c.i));
    if (c.ask) draw(overlay('ask', c.i));
    if (c.ticks) draw(overlay('ticks', 0, c.ticks));
    if (c.dim) { g.fillStyle = 'rgba(10,16,44,.58)'; g.fillRect(x, y, W, H); }
    if (c.hot) { g.strokeStyle = '#fff5df'; g.lineWidth = 1.2; g.strokeRect(x - .9, y - .9, W + 1.8, H + 1.8); }
  }

  function needle(g, x, y, col, dir) {
    const k = 3.2 / cam.s * Math.max(1, cam.s / 5);
    g.save(); g.lineCap = 'round';
    // trailing thread shadow + yarn
    g.strokeStyle = 'rgba(6,8,28,.35)'; g.lineWidth = 1.05;
    g.beginPath(); g.moveTo(x + .6, y + 1); g.bezierCurveTo(x - dir * 5.5, y - 13, x + 22.5, y - 29, x + 34.5, y - 69); g.stroke();
    g.strokeStyle = col; g.lineWidth = .85;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - dir * 6, y - 14, x + 22, y - 30, x + 34, y - 70); g.stroke();
    // polished steel needle
    g.translate(x, y); g.rotate(dir > 0 ? .35 : Math.PI - .35);
    g.strokeStyle = 'rgba(8,10,34,.45)'; g.lineWidth = 1.2 * k;
    g.beginPath(); g.moveTo(1, 1.2); g.lineTo(13.5 * k, 1.2); g.stroke();
    g.strokeStyle = '#dde3ec'; g.lineWidth = 1.05 * k;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(13.5 * k, 0); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = .45 * k;
    g.beginPath(); g.moveTo(1, -.25); g.lineTo(11 * k, -.25); g.stroke();
    g.restore();
  }

  function drawFoldedStack(g, b, n) {
    // Soft rounded layered cloth thickness (no harsh cardstock corners)
    const layers = Math.min(4, 2 ** n - 1);
    for (let k = layers; k > 0; k--) {
      const o = k * 1.15;
      g.save();
      g.fillStyle = k % 2 ? '#293a78' : '#11193b';
      g.shadowColor = 'rgba(18,8,2,.28)';
      g.shadowBlur = 4 * dpr;
      g.shadowOffsetX = 1.5 * dpr;
      g.shadowOffsetY = 2 * dpr;
      g.beginPath();
      g.roundRect(b.x0 + o, Math.max(0, b.y0) + o, b.x1 - b.x0, Math.min(TH, b.y1) - Math.max(0, b.y0), 2.4);
      g.fill();
      g.restore();
    }
    // subtle curved ridge light along left/top folded edge
    g.save();
    const edge = g.createLinearGradient(b.x0, 0, b.x0 + 5, 0);
    edge.addColorStop(0, 'rgba(255,244,218,.2)');
    edge.addColorStop(1, 'rgba(255,244,218,0)');
    g.fillStyle = edge;
    g.fillRect(b.x0, Math.max(0, b.y0), 5, Math.min(TH, b.y1) - Math.max(0, b.y0));
    g.restore();
  }

  function drawFlat(g, now) {
    const b = bounds(vis), S = 8, n = folded().length;
    // Soft contact shadow directly under cloth
    g.save();
    g.shadowColor = 'rgba(42,16,4,.52)';
    g.shadowBlur = 30 * dpr;
    g.shadowOffsetX = 9 * dpr;
    g.shadowOffsetY = 17 * dpr;
    g.fillStyle = C.deep;
    g.beginPath();
    g.roundRect(b.x0 + .5, Math.max(0, b.y0) + .5, b.x1 - b.x0 - 1, Math.min(TH, b.y1) - Math.max(0, b.y0) - 1, n ? 2.2 : 1.2);
    g.fill();
    g.restore();

    if (n && !foldAnim) drawFoldedStack(g, b, n);

    g.drawImage(base, b.x0 * S, (b.y0 + FR) * S, (b.x1 - b.x0) * S, (b.y1 - b.y0) * S, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);

    // Approved teach-back runs cleanly along the inner hem
    if (hem && !n) {
      g.save(); g.lineWidth = 1.15; g.lineCap = 'round';
      for (const [o, col] of [[.55, 'rgba(4,6,26,.6)'], [0, '#c2f3dc']]) {
        g.strokeStyle = col; g.setLineDash([3.4, 2.6]);
        g.strokeRect(8.6 + o, 8.6 + o, TW - 17.2, TH - 17.2);
      }
      g.restore();
    }
    for (const r of vis.r) for (const c of vis.c) { const k = cells[at(r, c)]; if (k) drawCell(g, k, now); }
    hush(g); drawRun(g, now);
  }

  function drawPatches(g) {
    patches.forEach((p, n) => {
      const b = patchBox(n), k = 'p' + !!p.answer + n + ':' + (p.label || '') + ':' + !!p.playable + ':' + !!p.historical + ':' + !!p.patch_attempts?.some(a=>a.supported);
      let s = cache.get(k);
      if (!s) {
        s = mk(b.w * SP, b.h * SP);
        const q = s.getContext('2d'), w = s.width, h = s.height;
        if (p.answer) {
          q.save(); weave(q, Math.ceil(b.w), Math.ceil(b.h), SP, () => 'bone', 200 + n); q.restore();
          q.lineCap = 'round'; q.lineWidth = 7; q.strokeStyle = '#cf3424';
          for (let i = 10; i < w; i += 26) { q.beginPath(); q.moveTo(i, 4); q.lineTo(i, 30); q.moveTo(i, h - 4); q.lineTo(i, h - 30); q.stroke(); }
          for (let i = 10; i < h; i += 26) { q.beginPath(); q.moveTo(4, i); q.lineTo(30, i); q.moveTo(w - 4, i); q.lineTo(w - 30, i); q.stroke(); }
        } else {
          chalkLine(q, [[16, 18], [w - 18, 14], [w - 14, h - 18], [18, h - 14], [16, 18]], 8, 1, n + 2);
          chalkLine(q, [...arc(w / 2, h * .38, 38, 36, -3.1, 1.2, 18), [w / 2 + 2, h * .62]], 9, 1, 12);
          chalkLine(q, [[w / 2, h * .74], [w / 2 + 5, h * .75]], 12, 1, 13);
        }
        if (p.answer) {
          patchName(q, p.label, w, h);
          if (p.patch_attempts?.some(a => a.supported)) { q.setLineDash([]); q.strokeStyle = '#e9b23b'; q.lineWidth = 26; q.strokeRect(13, 13, w - 26, h - 26); }
        }
        if (p.historical) chalkLine(q, [[w * .12, h * .18], [w * .88, h * .82]], 12, 1, 5);
        cache.set(k, s);
      }
      if (!p.answer) return g.drawImage(s, b.x, b.y, b.w, b.h);
      const t = sewing?.n === n ? Math.min(1, (performance.now() - sewing.t0) / sewing.dur) : 1, lift = 1 - ease(Math.min(1, t / .35)), seam = ease(Math.max(0, (t - .3) / .7));
      g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2); g.scale(1 + lift * .45, 1 + lift * .45); g.rotate(lift * .12);
      g.shadowColor = 'rgba(42,16,4,.55)'; g.shadowBlur = (14 + lift * 40) * dpr; g.shadowOffsetY = (6 + lift * 22) * dpr;
      g.drawImage(s, -b.w / 2, -b.h / 2, b.w, b.h);
      if (t < 1 && t > .3) { // the red thread going round it, and the needle at its head
        const P = [[-b.w / 2, -b.h / 2], [b.w / 2, -b.h / 2], [b.w / 2, b.h / 2], [-b.w / 2, b.h / 2], [-b.w / 2, -b.h / 2]], L = 2 * (b.w + b.h);
        let left = seam * L, head = P[0]; g.shadowColor = 'transparent'; g.strokeStyle = '#e6422e'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(...P[0]);
        for (let i = 1; i < 5 && left > 0; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], l = Math.hypot(x1 - x0, y1 - y0), f = Math.min(1, left / l); head = [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]; g.lineTo(...head); left -= l; }
        g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(...head, 2.6, 0, 7); g.fill();
      }
      g.restore();
    });
  }
  const patchBox = n => {
    const k = Math.max(2, patches.length), a = patches[n]?.answer;
    if (portrait) { const w = Math.min(84, (TW - 4) / k - 4); return { x: n * (w + 4) + 2, y: a ? TH - 3 : TH + FR + 3, w, h: a ? 44 : 32 }; }
    const h = Math.min(54, TH / k - 4); return { x: a ? TW - 4 : TW + 5, y: n * (h + 5) + 3, w: a ? 72 : 46, h: a ? h : Math.min(38, h) };
  };
  /* the condition she never covered, written on the patch in the hand of the card */
  function patchName(q, text, w, h) {
    const words = String(text || '').split(/\s+/), lines = []; let size = Math.min(132, h * .34);
    q.font = `${size}px Hand, cursive`;
    for (const t of words) { const l = lines.length && lines[lines.length - 1] + ' ' + t; if (l && q.measureText(l).width < w * .78) lines[lines.length - 1] = l; else lines.push(t); }
    const shown = lines.slice(0, 2), widest = Math.max(...shown.map(l => q.measureText(l).width));
    if (widest > w * .8) size *= w * .8 / widest;
    q.font = `${size}px Hand, cursive`; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillStyle = 'rgba(248,238,214,.93)'; const H2 = size * 1.08 * shown.length + size * .3; q.fillRect(w * .07, h / 2 - H2 / 2, w * .86, H2);
    q.fillStyle = '#1c295a'; shown.forEach((l, i) => q.fillText(l, w / 2, h / 2 + (i - (shown.length - 1) / 2) * size * 1.02));
  }
  let sewing = null;

  function drawBack(g) {
    // Full cloth back WITH matching top & bottom knotted fringe!
    g.save();
    g.shadowColor = 'rgba(42,16,4,.52)';
    g.shadowBlur = 30 * dpr;
    g.shadowOffsetX = 9 * dpr;
    g.shadowOffsetY = 17 * dpr;
    g.fillStyle = C.deep;
    g.fillRect(0, 0, TW, TH);
    g.restore();
    g.drawImage(backBase, 0, -FR, TW, TH + FR * 2);

    // Subtle reversed square borders & carried-through back threads
    for (const c of cells) {
      const q = rc(c.i), x = TW - cellX(q.c) - W, y = cellY(q.r), r = rnd(c.i + 90);
      const col = c.know ? C[c.know][0] : '#657ec6';
      g.strokeStyle = 'rgba(255,244,218,.08)';
      g.lineWidth = .5;
      g.strokeRect(x, y, W, H);
      g.lineCap = 'round';
      for (let k = 0; k < 16; k++) {
        const X = x + 3 + r() * (W - 14), Y = y + 3 + r() * (H - 8), L = 4 + r() * 11;
        g.strokeStyle = col;
        g.globalAlpha = c.dim ? .16 : .84;
        g.lineWidth = .85;
        g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X + L * .35, Y - 2.6 + r() * 5.2, X + L * .7, Y - 2.6 + r() * 5.2, X + L, Y + (r() - .5) * 6); g.stroke();
      }
      g.globalAlpha = 1;
      if (c.know === 'REVERSE' && !c.dim) {
        // Real tied crimson knot with shadow & tucked tails
        const X = x + W / 2, Y = y + H / 2;
        for (const [o, k, lw] of [[.9, 'rgba(4,6,26,.6)', 1.2], [0, '#f0422e', 1.15], [-.4, '#ff9887', .35]]) {
          g.strokeStyle = k; g.lineWidth = lw;
          g.beginPath(); g.moveTo(X + 2 + o, Y + 1 + o); g.quadraticCurveTo(X + 9 + o, Y + 3 + o, X + 8 + o, Y + 11 + o);
          g.moveTo(X - 2 + o, Y + 1 + o); g.quadraticCurveTo(X - 6 + o, Y + 6 + o, X - 11 + o, Y + 5 + o); g.stroke();
          g.fillStyle = k;
          g.beginPath(); g.ellipse(X + o, Y + o, 3.6, 2.9, .4, 0, 7); g.fill();
        }
      }
    }
  }

  function frame(now) {
    raf = 0; let more = false;
    if (camT) {
      const t = Math.min(1, (now - camT.t0) / camT.dur), e = ease(t);
      for (const k of ['s', 'x', 'y', 'rot']) cam[k] = camT.a[k] + (camT.b[k] - camT.a[k]) * e;
      more = true;
      if (t >= 1) { const d = camT.done; camT = null; d(); hooks.moved?.(); }
    }
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, cv.width, cv.height);
    const X = stage.x + stage.w / 2, Y = stage.y + stage.h / 2;
    const apply = g => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(X, Y); g.rotate(cam.rot); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.y); };
    apply(cx); cx.imageSmoothingQuality = 'high';
    if (back) drawBack(cx);
    else if (foldAnim) {
      const f = foldAnim, t = Math.min(1, (now - f.t0) / f.dur), e = f.hint ? Math.sin(Math.PI * t) ** 2 * .2 : ease(f.open ? 1 - t : t), th = e * Math.PI;
      const full = bounds(f.wide), keep = bounds(f.narrow);
      if (!f.img) { f.img = mk(cv.width, cv.height); const g = f.img.getContext('2d'); apply(g); const v = vis; vis = f.wide; drawFlat(g, now); vis = v; }
      const px = x => (X + (x - cam.x) * cam.s) * dpr, py = y => (Y + (y - cam.y) * cam.s) * dpr;
      cx.setTransform(1, 0, 0, 1, 0, 0);
      const pad = 40 * dpr;
      const kx0 = f.v ? 0 : keep.x0 === full.x0 ? px(full.x0) - pad : px(keep.x0);
      const kx1 = f.v ? cv.width : keep.x1 === full.x1 ? px(full.x1) + pad : px(keep.x1);
      const ky0 = f.v ? (keep.y0 === full.y0 ? py(full.y0) - pad : py(keep.y0)) : 0;
      const ky1 = f.v ? (keep.y1 === full.y1 ? py(full.y1) + pad : py(keep.y1)) : cv.height;
      const cos = Math.cos(th), sin = Math.sin(th);
      const wing = (hinge, far) => {
        const L = Math.abs(far - hinge), dir = Math.sign(far - hinge), N = 28;
        if (!L || cos <= 0) return;
        for (let i = N - 1; i >= 0; i--) {
          const a = i / N, src = hinge + dir * L * (dir > 0 ? a : (i + 1) / N), w = L / N + 1, dst = hinge + dir * L * cos * (dir > 0 ? a : (i + 1) / N), sq = 1 - sin * (a + .5 / N) * .18;
          cx.save();
          if (f.v) {
            const cxm = px((full.x0 + full.x1) / 2);
            cx.translate(cxm, 0); cx.scale(sq, 1); cx.translate(-cxm, 0);
            cx.drawImage(f.img, 0, src, cv.width, w, 0, dst, cv.width, Math.max(1, w * cos));
            cx.fillStyle = `rgba(8,12,36,${sin * .48 * (a + .3)})`;
            cx.fillRect(px(full.x0), dst, px(full.x1) - px(full.x0), Math.max(1, w * cos));
          } else {
            const cym = py((Math.max(0, full.y0) + Math.min(TH, full.y1)) / 2);
            cx.translate(0, cym); cx.scale(1, sq); cx.translate(0, -cym);
            cx.drawImage(f.img, src, 0, w, cv.height, dst, 0, Math.max(1, w * cos), cv.height);
            cx.fillStyle = `rgba(8,12,36,${sin * .48 * (a + .3)})`;
            cx.fillRect(dst, py(Math.max(0, full.y0)), Math.max(1, w * cos), py(Math.min(TH, full.y1)) - py(Math.max(0, full.y0)));
          }
          cx.restore();
        }
      };
      if (f.v) { wing(py(keep.y0), py(full.y0)); wing(py(keep.y1), py(full.y1)); } else { wing(px(keep.x0), px(full.x0)); wing(px(keep.x1), px(full.x1)); }
      cx.drawImage(f.img, kx0, ky0, kx1 - kx0, ky1 - ky0, kx0, ky0, kx1 - kx0, ky1 - ky0);
      more = true;
      if (t >= 1) { const d = f.done; foldAnim = null; d(); dirty = true; }
    } else { drawFlat(cx, now); drawPatches(cx); }
    if (cells.some(c => c.anim)) more = true;
    if (sewing) { if (now - sewing.t0 >= sewing.dur) { sewing = null; dirty = true; } else more = true; }
    if (tensT) { const t = Math.min(1, (now - tensT.t0) / tensT.dur); tens = tensT.a + (tensT.b - tensT.a) * ease(t); more = true; tensT.each?.(tens); if (t >= 1) { const d = tensT; tensT = null; if (d.end) tens = null; d.done(); dirty = true; } }
    else if (tens !== null && tens < .98 && !reduce.matches && cells.some(c => c.cross)) more = true;

    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.clearRect(0, 0, innerWidth, innerHeight);
    if (drag) {
      more = drag.auto || more;
      const { x0, y0, x, y, col } = drag, sag = Math.min(90, Math.hypot(x - x0, y - y0) * .25) + 10;
      fc.lineCap = 'round';
      for (const [o, c, w] of [[4, 'rgba(36,12,4,.32)', 5], [0, col, 4], [-.8, 'rgba(255,255,255,.45)', 1.2]]) {
        fc.strokeStyle = c; fc.lineWidth = w;
        fc.beginPath(); fc.moveTo(x0 + o, y0 + o); fc.quadraticCurveTo((x0 + x) / 2 + o, Math.max(y0, y) + sag + o, x + o, y + o); fc.stroke();
      }
      const a = Math.atan2(y - y0 - sag, x - x0);
      fc.save(); fc.translate(x, y); fc.rotate(a);
      fc.strokeStyle = '#8b94a5'; fc.lineWidth = 5; fc.beginPath(); fc.moveTo(0, 0); fc.lineTo(44, 0); fc.stroke();
      fc.strokeStyle = '#fff'; fc.lineWidth = 2; fc.beginPath(); fc.moveTo(2, -1); fc.lineTo(40, -1); fc.stroke();
      fc.restore();
    }
    if (prick) { more = true; if (drawPrick(now)) { const d = prick.done; prick = null; d(); dirty = true; } }
    if (more || dirty) { dirty = false; if (more) kick(); }
  }

  /* the needle goes down through every layer that is really there, and comes back up once */
  function steel(x, y, a, from, to, L, k) {
    fc.save(); fc.translate(x, y); fc.rotate(a); const A = from * L, B = to * L; if (B - A < 1) { fc.restore(); return; }
    fc.lineCap = 'round'; const q = fc.createLinearGradient(0, -5 * k, 0, 5 * k); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#cfd6e2'); q.addColorStop(1, '#5d6579');
    fc.fillStyle = q; fc.beginPath(); fc.moveTo(A, -Math.min(5, 1 + A * .06) * k); fc.lineTo(B, -4.6 * k); fc.quadraticCurveTo(B + 7 * k, 0, B, 4.6 * k); fc.lineTo(A, Math.min(5, 1 + A * .06) * k); fc.closePath(); fc.fill();
    if (B > L * .9) { fc.fillStyle = '#2a1206'; fc.beginPath(); fc.ellipse(L * .93, 0, 12 * k, 1.7 * k, 0, 0, 7); fc.fill(); }
    fc.restore();
  }
  function drawPrick(now) {
    const p = prick, c = cells[p.i], q = rc(c.i), S = cam.s, px = x => stage.x + stage.w / 2 + (x - cam.x) * S, py = y => stage.y + stage.h / 2 + (y - cam.y) * S, u = Math.min(W, H) * .16;
    const ex = px(cellX(q.c) + W / 2 - u * .8), ey = py(cellY(q.r) + H / 2 + u * 1.48), ox = px(cellX(q.c) + W / 2 + u * .8), oy = py(cellY(q.r) + H / 2 - u * 1.48), k = Math.max(.7, Math.min(1.9, S / 7)), L = Math.min(330, stage.h * .6), a = -1.12;
    const t = now - p.t0, T1 = 620, T2 = p.n * 300, T3 = 760, yarn = (x0, y0, x1, y1, sag) => { for (const [o, col, l] of [[3 * k, 'rgba(3,5,20,.45)', 6 * k], [0, '#e6422e', 5 * k], [-k, 'rgba(255,190,175,.8)', 1.4 * k]]) { fc.strokeStyle = col; fc.lineWidth = l; fc.beginPath(); fc.moveTo(x0 + o, y0 + o); fc.quadraticCurveTo((x0 + x1) / 2 + o, (y0 + y1) / 2 + sag + o, x1 + o, y1 + o); fc.stroke(); } };
    fc.lineCap = 'round'; const eye = (x, y, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
    if (t < T1 + T2) {
      const air = t < T1 ? (1 - ease(t / T1)) * L * .9 : 0, deep = t < T1 ? 0 : (t - T1) / T2, n = deep ? Math.min(p.n, Math.floor(deep * p.n) + 1) : 0, f = deep * p.n % 1, d = n ? Math.min(.94, (n - 1 + Math.min(1, f * 1.8)) / p.n * .94) : 0, [tx, ty] = eye(ex, ey, air), [hx, hy] = eye(tx, ty, L * (.93 - d));
      fc.fillStyle = `rgba(3,5,20,${.3 * (1 - air / L)})`; fc.beginPath(); fc.ellipse(ex + 5, ey + 7, 20 * k, 7 * k, .3, 0, 7); fc.fill();
      yarn(hx, hy, stage.x + stage.w * .82, stage.y - 40, 90); steel(tx, ty, a, 0, 1 - d, L, k);
      if (n) { if (p.at !== n) { p.at = n; p.each?.(n); } fc.font = `${Math.round(30 * Math.min(1.3, k))}px Caprasimo, serif`; fc.textAlign = 'right'; const s = `${n} ${n === 1 ? 'layer' : 'layers'}`; fc.strokeStyle = 'rgba(8,11,30,.9)'; fc.lineWidth = 8; fc.lineJoin = 'round'; fc.strokeText(s, ex - 20 * k, ey + 12 * k); fc.fillStyle = '#fbf2de'; fc.fillText(s, ex - 20 * k, ey + 12 * k); }
      return false;
    }
    const e = ease(Math.min(1, (t - T1 - T2) / T3)), out = e * L * 1.5, [hx, hy] = eye(ox, oy, out);
    yarn(ex, ey, ox, oy, 0); if (e > .02) { yarn(ox, oy, ...eye(ox, oy, Math.max(0, out - L)), 0); steel(...eye(ox, oy, Math.max(0, out - L)), a, Math.max(0, 1 - out / L), 1, L, k); }
    return e >= 1;
  }

  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); }, redraw = () => { dirty = true; kick(); };
  const folded = () => {
    const o = [];
    if (vis.r.length === 2 ? vis.r[0] === 0 : vis.r.length === 1) o.push(0);
    if (vis.r.length === 1 || vis.r.length === 2 && vis.r[0] === 1) o.push(1);
    if (vis.c.length === 2 ? vis.c[0] === 0 : vis.c.length === 1) o.push(2);
    if (vis.c.length === 1 || vis.c.length === 2 && vis.c[0] === 1) o.push(3);
    return o;
  };
  const strips = (a, b) => a && b ? [1] : a ? [0, 1] : b ? [1, 2] : [0, 1, 2, 3];
  const visFor = s => ({ r: strips(s.includes(0), s.includes(1)), c: strips(s.includes(2), s.includes(3)) });

  /* evening: one lamp over the table, the room falling away from it */
  function light(el) {
    const w = el.width = 480, h = el.height = 300, g = el.getContext('2d'), q = g.createRadialGradient(w * .36, h * .36, 20, w * .42, h * .46, w * .68);
    q.addColorStop(0, '#fff6e4'); q.addColorStop(.42, '#f6d9b2'); q.addColorStop(.72, '#9a6b4b'); q.addColorStop(1, '#43271c'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  }

  /* a kitchen table, drawn plank by plank; the things around its edge are out of focus because they are drawn very small */
  function plaster(c) {
    const w = c.width = innerWidth, h = c.height = innerHeight, g = c.getContext('2d'), r = rnd(11), n = Math.max(3, Math.round(h / 190)), ph = h / n;
    for (let i = 0; i < n; i++) {
      const y = i * ph, base = ['#5a331c', '#613820', '#532e19', '#5d351d'][i % 4]; g.fillStyle = base; g.fillRect(0, y, w, ph + 1);
      g.save(); g.beginPath(); g.rect(0, y, w, ph); g.clip();
      const kx = r() * w, ky = y + ph * (.3 + r() * .4), kr = 10 + r() * 14, knot = r() < .6;
      for (let k = 0; k < ph * .75; k++) {
        const Y = y + r() * ph, dark = r() < .62; g.strokeStyle = dark ? `rgba(28,11,4,${.08 + r() * .22})` : `rgba(214,142,84,${.04 + r() * .1})`; g.lineWidth = .6 + r() * 1.8; g.beginPath();
        for (let x = -20; x <= w + 40; x += 46) { const d = knot ? Math.exp(-((x - kx) ** 2) / (kr * kr * 22)) * Math.sign(Y - ky || 1) * kr * 1.15 * Math.exp(-Math.abs(Y - ky) / (kr * 2.6)) : 0, yy = Y + d + Math.sin(x * .004 + i * 9) * 5 + Math.sin(x * .013 + Y) * 1.2; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke();
      }
      if (knot) { const q = g.createRadialGradient(kx, ky, 1, kx, ky, kr); q.addColorStop(0, 'rgba(20,7,2,.85)'); q.addColorStop(.7, 'rgba(48,20,8,.6)'); q.addColorStop(1, 'rgba(48,20,8,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(kx, ky, kr * 1.5, kr * .8, 0, 0, 7); g.fill(); }
      g.restore(); g.fillStyle = 'rgba(14,5,1,.72)'; g.fillRect(0, y, w, 2.5); g.fillStyle = 'rgba(236,166,104,.16)'; g.fillRect(0, y + 2.5, w, 1.5);
    }
    const q = g.createRadialGradient(w * .38, h * .4, 40, w * .42, h * .45, Math.max(w, h) * .62); q.addColorStop(0, 'rgba(255,176,92,.42)'); q.addColorStop(.5, 'rgba(232,128,58,.14)'); q.addColorStop(1, 'rgba(12,4,2,.42)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    const K = 14, t = mk(w / K, h / K), o = t.getContext('2d'), W2 = w / K, H2 = h / K, R = Math.min(W2, H2); // props, thumbnail-sized
    const disc = (x, y, rx, col, ry = rx) => { o.fillStyle = col; o.beginPath(); o.ellipse(x, y, rx, ry, 0, 0, 7); o.fill(); };
    disc(W2 * .01 + 1, H2 * 1.06 + 1.5, R * .2, 'rgba(10,3,0,.55)'); disc(0, H2 * 1.06, R * .19, '#a3937c'); disc(0, H2 * 1.06, R * .165, '#3c4c68'); disc(0, H2 * 1.06, R * .145, '#cdbf9f'); // a bowl of rice
    disc(W2 * .99 + 1, -H2 * .02 + 2, R * .36, 'rgba(10,3,0,.6)'); disc(W2 * .99, -H2 * .02, R * .35, '#2c2f38'); disc(W2 * .99, -H2 * .02, R * .31, '#16181f'); o.strokeStyle = 'rgba(255,214,160,.5)'; o.lineWidth = .7; o.beginPath(); o.arc(W2 * .99, -H2 * .02, R * .34, 1.9, 2.9); o.stroke(); // the thin pot
    g.imageSmoothingQuality = 'high'; g.filter = 'blur(7px)'; g.drawImage(t, 0, 0, w, h); g.filter = 'none';
  }

  return {
    init(canvas, fxCanvas, h) { cv = canvas; fx = fxCanvas; cx = cv.getContext('2d'); fc = fx.getContext('2d'); hooks = h; },
    light, plaster, rc, at, reduce,
    layout(rect, isPortrait) {
      dpr = Math.min(2, devicePixelRatio || 1); const ox = stage.x + stage.w / 2, oy = stage.y + stage.h / 2; stage = rect;
      if (base && !reduce.matches) { const dx = (stage.x + stage.w / 2 - ox) / cam.s, dy = (stage.y + stage.h / 2 - oy) / cam.s; cam = { ...cam, x: cam.x + dx, y: cam.y + dy }; } // the frame moved, the cloth didn't: the next look() carries it over
      for (const c of [cv, fx]) { const a = Math.round(innerWidth * dpr), b = Math.round(innerHeight * dpr); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } }
      if (foldAnim) foldAnim.img = null;
      const w = isPortrait ? 36 : 48, hh = isPortrait ? 40 : 36;
      if (w !== W || !base || portrait !== isPortrait) {
        W = w; H = hh; portrait = isPortrait;
        TW = 2 * M + 5 * G + 4 * W; TH = 2 * M + 5 * G + 4 * H;
        cache.clear(); buildBase();
      }
      redraw();
    },
    model(m) {
      const k = m.axes.map(a => a.k + a.v).join();
      axes = m.axes;
      if (motif !== m.motif || this._k !== k) { cache.clear(); this._k = k; }
      motif = m.motif;
      cells = m.cells.map((c, i) => ({ ...c, i, anim: cells[i]?.anim || null }));
      for (const k2 of [...cache.keys()]) if (k2[0] === 'p') cache.delete(k2);
      patches = m.patches || []; hem = !!m.hem; redraw();
      if (patches.length) document.fonts?.load('40px Hand').then(() => { for (const k2 of [...cache.keys()]) if (k2[0] === 'p') cache.delete(k2); redraw(); });
    },
    cell: i => cells[i],
    sewPatch(n) { if (reduce.matches) return redraw(); sewing = { n, t0: performance.now(), dur: 2200 }; kick(); },
    update(i, p) { Object.assign(cells[i], p); redraw(); },
    get folds() { return folded(); },
    reps: () => vis.r.flatMap(r => vis.c.map(c => at(r, c))),
    setFolds(s) { if (foldAnim?.hint) foldAnim = null; tens = null; tensT?.done(); tensT = null; tail = null; if (prick) { const d = prick.done; prick = null; d(); } vis = visFor(s); redraw(); },
    fold(s, dur = 900) {
      if (foldAnim?.hint) foldAnim = null;
      const from = vis, to = visFor(s), open = to.r.length * to.c.length > from.r.length * from.c.length, v = to.r.length !== from.r.length;
      if (from.r.length * from.c.length === to.r.length * to.c.length) return Promise.resolve();
      if (reduce.matches) { vis = to; redraw(); return Promise.resolve(); }
      return new Promise(done => {
        foldAnim = { t0: performance.now(), dur, wide: open ? to : from, narrow: open ? from : to, open, v, done: () => { vis = to; done(); } };
        if (open) vis = to;
        kick();
      });
    },
    sew(i, to, o = {}) {
      const c = cells[i];
      return new Promise(done => {
        const spec = { layer: to.layer, ans: to.ans, ctx: c.ctx, i };
        if (reduce.matches) { if (o.kind !== 'slip') Object.assign(c, { layer: to.layer, ans: to.ans }); redraw(); return done(); }
        c.anim = { from: { layer: c.layer, ans: c.ans, ctx: c.ctx, i }, to: spec, kind: o.kind, sash0: o.sash0, col: C[to.ans]?.[0] || '#fff', dur: o.dur || 1300, t0: performance.now(), done: () => { done(); } };
        if (o.kind === 'slip') { const keep = { layer: c.layer, ans: c.ans }; const d = c.anim.done; c.anim.done = () => { Object.assign(c, keep); d(); }; }
        kick();
      });
    },
    look(where, dur = 1000) {
      let b, rot = 0, fill = .95;
      if (where === 'all' || where === 'back') {
        b = { x0: 0, y0: -FR, x1: TW, y1: TH + FR };
        if (where === 'all') { rot = folded().length ? 0 : -.014; patches.forEach((_, n) => { const p = patchBox(n); b.x1 = Math.max(b.x1, p.x + p.w); b.y1 = Math.max(b.y1, p.y + p.h); }); }
      } else if (where === 'packet' || where.folds) { const v = where.folds ? visFor(where.folds) : vis, n = v.r.length * v.c.length; b = bounds(v); fill = n < 16 ? .9 : .95; rot = n < 16 ? -.01 : 0; }
      else if (where.patch !== undefined) { const p = patchBox(where.patch); b = { x0: p.x - 60, x1: p.x + p.w + 8, y0: p.y - 30, y1: p.y + p.h + 20 }; }
      else { const q = rc(where.cell); b = { x0: cellX(q.c), x1: cellX(q.c) + W, y0: cellY(q.r), y1: cellY(q.r) + H }; fill = where.fill || (portrait ? .72 : .84); }
      const s = Math.min(stage.w * fill / (b.x1 - b.x0), stage.h * fill / (b.y1 - b.y0), 17);
      const B = { s, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, rot };
      if (!dur || reduce.matches) { cam = B; const was = camT; camT = null; redraw(); was?.done(); hooks.moved?.(); return Promise.resolve(); }
      return new Promise(done => { camT?.done(); camT = { a: { ...cam }, b: B, t0: performance.now(), dur, done }; kick(); });
    },
    /* an edge lifts and settles: this cloth folds here */
    hint(s) {
      if (foldAnim || reduce.matches || camT) return; const to = visFor(s); if (to.r.length * to.c.length >= vis.r.length * vis.c.length) return;
      foldAnim = { t0: performance.now(), dur: 1300, wide: vis, narrow: to, v: to.r.length !== vis.r.length, hint: true, done() { } }; kick();
    },
    endHint() { if (foldAnim?.hint) { foldAnim = null; redraw(); } },
    pierce(i, n, each) { if (reduce.matches) return Promise.resolve(); return new Promise(done => { prick = { i, n, each, done, t0: performance.now(), at: 0 }; kick(); }); },
    /* 0 slack, 1 tight, null no thread in hand. `to` is where the thread leaves the cloth, in screen pixels */
    tension(v, to) { const was = tensT; tensT = null; was?.done(); tens = v; if (to) tail = [(to.x - stage.x - stage.w / 2) / cam.s + cam.x, (to.y - stage.y - stage.h / 2) / cam.s + cam.y]; else if (to === null) tail = null; redraw(); },
    draw(to, dur, each, end) { if (reduce.matches || tens === null) { tens = end ? null : to; redraw(); return Promise.resolve(); } return new Promise(done => { const was = tensT; tensT = { a: tens, b: to, t0: performance.now(), dur, each, end, done }; was?.done(); kick(); }); },
    get tens() { return tens; },
    turn(b) { back = b; redraw(); },
    isBack: () => back,
    thread(d) { drag = d; kick(); },
    colour: a => C[a]?.[0] || '#f6faf8',
    geo() {
      const o = { s: cam.s, rot: cam.rot, ox: stage.x + stage.w / 2, oy: stage.y + stage.h / 2, b: bounds(vis), cells: [], patches: patches.map((_, n) => patchBox(n)) };
      for (const r of vis.r) for (const c of vis.c) o.cells.push({ i: at(r, c), x: cellX(c), y: cellY(r), w: W, h: H });
      o.cam = cam; o.colX = k => cellX(k); o.rowY = k => cellY(k); o.W = W; o.H = H; o.vis = vis; return o;
    },
    spool(canvas, ans) {
      const g = canvas.getContext('2d'); canvas.width = 128; canvas.height = 128;
      const cols = C[ans];
      if (!cols) {
        chalkLine(g, [...arc(64, 46, 24, 24, -3.1, 1.2, 18), [66, 84]], 8, 1, 2);
        chalkLine(g, [[64, 104], [68, 105]], 11, 1, 3); return;
      }
      const r = rnd(ans.length);
      g.fillStyle = '#57280f'; g.beginPath(); g.roundRect(18, 100, 92, 16, 6); g.roundRect(18, 12, 92, 16, 6); g.fill();
      g.fillStyle = '#925226'; g.fillRect(22, 14, 84, 5); g.fillRect(22, 102, 84, 5);
      for (let y = 28; y < 100; y += 5) {
        g.fillStyle = cols[(r() * cols.length) | 0];
        g.beginPath(); g.roundRect(26 + r() * 2, y, 76, 5.4, 2.5); g.fill();
        g.fillStyle = 'rgba(20,8,0,.22)'; g.fillRect(28, y + 4, 72, 1.4);
      }
      const q = g.createLinearGradient(26, 0, 102, 0);
      q.addColorStop(0, 'rgba(20,6,0,.42)'); q.addColorStop(.35, 'rgba(255,248,232,.18)'); q.addColorStop(1, 'rgba(20,6,0,.46)');
      g.fillStyle = q; g.fillRect(26, 28, 76, 72);
      g.save(); g.globalAlpha = .88;
      for (let y = 0; y < 12; y++) for (let x = 0; x < 15; x++) if (!PAT[ans](x, y)) { g.fillStyle = 'rgba(18,27,61,.5)'; g.fillRect(27 + x * 5, 34 + y * 5, 5, 5); }
      g.restore();
    },
    redraw
  };
})();

