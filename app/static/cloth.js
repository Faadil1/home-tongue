'use strict';
/* Home Tongue, HT-R11. The cloth: a procedural textile drawn thread by thread. No image assets.
   16 squares in mirrored (Gray) order, so folding any condition lays its two sides exactly on each other. */
const Cloth = (() => {
  const C = { deep: '#141d40', warp: ['#22316a', '#1e2b5f', '#26376f'], weft: ['#1a2654', '#1d2a5b', '#182350'], tone: ['#6c84cc', '#627ac2', '#7890d6'],
    FOLD: ['#f0e4c9', '#e8dabb', '#f5ecd6'], SCORE: ['#e9a92a', '#e09e1f', '#f0b53a'], REVERSE: ['#d8412f', '#cb3728', '#e24c38'], fire: ['#ff7b3d', '#f56b2c', '#ff8a4c'], bone: ['#f5ecd6', '#eee2c6', '#fbf4e2'] };
  const SP = 12, G = 3, M = 8, FR = 7, GRAY = [[0, 0], [0, 1], [1, 1], [1, 0]];
  let cv, cx, fx, fc, hooks = {}, dpr = 1, stage = { x: 0, y: 0, w: 1, h: 1 }, W = 48, H = 36, TW = 0, TH = 0, portrait = false;
  let hem = false, axes = [], motif = 'rice', cells = [], patches = [], vis = { c: [0, 1, 2, 3], r: [0, 1, 2, 3] }, foldAnim = null, back = false, knots = [], flat = null;
  let cam = { s: 3, x: 0, y: 0, rot: 0 }, camT = null, raf = 0, dirty = true, base = null, backBase = null, cache = new Map(), drag = null, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = n => { let s = n * 7919 + 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* ---- one crossing of one thread over another ---- */
  function crossing(c, x, y, S, weft, col) {
    const X = x * S, Y = y * S;
    c.fillStyle = col;
    if (weft) {
      c.fillRect(X - .2, Y + S * .07, S + .4, S * .86);
      c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(X, Y + S * .16, S, S * .17);
      c.fillStyle = 'rgba(6,8,30,.27)'; c.fillRect(X, Y + S * .7, S, S * .23);
      c.fillStyle = 'rgba(6,8,30,.10)'; c.fillRect(X + S * .18, Y + S * .1, S * .09, S * .8); c.fillRect(X + S * .62, Y + S * .1, S * .09, S * .8);
    } else {
      c.fillRect(X + S * .1, Y - .2, S * .8, S + .4);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(X + S * .2, Y, S * .16, S);
      c.fillStyle = 'rgba(6,8,30,.32)'; c.fillRect(X + S * .7, Y, S * .2, S);
    }
  }
  function weave(c, w, h, S, pick, seed = 1) {
    const r = rnd(seed); c.fillStyle = '#0e1533'; c.fillRect(0, 0, w * S, h * S);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = pick(x, y), over = p ? !((x * 3 + y * 5) % 11 === 0) : (x + y) % 2 === 0, set = p && over ? C[p] : over ? C.weft : C.warp;
      crossing(c, x, y, S, over, set[(r() * 3) | 0]);
    }
  }
  /* ---- three answers, three patterns: never colour alone ---- */
  const PAT = {
    FOLD: (x, y) => (((x / 4) | 0) + ((y / 3) | 0)) % 2 === 0,
    SCORE: (x, y) => (Math.abs(x % 12 - 6) + Math.abs(y % 12 - 6)) % 6 < 3,
    REVERSE: (x, y) => (y + Math.abs(x % 10 - 5) * 2) % 7 < 4
  };
  /* ---- the situation as a woven picture; an undefined condition simply is not drawn ---- */
  function riceMotif(c, x, y) {
    const [rice, pot, flame, batch] = axes.map(a => c[a.k] === undefined ? null : a.v.indexOf(c[a.k]));
    const hw = batch === null ? 8 : batch ? 11 : 6, wall = pot === null ? 2 : pot ? 3 : 1, ax = Math.abs(x);
    if (y >= -5 && y <= 4 && ax <= hw) { if (ax > hw - wall || y > 4 - wall) return 'bone'; if (y < -4) return null; return rice === null ? null : rice ? 'SCORE' : (x + y * 2 + 60) % 3 === 0 ? 'bone' : null; }
    if (y >= -3 && y <= -2 && ax > hw && ax <= hw + 2) return 'bone';
    if (flame !== null && y > 5) { const t = Math.min(Math.abs(x), Math.abs(x - 5), Math.abs(x + 5)); if (flame ? y <= 11 && t <= (y < 7 ? 0 : y < 10 ? 1 : 2) : y > 8 && y <= 11 && t <= (y < 10 ? 0 : 1)) return 'fire'; }
    if (y < -6 && y > -11 && (ax === 3) && (y + (x > 0 ? 1 : 0)) % 4 !== 0) return 'bone';
    return null;
  }
  function plainMotif(c, x, y) { // domain-neutral marks: one quadrant per condition
    const q = (x < 0 ? 0 : 1) + (y < 0 ? 0 : 2), a = axes[q], v = c[a.k] === undefined ? -1 : a.v.indexOf(c[a.k]); if (v < 0) return null;
    const u = x < 0 ? x + 7 : x - 6, w = y < 0 ? y + 6 : y - 6, d = Math.abs(u) + Math.abs(w), m = Math.max(Math.abs(u), Math.abs(w)), on = 'bone', hot = 'SCORE';
    if (q === 0) return v ? (d < 5 ? hot : null) : d === 4 || d === 3 ? on : null;
    if (q === 1) return Math.abs(w) < 4 && (v ? Math.abs(Math.abs(u) - 2) < 1 : Math.abs(u) < 2) ? (v ? hot : on) : null;
    if (q === 2) return Math.abs(w) < 4 && Math.abs(u) <= (v ? 3 - w : w + 3) / 1.5 ? (v ? hot : on) : null;
    return v ? (m === 4 || m < 2 ? hot : null) : m < 2 ? on : null;
  }
  const motifAt = (c, x, y) => { const X = x - (W >> 1), Y = y - (H >> 1); return motif === 'rice' ? riceMotif(c, X, Y) : plainMotif(c, X, Y); };

  /* ---- chalk ---- */
  function chalkLine(c, pts, w = 5, a = .8, seed = 3) {
    const r = rnd(seed); c.fillStyle = '#f3f8f7';
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, L / 1.1);
      for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) {
        const t = k / n, off = (r() - .5) * w; if (r() < .2) continue;
        c.globalAlpha = a * (.35 + r() * .65); const s = .8 + r() * 1.9;
        c.fillRect(x0 + (x1 - x0) * t + off + (r() - .5), y0 + (y1 - y0) * t + (r() - .5) * w, s, s);
      }
    }
    c.globalAlpha = 1;
  }
  const arc = (x, y, rx, ry, a0 = 0, a1 = 6.35, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  function chalkScene(c, ctx, w, h) {
    const x = w / 2, y = h / 2, u = Math.min(w, h) / 36;
    if (motif === 'rice') {
      const [rice, pot, flame, batch] = axes.map(a => a.v.indexOf(ctx[a.k])), hw = (batch ? 12.5 : 7.5) * u, t = y - 5.5 * u, b = y + 5 * u, th = pot ? 2.6 * u : 0;
      const body = k => [[x - hw + k, t], [x - hw + k, b - k - 2 * u], [x - hw + k + 2 * u, b - k], [x + hw - k - 2 * u, b - k], [x + hw - k, b - k - 2 * u], [x + hw - k, t]];
      chalkLine(c, body(0), 6, .95); if (pot) { chalkLine(c, body(th), 5, .9, 5); for (let k = 1; k < 8; k++) chalkLine(c, [[x - hw + k * hw / 4, b - th], [x - hw + k * hw / 4 - u, b]], 3, .55, k); }
      chalkLine(c, [[x - hw - 3 * u, t + 1.5 * u], [x - hw, t + 1.5 * u]], 7); chalkLine(c, [[x + hw, t + 1.5 * u], [x + hw + 3 * u, t + 1.5 * u]], 7);
      const r = rnd(9), top = t + 2.6 * u; chalkLine(c, [[x - hw + th + u, top], [x + hw - th - u, top]], 3, .7, 8);
      for (let k = 0; k < (batch ? 46 : 24); k++) { const gx = x + (r() - .5) * 2 * (hw - th - 1.6 * u), gy = top + u + r() * (b - th - top - 2.2 * u), q = r() * 3; rice ? chalkLine(c, [[gx, gy], [gx + Math.cos(q) * 1.5 * u, gy + Math.sin(q) * .8 * u]], 4, .9, k) : chalkLine(c, [[gx, gy], [gx + .6 * u, gy]], 2.5, .6, k); }
      for (const d of [-5, 0, 5]) { const f = (flame ? 6.5 : 2.4) * u, X = x + d * u, B = b + (flame ? 8 : 5.6) * u; chalkLine(c, [[X - 1.7 * u, B], [X - 1.5 * u, B - f * .5], [X + .2 * u, B - f], [X + 1.6 * u, B - f * .45], [X + 1.5 * u, B]], 4, .9, d + 9); }
      for (const d of [-3.5, 3.5]) chalkLine(c, arc(x + d * u, t - 4 * u, 1.1 * u, 2.6 * u, 1.6, 4.7, 12), 3, .5, d + 20);
    } else {
      axes.forEach((a, i) => { const v = a.v.indexOf(ctx[a.k]), X = x + (i % 2 ? 1 : -1) * w * .2, Y = y + (i > 1 ? 1 : -1) * h * .2, s = 4.6 * u;
        if (i === 0) { const d = k => [[X, Y - k], [X + k, Y], [X, Y + k], [X - k, Y], [X, Y - k]]; chalkLine(c, d(s), 5); if (v) chalkLine(c, d(s * .5), 9); }
        if (i === 1) (v ? [-2, 2] : [0]).forEach(k => chalkLine(c, [[X + k * u, Y - s], [X + k * u, Y + s]], 8));
        if (i === 2) { const k = v ? -1 : 1; chalkLine(c, [[X - s, Y + s * .7 * k], [X, Y - s * .8 * k], [X + s, Y + s * .7 * k], [X - s, Y + s * .7 * k]], 6); }
        if (i === 3) { chalkLine(c, arc(X, Y, v ? s : s * .35, v ? s : s * .35), 6); if (v) chalkLine(c, arc(X, Y, 3, 3), 6); } });
    }
  }

  /* ---- square sprites ---- */
  function sprite(sp) {
    const k = JSON.stringify(sp) + W + motif + axes.map(a => a.v).join(); if (cache.has(k)) return cache.get(k);
    const c = mk(W * SP, H * SP), g = c.getContext('2d'), seed = (sp.i || 0) + 2;
    if (sp.layer === 'chalk') { weave(g, W, H, SP, () => null, seed); chalkScene(g, sp.ctx, W * SP, H * SP); chalkLine(g, [[14, 14], [W * SP - 14, 13], [W * SP - 13, H * SP - 14], [14, H * SP - 13], [14, 14]], 5, .75, 31); }
    else weave(g, W, H, SP, (x, y) => {
      const ax = Math.abs(x - W / 2 + .5), ay = Math.abs(y - H / 2 + .5), m = motifAt(sp.ctx, x, y);
      if (sp.layer === 'plain') return m ? 'tone' : null;
      if (m) return m;
      if (ax < 14 && ay < 12.5) return null;
      if (ax < 15 && ay < 13.5) return sp.ans;
      return PAT[sp.ans](x, y) ? sp.ans : null;
    }, seed);
    if (cache.size > 90) cache.delete(cache.keys().next().value);
    cache.set(k, c); return c;
  }
  function buildBase() {
    const S = 8, w = TW, h = TH; base = mk(w * S, (h + FR * 2) * S); const g = base.getContext('2d'), off = mk(w * S, h * S), o = off.getContext('2d');
    weave(o, w, h, S, (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y), t = e === y || e === h - 1 - y ? x : y;
      if (e === 1) return 'bone'; if (e === 2 && t % 2) return 'REVERSE';
      if (e >= 3 && e <= 6) return Math.abs(t % 8 - 4) + (e - 3) < 4 ? 'SCORE' : null; if (e === 7) return 'bone'; return null;
    }, 77);
    // fold memory: faint creases where the cloth has been folded before
    for (let k = 1; k < 4; k++) for (const v of [0, 1]) { const p = (v ? crease(k, H) : crease(k, W)) * S; o.fillStyle = 'rgba(255,255,255,.10)'; v ? o.fillRect(0, p - 4, w * S, 3) : o.fillRect(p - 4, 0, 3, h * S); o.fillStyle = 'rgba(0,0,10,.25)'; v ? o.fillRect(0, p, w * S, 4) : o.fillRect(p, 0, 4, h * S); }
    g.drawImage(off, 0, FR * S);
    const r = rnd(5); for (const top of [1, 0]) for (let x = 0; x < w; x += 1.6) { const y0 = top ? FR * S : (h + FR) * S, L = (FR - 1.5 - r() * 2.5) * S * (top ? -1 : 1), b = (r() - .5) * S * 1.6; g.strokeStyle = ['#2b3c7c', '#1f2d62', '#e8dabb'][r() < .12 ? 2 : (r() * 2) | 0]; g.lineWidth = S * .55; g.lineCap = 'round'; g.beginPath(); g.moveTo((x + .8) * S, y0); g.quadraticCurveTo((x + .8) * S + b, y0 + L * .5, (x + .8) * S + b * .4, y0 + L); g.stroke(); }
    backBase = mk(w * S, h * S); const q = backBase.getContext('2d'); weave(q, w, h, S, (x, y) => { const e = Math.min(x, y, w - 1 - x, h - 1 - y); return e === 1 ? 'tone' : null; }, 78);
  }
  const crease = (k, n) => M + G / 2 + k * (n + G);
  const cellX = c => M + G + c * (W + G), cellY = r => M + G + r * (H + G);
  const rc = i => { const b = [i >> 3 & 1, i >> 2 & 1, i >> 1 & 1, i & 1]; return { r: GRAY.findIndex(g => g[0] === b[0] && g[1] === b[1]), c: GRAY.findIndex(g => g[0] === b[2] && g[1] === b[3]) }; };
  const at = (r, c) => GRAY[r][0] * 8 + GRAY[r][1] * 4 + GRAY[c][0] * 2 + GRAY[c][1];

  /* ---- hand stitches over the weave ---- */
  function running(g, w, h, loose, seed) { // learner's own stitch
    const r = rnd(seed + 40), e = w * .03 + 8, per = [[e, e, 1, 0, w - 2 * e], [w - e, e, 0, 1, h - 2 * e], [w - e, h - e, -1, 0, w - 2 * e], [e, h - e, 0, -1, h - 2 * e]];
    g.lineCap = 'round'; g.lineWidth = Math.max(5, w / 78);
    for (const [x, y, dx, dy, L] of per) { const n = Math.round(L / (w / 15)), st = L / n;
      for (let k = 0; k < n; k++) { if (loose && r() < .38) continue; const a = loose ? (r() - .5) * 1.1 : 0, X = x + dx * st * (k + .5) + (loose ? (r() - .5) * 12 : 0), Y = y + dy * st * (k + .5) + (loose ? (r() - .5) * 12 : 0), ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a), q = st * .3;
        g.strokeStyle = 'rgba(5,8,30,.55)'; g.beginPath(); g.moveTo(X - ux * q + 2, Y - uy * q + 4); g.lineTo(X + ux * q + 2, Y + uy * q + 4); g.stroke();
        g.strokeStyle = '#b9f0d8'; g.beginPath(); g.moveTo(X - ux * q, Y - uy * q); g.lineTo(X + ux * q, Y + uy * q); g.stroke(); } }
    if (loose) for (const [x, y, s] of [[w * .8, h - e, 1], [w - e, h * .3, .8]]) { for (const [col, o] of [['rgba(5,8,30,.5)', 4], ['#b9f0d8', 0]]) { g.strokeStyle = col; g.beginPath(); g.moveTo(x + o, y + o); g.bezierCurveTo(x + 46 * s + o, y + 20 + o, x - 50 * s + o, y + 50 * s + o, x + 14 * s + o, y + 70 * s + o); g.bezierCurveTo(x + 50 * s + o, y + 84 * s + o, x + 40 * s + o, y + 30 * s + o, x + 4 + o, y + 46 * s + o); g.stroke(); } }
  }
  function crosses(g, w, h, prog = 1) { // her stitch, before the pull: three long slanted tacks
    const n = 3, s = Math.min(w, h) * .15; g.lineCap = 'round'; g.lineWidth = Math.max(9, w / 42);
    for (let k = 0; k < n; k++) { if (prog * n <= k) break; const x = w / 2 + (k - 1) * s * 2.6, y = h / 2; for (const [o, col] of [[5, 'rgba(5,8,30,.5)'], [0, '#ff5a43']]) { g.strokeStyle = col; g.beginPath(); g.moveTo(x - s * .8 + o, y + s * 1.5 + o); g.lineTo(x + s * .8 + o, y - s * 1.5 + o); g.stroke(); } }
  }
  function overlay(kind, i, extra) {
    const k = 'o' + kind + (kind === 'ticks' ? extra : i) + W; if (cache.has(k)) return cache.get(k);
    const c = mk(W * SP, H * SP), g = c.getContext('2d'), w = c.width, h = c.height;
    if (kind === 'ok' || kind === 'loose') running(g, w, h, kind === 'loose', i);
    if (kind === 'cross') crosses(g, w, h);
    if (kind === 'plan') chalkLine(g, [[22, 50], [22, 22], [56, 22]], 6, .8, i), chalkLine(g, [[w - 56, h - 22], [w - 22, h - 22], [w - 22, h - 50]], 6, .8, i);
    if (kind === 'trace' || kind === 'doubt' || kind === 'maybe') { const d = kind !== 'trace', e = w * .07, r = rnd(i + 9); g.lineCap = 'round'; for (const [o, col] of d ? [[4, 'rgba(5,8,30,.55)'], [0, kind === 'maybe' ? '#f4f2ea' : '#ff5a43']] : [[0, 'rgba(226,70,50,.62)']]) { g.strokeStyle = col; g.lineWidth = d ? 9 : 5; g.setLineDash(d ? [34, 26] : [10, 14]); g.beginPath(); g.rect(e + o, e + o, w - 2 * e, h - 2 * e); g.stroke(); } g.setLineDash([]); } // basting: different here, not yet how. Dots: her change, waiting for the learner
    if (kind === 'ask') { chalkLine(g, arc(w / 2, h / 2, w * .44, h * .45, -.4, 6.2), 7, .95, 4); g.fillStyle = 'rgba(14,21,51,.78)'; g.beginPath(); g.arc(w * .84, h * .2, 52, 0, 7); g.fill(); chalkLine(g, [...arc(w * .84, h * .17, 22, 22, -3.1, 1.2, 16), [w * .84 + 2, h * .17 + 42]], 7, 1, 6); chalkLine(g, [[w * .84 + 1, h * .17 + 56], [w * .84 + 4, h * .17 + 58]], 9, 1, 7); }
    if (kind === 'ticks') { const n = extra; g.fillStyle = 'rgba(14,21,51,.72)'; if (n) g.fillRect(w / 2 - 20 - n * 17, h - 92, 40 + n * 34, 72); for (let j = 0; j < n; j++) chalkLine(g, [[w / 2 + (j - (n - 1) / 2) * 34 + 5, h - 80], [w / 2 + (j - (n - 1) / 2) * 34 - 5, h - 34]], 6, 1, j); }
    cache.set(k, c); return c;
  }

  /* ---- drawing ---- */
  const bounds = v => { const c0 = v.c[0], c1 = v.c[v.c.length - 1], r0 = v.r[0], r1 = v.r[v.r.length - 1]; return { x0: c0 ? crease(c0, W) : 0, x1: c1 < 3 ? crease(c1 + 1, W) : TW, y0: r0 ? crease(r0, H) : -FR, y1: r1 < 3 ? crease(r1 + 1, H) : TH + FR }; };
  function drawCell(g, c, now) {
    const { r, c: col } = rc(c.i), x = cellX(col), y = cellY(r); let sp = { layer: c.layer, ans: c.ans, ctx: c.ctx, i: c.i };
    const draw = (s, a = 1) => { g.globalAlpha = a; g.drawImage(s, x, y, W, H); g.globalAlpha = 1; };
    const partial = folded().length > 0; if (partial) { const ctx = {}; axes.forEach((a, k) => { if (!folded().includes(k)) ctx[a.k] = c.ctx[a.k]; }); sp = { layer: 'plain', ctx, i: c.i }; }
    if (c.anim) {
      const a = c.anim, t = Math.min(1, Math.max(0, (now - a.t0) / a.dur)), p = a.kind === 'slip' ? (t < .55 ? t / .55 * .42 : (1 - t) / .45 * .42) : t;
      draw(sprite(a.from)); const rows = p * H, full = rows | 0, part = rows - full, L = full % 2 === 0, S = SP, spN = sprite(a.to);
      if (full) g.drawImage(spN, 0, 0, W * S, full * S, x, y, W, full);
      if (full < H && p > 0) { const w = Math.max(.01, part * W), sx = L ? 0 : W - w; g.drawImage(spN, sx * S, full * S, w * S, S, x + sx, y + full, w, 1); if (t < 1) needle(g, x + (L ? w : W - w), y + full + .5, a.col, L ? 1 : -1); }
      if (a.sash0) draw(overlay(a.sash0, c.i), 1 - t); if (t >= 1) { c.layer = a.to.layer; c.ans = a.to.ans; const done = a.done; c.anim = null; done(); }
      return;
    }
    draw(sprite(sp));
    if (partial) { if (c.cross) draw(overlay('cross', 0)); return; }
    if (c.doubt) draw(overlay(c.doubt, 0)); else if (c.trace) draw(overlay('trace', 0)); if (c.cross) draw(overlay('cross', 0)); if (c.sash) draw(overlay(c.sash, c.i)); if (c.plan) draw(overlay('plan', c.i)); if (c.ask) draw(overlay('ask', c.i)); if (c.ticks) draw(overlay('ticks', 0, c.ticks));
    if (c.dim) { g.fillStyle = 'rgba(13,19,48,.55)'; g.fillRect(x, y, W, H); }
    if (c.hot) { g.strokeStyle = '#fff3d6'; g.lineWidth = 1; g.strokeRect(x - .8, y - .8, W + 1.6, H + 1.6); }
  }
  function needle(g, x, y, col, dir) {
    const k = 3.2 / cam.s * Math.max(1, cam.s / 5); g.save(); g.lineCap = 'round';
    g.strokeStyle = col; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - dir * 6, y - 14, x + 22, y - 30, x + 34, y - 70); g.stroke();
    g.translate(x, y); g.rotate(dir > 0 ? .35 : Math.PI - .35); g.strokeStyle = 'rgba(8,10,34,.45)'; g.lineWidth = 1.1 * k; g.beginPath(); g.moveTo(1, 1); g.lineTo(13 * k, 1); g.stroke(); g.strokeStyle = '#eef1f5'; g.beginPath(); g.moveTo(0, 0); g.lineTo(13 * k, 0); g.stroke(); g.restore();
  }
  function drawFlat(g, now) { // the visible packet, flat
    const b = bounds(vis), S = 8, n = folded().length;
    g.save(); g.shadowColor = 'rgba(52,18,4,.55)'; g.shadowBlur = 26 * dpr; g.shadowOffsetX = 10 * dpr; g.shadowOffsetY = 16 * dpr; g.fillStyle = C.deep; g.fillRect(b.x0 + .5, Math.max(0, b.y0) + .5, b.x1 - b.x0 - 1, Math.min(TH, b.y1) - Math.max(0, b.y0) - 1); g.restore();
    if (n && !foldAnim) for (let k = Math.min(4, 2 ** n - 1); k > 0; k--) { const o = k * 1.1; g.fillStyle = k % 2 ? '#31448c' : '#111a3d'; g.fillRect(b.x0 + o, Math.max(0, b.y0) + o, b.x1 - b.x0, Math.min(TH, b.y1) - Math.max(0, b.y0)); }
    g.drawImage(base, b.x0 * S, (b.y0 + FR) * S, (b.x1 - b.x0) * S, (b.y1 - b.y0) * S, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    if (hem && !n) { g.save(); g.lineWidth = 1.1; g.lineCap = 'round'; for (const [o, col] of [[.5, 'rgba(5,8,30,.6)'], [0, '#b9f0d8']]) { g.strokeStyle = col; g.setLineDash([3.4, 2.6]); g.strokeRect(8.6 + o, 8.6 + o, TW - 17.2, TH - 17.2); } g.restore(); }
    for (const r of vis.r) for (const c of vis.c) { const k = cells[at(r, c)]; if (k) drawCell(g, k, now); }
  }
  function drawPatches(g) {
    patches.forEach((p, n) => { const b = patchBox(n), k = 'p' + !!p.answer + n; let s = cache.get(k);
      if (!s) { s = mk(b.w * SP, b.h * SP); const q = s.getContext('2d'), w = s.width, h = s.height;
        if (p.answer) { q.save(); weave(q, Math.ceil(b.w), Math.ceil(b.h), SP, () => 'bone', 200 + n); q.restore(); q.lineCap = 'round'; q.lineWidth = 7; q.strokeStyle = '#cf3b2c'; for (let i = 10; i < w; i += 26) { q.beginPath(); q.moveTo(i, 4); q.lineTo(i, 30); q.moveTo(i, h - 4); q.lineTo(i, h - 30); q.stroke(); } for (let i = 10; i < h; i += 26) { q.beginPath(); q.moveTo(4, i); q.lineTo(30, i); q.moveTo(w - 4, i); q.lineTo(w - 30, i); q.stroke(); } }
        else { chalkLine(q, [[16, 18], [w - 18, 14], [w - 14, h - 18], [18, h - 14], [16, 18]], 8, 1, n + 2); chalkLine(q, [...arc(w / 2, h * .38, 38, 36, -3.1, 1.2, 18), [w / 2 + 2, h * .62]], 9, 1, 12); chalkLine(q, [[w / 2, h * .74], [w / 2 + 5, h * .75]], 12, 1, 13); }
        cache.set(k, s); }
      if (p.answer) { g.save(); g.shadowColor = 'rgba(52,18,4,.5)'; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 6 * dpr; g.drawImage(s, b.x, b.y, b.w, b.h); g.restore(); } else g.drawImage(s, b.x, b.y, b.w, b.h); });
  }
  const patchBox = n => portrait ? { x: n * 46 + 1, y: patches[n]?.answer ? TH - 2 : TH + FR + 3, w: 42, h: 30 } : { x: patches[n]?.answer ? TW - 3 : TW + 5, y: n * 44 + 2, w: 46, h: 38 };
  function drawBack(g) {
    g.save(); g.shadowColor = 'rgba(52,18,4,.55)'; g.shadowBlur = 26 * dpr; g.shadowOffsetY = 16 * dpr; g.drawImage(backBase, 0, 0, TW, TH); g.restore();
    for (const c of cells) { const q = rc(c.i), x = TW - cellX(q.c) - W, y = cellY(q.r), r = rnd(c.i + 90), col = c.know ? C[c.know][0] : '#5f77bd';
      g.lineCap = 'round'; for (let k = 0; k < 15; k++) { const X = x + 3 + r() * (W - 14), Y = y + 3 + r() * (H - 8), L = 4 + r() * 12; g.strokeStyle = col; g.globalAlpha = c.dim ? .15 : .8; g.lineWidth = .75; g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X + L * .4, Y - 3 + r() * 6, X + L * .7, Y - 3 + r() * 7, X + L, Y + (r() - .5) * 7); g.stroke(); } g.globalAlpha = 1;
      if (c.know === 'REVERSE' && !c.dim) { const X = x + W / 2, Y = y + H / 2; for (const [o, k] of [[.9, 'rgba(5,8,30,.6)'], [0, '#ff5a43']]) { g.fillStyle = k; g.beginPath(); g.ellipse(X + o, Y + o, 3.4, 2.7, .4, 0, 7); g.fill(); g.strokeStyle = k; g.lineWidth = 1.1; g.beginPath(); g.moveTo(X + 2, Y + 1); g.quadraticCurveTo(X + 9, Y + 3, X + 8, Y + 11); g.moveTo(X - 2, Y + 1); g.quadraticCurveTo(X - 6, Y + 6, X - 11, Y + 5); g.stroke(); } } }
  }
  function frame(now) {
    raf = 0; let more = false;
    if (camT) { const t = Math.min(1, (now - camT.t0) / camT.dur), e = ease(t); for (const k of ['s', 'x', 'y', 'rot']) cam[k] = camT.a[k] + (camT.b[k] - camT.a[k]) * e; more = true; if (t >= 1) { const d = camT.done; camT = null; d(); hooks.moved?.(); } }
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    const X = stage.x + stage.w / 2, Y = stage.y + stage.h / 2, apply = g => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(X, Y); g.rotate(cam.rot); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.y); };
    apply(cx); cx.imageSmoothingQuality = 'high';
    if (back) drawBack(cx);
    else if (foldAnim) {
      const f = foldAnim, t = Math.min(1, (now - f.t0) / f.dur), e = ease(f.open ? 1 - t : t), th = e * Math.PI, full = bounds(f.wide), keep = bounds(f.narrow);
      if (!f.img) { f.img = mk(cv.width, cv.height); const g = f.img.getContext('2d'); apply(g); const v = vis; vis = f.wide; drawFlat(g, now); vis = v; }
      const px = x => (X + (x - cam.x) * cam.s) * dpr, py = y => (Y + (y - cam.y) * cam.s) * dpr; cx.setTransform(1, 0, 0, 1, 0, 0);
      const pad = 40 * dpr, kx0 = f.v ? 0 : keep.x0 === full.x0 ? px(full.x0) - pad : px(keep.x0), kx1 = f.v ? cv.width : keep.x1 === full.x1 ? px(full.x1) + pad : px(keep.x1), ky0 = f.v ? (keep.y0 === full.y0 ? py(full.y0) - pad : py(keep.y0)) : 0, ky1 = f.v ? (keep.y1 === full.y1 ? py(full.y1) + pad : py(keep.y1)) : cv.height;
      const cos = Math.cos(th), sin = Math.sin(th);
      const wing = (hinge, far) => { const L = Math.abs(far - hinge), dir = Math.sign(far - hinge), N = 26; if (!L || cos <= 0) return; for (let i = N - 1; i >= 0; i--) { const a = i / N, src = hinge + dir * L * (dir > 0 ? a : (i + 1) / N), w = L / N + 1, dst = hinge + dir * L * cos * (dir > 0 ? a : (i + 1) / N), sq = 1 - sin * (a + .5 / N) * .2;
        cx.save(); if (f.v) { const cxm = px((full.x0 + full.x1) / 2); cx.translate(cxm, 0); cx.scale(sq, 1); cx.translate(-cxm, 0); cx.drawImage(f.img, 0, src, cv.width, w, 0, dst, cv.width, Math.max(1, w * cos)); cx.fillStyle = `rgba(10,14,40,${sin * .5 * (a + .3)})`; cx.fillRect(px(full.x0), dst, px(full.x1) - px(full.x0), Math.max(1, w * cos)); }
        else { const cym = py((Math.max(0, full.y0) + Math.min(TH, full.y1)) / 2); cx.translate(0, cym); cx.scale(1, sq); cx.translate(0, -cym); cx.drawImage(f.img, src, 0, w, cv.height, dst, 0, Math.max(1, w * cos), cv.height); cx.fillStyle = `rgba(10,14,40,${sin * .5 * (a + .3)})`; cx.fillRect(dst, py(Math.max(0, full.y0)), Math.max(1, w * cos), py(Math.min(TH, full.y1)) - py(Math.max(0, full.y0))); } cx.restore(); } };
      if (f.v) { wing(py(keep.y0), py(full.y0) - (full.y0 < keep.y0 ? 0 : 0)); wing(py(keep.y1), py(full.y1)); } else { wing(px(keep.x0), px(full.x0)); wing(px(keep.x1), px(full.x1)); }
      cx.drawImage(f.img, kx0, ky0, kx1 - kx0, ky1 - ky0, kx0, ky0, kx1 - kx0, ky1 - ky0);
      more = true; if (t >= 1) { const d = f.done; foldAnim = null; d(); dirty = true; }
    } else { drawFlat(cx, now); drawPatches(cx); }
    if (cells.some(c => c.anim)) more = true;
    fc.setTransform(dpr, 0, 0, dpr, 0, 0); fc.clearRect(0, 0, innerWidth, innerHeight);
    if (drag) { more = drag.auto || more; const { x0, y0, x, y, col } = drag, sag = Math.min(90, Math.hypot(x - x0, y - y0) * .25) + 10; fc.lineCap = 'round'; for (const [o, c, w] of [[4, 'rgba(40,14,4,.3)', 5], [0, col, 4]]) { fc.strokeStyle = c; fc.lineWidth = w; fc.beginPath(); fc.moveTo(x0 + o, y0 + o); fc.quadraticCurveTo((x0 + x) / 2 + o, Math.max(y0, y) + sag + o, x + o, y + o); fc.stroke(); } const a = Math.atan2(y - y0 - sag, x - x0); fc.save(); fc.translate(x, y); fc.rotate(a); fc.strokeStyle = '#8b94a5'; fc.lineWidth = 5; fc.beginPath(); fc.moveTo(0, 0); fc.lineTo(44, 0); fc.stroke(); fc.strokeStyle = '#fff'; fc.lineWidth = 2; fc.beginPath(); fc.moveTo(2, -1); fc.lineTo(40, -1); fc.stroke(); fc.restore(); }
    if (more || dirty) { dirty = false; if (more) kick(); }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); }, redraw = () => { dirty = true; kick(); };
  const folded = () => { const o = []; if (vis.r.length === 2 ? vis.r[0] === 0 : vis.r.length === 1) o.push(0); if (vis.r.length === 1 || vis.r.length === 2 && vis.r[0] === 1) o.push(1); if (vis.c.length === 2 ? vis.c[0] === 0 : vis.c.length === 1) o.push(2); if (vis.c.length === 1 || vis.c.length === 2 && vis.c[0] === 1) o.push(3); return o; };
  const strips = (a, b) => a && b ? [1] : a ? [0, 1] : b ? [1, 2] : [0, 1, 2, 3], visFor = s => ({ r: strips(s.includes(0), s.includes(1)), c: strips(s.includes(2), s.includes(3)) });

  function light(el, portraitMode) { // afternoon through a window: panes and leaves, multiplied over everything
    const c = el, w = c.width = 800, h = c.height = 500, g = c.getContext('2d'); g.fillStyle = '#d8ab93'; g.fillRect(0, 0, w, h); g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.save(); g.transform(1, .12, -.45, 1, 190, -40); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(i * 205, j * 290, 190, 272); g.restore();
    g.fillStyle = 'rgba(196,140,112,.6)'; const r = rnd(21); for (const [bx, by, n] of [[690, 30, 15], [60, 430, 12]]) for (let i = 0; i < n; i++) { const a = r() * 6.3, d = 30 + r() * 150; g.save(); g.translate(bx + Math.cos(a) * d, by + Math.sin(a) * d * .8); g.rotate(a + r()); g.beginPath(); g.ellipse(0, 0, 46 + r() * 24, 10 + r() * 8, 0, 0, 7); g.fill(); g.restore(); } g.filter = 'none';
  }
  function plaster(c) { const w = c.width = innerWidth, h = c.height = innerHeight, g = c.getContext('2d'), r = rnd(3); g.fillStyle = '#efb673'; g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 12000; i++) { const x = r() * w, y = r() * h, R = 60 + r() * 260, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < .5 ? 'rgba(255,214,150,.16)' : 'rgba(190,96,40,.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } for (let i = 0; i < w * h / 260; i++) { g.fillStyle = r() < .5 ? 'rgba(255,236,200,.16)' : 'rgba(96,40,10,.13)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r()); } }

  return {
    init(canvas, fxCanvas, h) { cv = canvas; fx = fxCanvas; cx = cv.getContext('2d'); fc = fx.getContext('2d'); hooks = h; },
    light, plaster, rc, at, reduce,
    layout(rect, isPortrait) { // stage rectangle in CSS px; returns true when the weave had to be re-cut
      dpr = Math.min(2, devicePixelRatio || 1); stage = rect; for (const c of [cv, fx]) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; } if (foldAnim) foldAnim.img = null;
      const w = isPortrait ? 36 : 48, hh = isPortrait ? 40 : 36; if (w !== W || !base || portrait !== isPortrait) { W = w; H = hh; portrait = isPortrait; TW = 2 * M + 5 * G + 4 * W; TH = 2 * M + 5 * G + 4 * H; cache.clear(); buildBase(); } redraw();
    },
    model(m) { const k = m.axes.map(a => a.k + a.v).join(); axes = m.axes; if (motif !== m.motif || this._k !== k) { cache.clear(); this._k = k; } motif = m.motif; cells = m.cells.map((c, i) => ({ ...c, i, anim: cells[i]?.anim || null })); for (const k2 of [...cache.keys()]) if (k2[0] === 'p') cache.delete(k2); patches = m.patches || []; hem = !!m.hem; redraw(); },
    cell: i => cells[i], update(i, p) { Object.assign(cells[i], p); redraw(); },
    get folds() { return folded(); }, reps: () => vis.r.flatMap(r => vis.c.map(c => at(r, c))), setFolds(s) { vis = visFor(s); redraw(); },
    fold(s, dur = 900) { // one axis at a time; resolves when flat again
      const from = vis, to = visFor(s), open = to.r.length * to.c.length > from.r.length * from.c.length, v = to.r.length !== from.r.length; if (from.r.length * from.c.length === to.r.length * to.c.length) return Promise.resolve();
      if (reduce.matches) { vis = to; redraw(); return Promise.resolve(); } return new Promise(done => { foldAnim = { t0: performance.now(), dur, wide: open ? to : from, narrow: open ? from : to, open, v, done: () => { vis = to; done(); } }; if (open) vis = to; kick(); });
    },
    sew(i, to, o = {}) { const c = cells[i]; return new Promise(done => { const spec = { layer: to.layer, ans: to.ans, ctx: c.ctx, i }; if (reduce.matches) { if (o.kind !== 'slip') Object.assign(c, { layer: to.layer, ans: to.ans }); redraw(); return done(); } c.anim = { from: { layer: c.layer, ans: c.ans, ctx: c.ctx, i }, to: o.kind === 'slip' ? spec : spec, kind: o.kind, sash0: o.sash0, col: C[to.ans]?.[0] || '#fff', dur: o.dur || 1300, t0: performance.now(), done: () => { done(); } }; if (o.kind === 'slip') { const keep = { layer: c.layer, ans: c.ans }; const d = c.anim.done; c.anim.done = () => { Object.assign(c, keep); d(); }; } kick(); }); },
    look(where, dur = 1100) { // where: 'all' | {cell} | 'packet' | 'back'
      let b, pad = 1, rot = 0, fill = .97; if (where === 'all' || where === 'back') { b = { x0: 0, y0: -FR, x1: TW, y1: TH + FR }; if (where === 'all') { rot = folded().length ? 0 : -.018; patches.forEach((_, n) => { const p = patchBox(n); b.x1 = Math.max(b.x1, p.x + p.w); b.y1 = Math.max(b.y1, p.y + p.h); }); } }
      else if (where === 'packet') { b = bounds(vis); fill = folded().length ? .8 : .97; rot = 0; } else if (where.patch !== undefined) { const p = patchBox(where.patch); b = { x0: p.x - 60, x1: p.x + p.w + 8, y0: p.y - 30, y1: p.y + p.h + 20 }; }
      else { const q = rc(where.cell); b = { x0: cellX(q.c), x1: cellX(q.c) + W, y0: cellY(q.r), y1: cellY(q.r) + H }; fill = .84; }
      const s = Math.min(stage.w * fill / (b.x1 - b.x0), stage.h * fill / (b.y1 - b.y0), 17), B = { s, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, rot };
      if (!dur || reduce.matches) { cam = B; const was = camT; camT = null; redraw(); was?.done(); hooks.moved?.(); return Promise.resolve(); } return new Promise(done => { camT?.done(); camT = { a: { ...cam }, b: B, t0: performance.now(), dur, done }; kick(); });
    },
    turn(b) { back = b; redraw(); }, isBack: () => back,
    thread(d) { drag = d; kick(); }, colour: a => C[a]?.[0] || '#f3f8f7',
    /* geometry for the real, focusable buttons laid over the cloth */
    geo() { const o = { s: cam.s, rot: cam.rot, ox: stage.x + stage.w / 2, oy: stage.y + stage.h / 2, b: bounds(vis), cells: [], patches: patches.map((_, n) => patchBox(n)) }; for (const r of vis.r) for (const c of vis.c) o.cells.push({ i: at(r, c), x: cellX(c), y: cellY(r), w: W, h: H }); o.cam = cam; o.colX = k => cellX(k); o.rowY = k => cellY(k); o.W = W; o.H = H; o.vis = vis; return o; },
    spool(canvas, ans) { const g = canvas.getContext('2d'), w = canvas.width = 128, h = canvas.height = 128, cols = C[ans]; if (!cols) { chalkLine(g, [...arc(64, 46, 24, 24, -3.1, 1.2, 18), [66, 84]], 8, 1, 2); chalkLine(g, [[64, 104], [68, 105]], 11, 1, 3); return; } const r = rnd(ans.length);
      g.fillStyle = '#5b2c12'; g.beginPath(); g.roundRect(18, 100, 92, 16, 6); g.roundRect(18, 12, 92, 16, 6); g.fill(); g.fillStyle = '#8a4a20'; g.fillRect(22, 14, 84, 5); g.fillRect(22, 102, 84, 5);
      for (let y = 28; y < 100; y += 5) { g.fillStyle = cols[(r() * 3) | 0]; g.beginPath(); g.roundRect(26 + r() * 2, y, 76, 5.4, 2.5); g.fill(); g.fillStyle = 'rgba(20,8,0,.2)'; g.fillRect(28, y + 4, 72, 1.4); } const q = g.createLinearGradient(26, 0, 102, 0); q.addColorStop(0, 'rgba(20,6,0,.4)'); q.addColorStop(.35, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(20,6,0,.45)'); g.fillStyle = q; g.fillRect(26, 28, 76, 72);
      g.save(); g.globalAlpha = .9; for (let y = 0; y < 12; y++) for (let x = 0; x < 15; x++) if (!PAT[ans](x, y)) { g.fillStyle = 'rgba(20,29,64,.5)'; g.fillRect(27 + x * 5, 34 + y * 5, 5, 5); } g.restore(); },
    redraw
  };
})();
