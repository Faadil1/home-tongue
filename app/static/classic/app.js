'use strict';
/* Home Tongue — Living family knowledge with real human approval and visible agent autonomy. */

const TOKEN = (location.pathname.match(/^\/nana\/([A-Za-z0-9_-]{20,64})$/) || [])[1] || null;
const CONTRIB = new Set(['correct', 'answer_question', 'review', 'revoke']);
let state, csrf, away = null, tab = 'cook', sheet = null, busy = false, last = null;
let mapSel = null, probe = {}, probeOut = null, audioId = null, recorder = null, recTimer = null;
let sheetOpener = null, player = null, playerURL = null, aiBlocked = {}, rippleFlash = false;

const $ = s => document.querySelector(s);
const E = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => new Date(t * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const active = () => state.versions[state.versions.length - 1];
const prev = () => state.versions.length > 1 ? state.versions[state.versions.length - 2] : null;
const pending = () => state.missions.find(m => m.status === 'PENDING');
const key = c => Object.keys(state.axes).map(k => c[k]).join('|');
const isRice = () => state.domain.title === "Nana Rose's Sunday rice";
const persona = () => state.domain.persona || 'the owner';
const personaTitle = () => { const p = persona(); return p.charAt(0).toUpperCase() + p.slice(1); };
const deskTitle = () => isRice() ? 'Nana’s desk' : `${personaTitle()}’s desk`;
const nounPlural = () => isRice() ? 'kitchens' : 'situations';
const nounSingle = () => isRice() ? 'pot' : 'case';
const label = a => state.actions[a] || 'Withdrawn';
const VIA = { demo: 'you, playing the owner (demo)', linked_desk: 'the owner, via private link' };
const SRC = { cron_exec: 'scheduled Sprite worker', manual_ui: 'manual run' };

function evalRule(r, c) {
  if (!r || r.revoked) return 'ASK';
  const a = [...new Set(r.body.filter(x => Object.entries(x.when).every(([k, v]) => c[k] === v)).map(x => x.answer))];
  return a.length === 1 ? a[0] : 'ASK';
}
function cells() {
  let cs = [{}];
  for (const [k, vs] of Object.entries(state.axes)) cs = cs.flatMap(c => vs.map(v => ({ ...c, [k]: v })));
  return cs;
}
const changed = c => prev() && evalRule(prev(), c) !== evalRule(active(), c);
const phrase = (k, v) => state.domain.phrases?.[k]?.[v] || `${k}: ${v}`;
const facts = c => Object.keys(state.axes).map(k => phrase(k, c[k]));
const short = c => Object.keys(state.axes).map(k => c[k]).join(' · ');

function toast(t) {
  const b = $('#toast'); b.textContent = t; b.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => b.classList.remove('show'), 4200);
}

/* ---------- network ---------- */
function headers(action) {
  const h = { 'Content-Type': 'application/json' };
  if (TOKEN) h['X-HT-Desk'] = TOKEN;
  else { h['X-HT-CSRF'] = csrf; if (CONTRIB.has(action)) h['X-HT-Desk'] = 'demo'; }
  return h;
}
function accept(x) {
  if (!x.state?.domain || !('transfer' in x.state)) throw Error('Reload: the page is older than the server.');
  state = x.state; if (x.csrf) csrf = x.csrf;
}
async function load() {
  const r = await fetch('/api/state?schema=5', { cache: 'no-store', headers: TOKEN ? { 'X-HT-Desk': TOKEN } : {} });
  const x = await r.json(); if (!r.ok) throw Error(x.error || 'Could not open the notebook');
  accept(x); if (x.away) away = x.away;
  if (!last && !pending()) {
    const a = [...state.attempts].reverse().find(y => !y.seed);
    if (a && a.version === active().version) last = { attempt: a };
  }
  render();
}
async function post(action, p = {}) {
  if (busy) return undefined;
  busy = true; document.body.classList.add('busy');
  try {
    const r = await fetch('/api/action', { method: 'POST', headers: headers(action), body: JSON.stringify({ action, request_id: crypto.randomUUID(), ...p }) });
    const x = await r.json(); if (!r.ok) throw Error(x.error || 'That did not work');
    accept(x); return x.result === undefined ? null : x.result;
  } catch (e) { toast(e.message); return undefined; }
  finally { busy = false; document.body.classList.remove('busy'); }
}

/* ---------- voice (natural Deepgram Aura-2 if live, device voice fallback) ---------- */
function stopAudio() {
  if (player) { player.pause(); player = null; }
  if (playerURL) { URL.revokeObjectURL(playerURL); playerURL = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function deviceSpeak(text) {
  if (!('speechSynthesis' in window)) { toast('No voice available on this device — read the note instead.'); return; }
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.94;
  const vs = speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('en'));
  u.voice = vs.find(v => /premium|enhanced|natural|neural/i.test(v.name) && v.localService) || vs.find(v => /samantha|ava|allison|serena/i.test(v.name)) || vs.find(v => v.lang === 'en-US') || null;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
async function hear(which, text, btn) {
  stopAudio();
  const canAI = !TOKEN && isRice() && !aiBlocked[which];
  const st = btn?.parentElement?.querySelector('.voice-status');
  if (btn) btn.disabled = true;
  try {
    if (!canAI) throw Error('device');
    if (st) st.textContent = 'Preparing natural AI voice…';
    const r = await fetch('/api/narration', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-HT-CSRF': csrf, 'X-HT-Narration': 'demo-only' }, body: JSON.stringify({ which }) });
    if (!r.ok) throw Error('ai');
    playerURL = URL.createObjectURL(await r.blob()); player = new Audio(playerURL);
    if (st) st.textContent = 'Synthetic AI voice (Deepgram Aura-2) reading a fictional note — not a real recording.';
    await player.play();
  } catch (e) {
    if (e.message === 'ai') aiBlocked[which] = true;
    if (st) st.textContent = 'Using device voice here (natural AI voice runs via Deepgram when connected).';
    deviceSpeak(text);
  } finally { if (btn) btn.disabled = false; }
}

/* ---------- microphone → Deepgram via gateway ---------- */
async function toWav(blob) {
  const ctx = new AudioContext();
  try {
    const data = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (data.duration > 25 || data.duration < 0.25) throw Error('Use a recording between 0.25 and 25 seconds');
    const rate = 16000, n = Math.floor(data.duration * rate), out = new ArrayBuffer(44 + 2 * n), d = new DataView(out);
    const str = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
    str(0, 'RIFF'); d.setUint32(4, 36 + 2 * n, true); str(8, 'WAVE'); str(12, 'fmt ');
    d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true);
    d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, 2 * n, true);
    const ch = data.getChannelData(0);
    for (let i = 0; i < n; i++) d.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, ch[Math.min(ch.length - 1, Math.floor(i * data.sampleRate / rate))])) * 32767, true);
    return out;
  } finally { await ctx.close(); }
}
async function record(targetId, btn) {
  if (recorder?.state === 'recording') { recorder.stop(); return; }
  const st = btn.parentElement.querySelector('.mic-status');
  if (!btn.parentElement.querySelector('.mic-consent').checked) { toast('Tick the consent box first: the clip goes to Deepgram.'); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('No microphone here — type it instead.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(recTimer); stream.getTracks().forEach(t => t.stop()); btn.textContent = '🎙 Say it'; st.textContent = 'Transcribing…';
      try {
        const bytes = await toWav(new Blob(chunks, { type: recorder.mimeType }));
        const r = await fetch('/api/audio', { method: 'POST', headers: { 'Content-Type': 'audio/wav', 'X-HT-CSRF': csrf, 'X-HT-Consent': 'fixture-only' }, body: bytes });
        const x = await r.json(); if (!r.ok) throw Error(x.error || 'Voice failed');
        audioId = x.id; const t = $('#' + targetId); if (t) { t.value = x.transcript; t.dispatchEvent(new Event('input', { bubbles: true })); }
        st.textContent = `Deepgram transcript (${Math.round(x.confidence * 100)}% confidence). Check wording before saving.`;
      } catch (e) { st.textContent = 'Voice unavailable here — please type it.'; toast(e.message); }
    };
    recorder.start(); btn.textContent = '■ Stop'; st.textContent = 'Listening… (20 s max)';
    recTimer = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 20000);
  } catch (_) { toast('Microphone blocked — type it instead.'); }
}
const micUI = target => TOKEN ? '' : `<div class="mic"><button type="button" class="btn small ghost" data-mic="${target}">🎙 Say it</button>
  <label class="consent"><input type="checkbox" class="mic-consent"> Send clip to Deepgram (fictional only)</label><span class="mic-status" role="status"></span></div>`;

/* ---------- illustrations ---------- */
function potSVG(c, cls = '') {
  const thin = c.pot === 'thin', high = c.flame === 'high', large = c.batch === 'large', old = c.rice === 'old';
  const w = large ? 86 : 60, x = 60 - w / 2, wall = thin ? 2.5 : 8, top = 40, h = 40;
  const fl = (high ? [-22, 0, 22] : [0]).map(dx => {
    const cx = 60 + dx, fh = high ? 26 : 11;
    return `<path d="M${cx - 6} 99 Q${cx - 7} ${99 - fh * .55} ${cx} ${99 - fh} Q${cx + 7} ${99 - fh * .55} ${cx + 6} 99Z" fill="${high ? '#e15a26' : '#e8a33d'}"/>`;
  }).join('');
  const rice = old ? '#ecd59a' : '#fffaf0';
  return `<svg class="pot ${cls}" viewBox="0 0 120 104" role="img" aria-label="${E(facts(c).join('. '))}">
    ${fl}<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="10" fill="#3a2a20"/>
    <rect x="${x + wall}" y="${top + wall}" width="${w - 2 * wall}" height="${h - 2 * wall}" rx="${thin ? 8 : 4}" fill="${rice}"/>
    <rect x="${x - 7}" y="${top + 8}" width="8" height="5" rx="2" fill="#3a2a20"/><rect x="${x + w - 1}" y="${top + 8}" width="8" height="5" rx="2" fill="#3a2a20"/>
    <path d="M44 30c-3-4 3-6 0-11M60 30c-3-4 3-6 0-11M76 30c-3-4 3-6 0-11" fill="none" stroke="#b9a78c" stroke-width="2.2" stroke-linecap="round"/></svg>`;
}
const genericIcon = cls => `<svg class="pot ${cls || ''}" viewBox="0 0 120 104" aria-hidden="true">
  <rect x="24" y="24" width="72" height="58" rx="10" fill="#3a2a20"/>
  <rect x="30" y="30" width="60" height="46" rx="6" fill="#fffaf0"/>
  <path d="M40 46h40M40 56h32M40 66h24" stroke="#bf3f28" stroke-width="3.5" stroke-linecap="round"/></svg>`;
const picture = (c, cls) => isRice() ? potSVG(c, cls) : genericIcon(cls);

/* ---------- helpers ---------- */
const PURPOSE = {
  NEW_CASE: 'A new situation',
  CORRECTION_TRANSFER: 'Touched by the new page',
  CONTRAST_CONTROL: 'Unchanged neighbour',
  TARGETED_PRACTICE: 'Follow-up practice',
  RECHECK: 'One more look',
  REHEARSAL: 'Bounded rehearsal'
};
function purposeLabel(code) {
  if (code === 'NEW_CASE') return isRice() ? 'A new pot' : 'A new situation';
  return PURPOSE[code] || 'New situation';
}
function provenance(r) {
  const k = r.source.kind;
  if (k === 'fictional fixture') return 'Fictional fixture written for this demo';
  if (k === 'sandbox contributor-approved instruction') return 'Approved by the person who started this practice';
  return `Approved by ${VIA[r.source.approved_via] || 'the owner'} · ${fmt(r.at)}`;
}
function notePage(r, latest) {
  return `<article class="page ${latest ? 'latest' : ''}"><div class="page-head"><span class="pg">Page ${r.version}${latest && r.version > 1 ? ' · new' : ''}</span><span class="prov">${E(provenance(r))}</span></div>
    <p class="hand">${E(r.source.text)}</p></article>`;
}

/* ---------- Living Agent Strip (real, honest autonomy) ---------- */
function agentStrip() {
  const ag = state.agent;
  if (!ag) return '';
  const cov = ag.coverage;
  const pctOk = Math.round((cov.verified / cov.total) * 100);
  const pctWarn = Math.round((cov.review_needed / cov.total) * 100);
  const q = ag.queued_question;
  const pq = ag.preview_question;
  const lr = ag.last_receipt;
  const srcTag = lr ? (lr.source === 'cron_exec' ? '<span class="tag live">Scheduled Sprite</span>' : '<span class="tag manual">Manual run</span>') : '<span class="tag">Idle locally</span>';

  return `<section class="card agent-strip" aria-label="Living knowledge agent">
    <div class="agent-head">
      <div class="agent-title"><span class="pulse-dot" aria-hidden="true"></span><strong>Agent brief</strong>${srcTag}</div>
      <span class="fine">${ag.cron_runs} scheduled · ${ag.manual_runs} manual receipt${ag.manual_runs === 1 ? '' : 's'} · ${ag.safety.unapproved_active} unapproved rules active</span>
    </div>
    <p class="agent-why">${E(ag.why_current)}</p>
    <div class="agent-metrics">
      <div class="am"><strong>${cov.verified}/${cov.total}</strong><span>verified on p.${active().version}</span></div>
      <div class="am"><strong>${cov.review_needed}</strong><span>need another look</span></div>
      <div class="am"><strong>${ag.gaps}</strong><span>open gaps queued</span></div>
    </div>
    <div class="coverage-bar" aria-label="Coverage progress">
      ${pctOk ? `<div class="coverage-seg ok" data-pct="${pctOk}"></div>` : ''}
      ${pctWarn ? `<div class="coverage-seg warn" data-pct="${pctWarn}"></div>` : ''}
    </div>
    ${q ? `<div class="agent-nextq"><strong>Waiting for ${E(persona())}:</strong> ${E(short(q.context))} — narrows <b>${q.candidates}</b> possible exceptions at lowest effort. <button type="button" class="link" data-act="open-desk">Answer on desk</button></div>`
      : pq ? `<div class="agent-nextq"><strong>Next question ranked #1:</strong> ${E(short(pq.context))} — splits <b>${pq.candidates}</b> possible exceptions (${pq.yes_split} vs ${pq.no_split}) at effort ${pq.cost}.</div>`
      : `<div class="agent-nextq"><strong>Question queue quiet:</strong> ${state.questions_enabled ? 'No high-value exception left to probe.' : 'Enable exception questions when ready.'}</div>`}
    <div class="agent-foot">
      <div class="btn-row">
        <button type="button" class="btn small ghost" data-act="tick">Run agent now (manual)</button>
        <button type="button" class="link" data-go="book">Full agent log →</button>
      </div>
      <span class="fine">${lr ? `Last: ${E(fmt(lr.at))} (${E(SRC[lr.source] || lr.source)})` : 'Scheduled wakes run via Fly Sprite cron'}</span>
    </div>
  </section>`;
}

function applyCoverageWidths() {
  // Set widths via CSSOM (not inline HTML style attribute) so CSP style-src 'self' stays clean.
  document.querySelectorAll('.coverage-seg[data-pct]').forEach(el => {
    const pct = Number(el.dataset.pct) || 0;
    el.setAttribute('aria-hidden', 'true');
    el.style.width = Math.max(2, Math.min(100, pct)) + '%';
  });
}

/* ---------- Core Practice Cards ---------- */
function caseCard() {
  if (last) {
    const a = last.attempt, ok = a.status === 'SUPPORTED';
    return `<section class="card feedback ${ok ? 'ok' : 'no'}" tabindex="-1">
      <div class="badge">${ok ? `✓ Matches ${E(persona())}’s notebook` : 'Not quite — the notebook says something else'}</div>
      ${picture(a.context, 'small')}
      <p><b>${E(label(a.expected))}.</b><br><span class="muted">${E(facts(a.context).join('. '))}. Page ${a.version} · ${E(provenance(state.versions[a.version - 1] || active()))}.</span></p>
      ${offer() ? `<div class="teaser"><span class="bell" aria-hidden="true">📞</span><div><b>${E(personaTitle())} left a voice note</b> about ${nounPlural()} like this.<br><span class="muted">The notebook only changes when approved.</span></div><button type="button" class="btn" data-act="open-desk">Listen &amp; review</button></div>` : ''}
      <div class="btn-row"><button type="button" class="btn ${offer() ? 'ghost' : ''}" data-act="next">Next ${nounSingle()} →</button></div>
    </section>`;
  }
  const m = pending();
  if (!m) {
    return `<section class="card"><h2>No ${nounSingle()} waiting</h2><p class="muted">Run the agent or open the next ${nounSingle()} right now.</p><button type="button" class="btn" data-act="next">Get a ${nounSingle()}</button></section>`;
  }
  return `<section class="card case">
    <div class="row">
      <div class="kick">${E(purposeLabel(m.purpose))}${m.bridge ? ` <span class="tag moved">changed by page ${active().version}</span>` : ''}</div>
      <span class="tag">Page ${active().version}</span>
    </div>
    <div class="case-body">
      ${picture(m.context)}
      <div>
        <h2>${isRice() ? 'Your turn at the stove.' : 'Your turn.'}</h2>
        <ul class="facts">${facts(m.context).map(f => `<li>${E(f)}</li>`).join('')}</ul>
      </div>
    </div>
    <p class="ask">What would ${E(persona())} do?</p>
    <div class="choices">
      ${['FOLD', 'SCORE', 'REVERSE'].map(a => `<button type="button" class="choice" data-answer="${a}">${E(state.actions[a])}</button>`).join('')}
      <button type="button" class="choice unsure" data-answer="ASK">I’m not sure — I’d ask ${E(persona())}</button>
    </div>
  </section>`;
}

function offer() { return Boolean(state.domain.exception && active().version === 1 && state.attempts.some(a => !a.seed)); }

function changedBanner() {
  const v = active().version;
  if (v < 2 || state.attempts.some(a => !a.seed && a.version === v)) return '';
  const n = cells().filter(changed).length, total = cells().length;
  const old = state.attempts.filter(a => a.status === 'REVIEW_REQUIRED').length;
  const ok = state.attempts.filter(a => a.status === 'SUPPORTED').length;
  const smp = state.attempts.filter(a => a.seed).length;
  return `<section class="card reveal">
    <div class="flip">Page ${v} approved</div>
    <h2><span class="big">${n}</span> of ${total} ${nounPlural()} now work differently.</h2>
    <p>${E(personaTitle())} turned the page. The other ${total - n} stay untouched — including ${ok} earlier decision${ok === 1 ? '' : 's'} that still stand${ok === 1 ? 's' : ''}. <b>${old}</b> need${old === 1 ? 's' : ''} another look because the answer changed.${smp ? ` (${smp} of ${state.attempts.length} are labelled sample history.)` : ''}</p>
    <p class="muted">Next up: two unseen ${nounPlural()} side by side — one this page touches, and its closest neighbour it leaves alone.</p>
  </section>`;
}

function twoPots() {
  const t = state.transfer; if (!t) return '';
  const nm = { SUPPORTED: 'right', NEEDS_PRACTICE: 'try again', NOT_TRIED: 'not yet' };
  const done = t.supported === t.cases.length;
  return `<section class="card twopots">
    <div class="row"><h2>${isRice() ? 'Two pots, one page' : 'Contrast pair'}</h2><span class="tag ${done ? 'ok' : ''}">${t.supported}/2</span></div>
    <div class="pair">${t.cases.map(c => `<div class="slot ${c.status === 'SUPPORTED' ? 'right' : ''}">${picture(c.context, 'small')}<b>${c.role === 'CHANGED' ? 'Page touches this' : 'Page leaves this alone'}</b><span>${nm[c.status]}</span></div>`).join('')}</div>
    <p class="muted">${done ? 'You carried both the new exception and the old habit across the exact boundary.' : 'Only one condition separates these two — proving you learned the boundary, not just the label.'}</p>
  </section>`;
}

function notebookCard() {
  const v = state.versions, r = active(), pages = v.length > 3 ? v.slice(-3) : v;
  const which = r.version === 1 ? 'v1' : null;
  const txt = state.versions.filter(x => !x.revoked).map(x => x.source.text).join(' ');
  return `<section class="card notebook" aria-label="Approved notebook">
    <div class="row">
      <h2 class="kick">${E(personaTitle())}’s notebook</h2>
      <div class="voice">
        <button type="button" class="btn small" data-hear="${which || 'all'}" data-text="${E(txt)}">▶ Hear ${E(persona())}</button>
        <span class="voice-status" role="status"></span>
      </div>
    </div>
    ${v.length > pages.length ? `<p class="muted">${v.length - pages.length} earlier page${v.length - pages.length > 1 ? 's' : ''} in the <button type="button" class="link" data-go="book">Notebook</button>.</p>` : ''}
    ${pages.map(p => notePage(p, p === r)).join('')}
  </section>`;
}

function probeCard() {
  const axes = Object.keys(state.axes), done = axes.every(k => probe[k]);
  return `<section class="card probe">
    <h2>Try to break it</h2>
    <p class="muted">Pick a situation ${E(persona())} never covered. Instead of hallucinating, the agent abstains.</p>
    ${axes.map(k => `<div class="prow"><span>${E(k)}</span>${state.axes[k].concat(['something else']).map(v => `<button type="button" class="chip ${probe[k] === v ? 'on' : ''}" data-probe="${E(k)}" data-v="${E(v)}">${E(v)}</button>`).join('')}</div>`).join('')}
    ${probeOut ? `<div class="probe-out ${probeOut.ask ? 'ask' : ''}">
      <b>${probeOut.ask ? `${E(personaTitle())} never said. I won’t guess.` : E(label(probeOut.answer))}</b><br>
      <span class="muted">${probeOut.ask ? 'The notebook only answers situations it explicitly covers.' : `From page ${active().version}.`}</span>
      ${probeOut.ask ? `<div class="btn-row"><button type="button" class="btn small" data-act="gap">Leave this for ${E(persona())}</button></div>` : ''}
    </div>` : done ? '' : '<p class="fine">Choose one option per row.</p>'}
  </section>`;
}

function map() {
  const axes = Object.keys(state.axes), [a, b, c, d] = axes.map(k => state.axes[k]);
  const att = {}, seed = {};
  state.attempts.forEach(x => { (x.seed ? seed : att)[key(x.context)] = x; });
  const cur = active();
  const cell = ctx => {
    const k = key(ctx), x = att[k], s = seed[k]; let cls = 'empty', sym = '';
    if (x) { const ok = x.status === 'SUPPORTED' && x.response === evalRule(cur, ctx); cls = ok ? 'right' : 'look'; sym = ok ? '✓' : '!'; }
    else if (s) { cls = s.status === 'SUPPORTED' ? 'sample-ok' : 'look sample'; sym = s.status === 'SUPPORTED' ? '·' : '!'; }
    if (pending() && key(pending().context) === k) cls += ' now';
    const isMoved = changed(ctx);
    return `<button type="button" class="cell ${cls} ${isMoved ? 'moved' + (rippleFlash ? ' ripple-pop' : '') : ''} ${mapSel === k ? 'sel' : ''}" data-cell="${k}" aria-label="${E(short(ctx))}${isMoved ? ', changed by latest page' : ''}">${picture(ctx, 'mini')}<i>${sym}</i></button>`;
  };
  let rows = '';
  a.forEach(av => b.forEach(pv => {
    rows += `<div class="rh">${E(av)} · ${E(pv)}</div>` + c.flatMap(cv => d.map(dv => cell({ [axes[0]]: av, [axes[1]]: pv, [axes[2]]: cv, [axes[3]]: dv }))).join('');
  }));
  const colH = c.flatMap(cv => d.map(dv => `<div class="ch">${E(cv)}<br>${E(dv)}</div>`)).join('');
  const n = cells().filter(changed).length;
  const sel = mapSel ? cells().find(x => key(x) === mapSel) : null;
  const detail = sel ? (() => {
    const x = att[mapSel], s = seed[mapSel], ans = evalRule(cur, sel);
    return `<div class="detail"><strong>${E(facts(sel).join('. '))}.</strong><br>Notebook says: <b>${E(label(ans))}</b>${changed(sel) ? ` <span class="tag moved">was “${E(label(evalRule(prev(), sel)))}” before page ${cur.version}</span>` : ''}
      <br><span class="muted">${x ? `Your answer: “${E(label(x.response))}” — ${x.status === 'SUPPORTED' && x.response === ans ? 'matches' : 'needs another look'}.` : s ? `Sample history: “${E(label(s.response))}” (${s.status === 'SUPPORTED' ? 'still stands' : 'needs another look'}).` : 'Not tried yet.'}</span></div>`;
  })() : '';
  return `<section class="card mapcard" aria-label="Sixteen ${nounPlural()}">
    <div class="row"><h2>Sixteen ${nounPlural()}</h2><span class="muted">${n ? `${n} changed by page ${cur.version}` : 'tap any cell'}</span></div>
    <div class="map"><div></div>${colH}${rows}</div>
    <p class="legend"><span class="cell-key right"></span>verified <span class="cell-key look"></span>look again <span class="cell-key sample-ok"></span>sample <span class="cell-key moved"></span>changed by page ${cur.version}</p>
    ${detail}
  </section>`;
}

function passOn() {
  if (!state.attempts.some(a => !a.seed)) return '';
  const tb = [...state.teachbacks].reverse().slice(0, 3);
  const st = { SELF_PRACTICE: 'kept for you', AWAITING_CONTRIBUTOR: `waiting for ${persona()}`, APPROVED: 'approved', NEEDS_ADJUSTMENT: 'needs work', REVIEW_REQUIRED: 'page changed — explain again' };
  return `<section class="card">
    <h2>Pass it on</h2>
    <p class="muted">Explain ${E(persona())}’s rule in your own words — like teaching a cousin.</p>
    <textarea id="teach" maxlength="1000" rows="2" placeholder="${isRice() ? 'Old rice is thirsty, but in a thin pot on a high flame…' : 'In my own words…'}"></textarea>
    ${micUI('teach')}
    <div class="btn-row">
      <button type="button" class="btn ghost small" data-act="teach" data-review="0">Keep for myself</button>
      <button type="button" class="btn small" data-act="teach" data-review="1">Ask ${E(persona())} to check</button>
    </div>
    ${tb.length ? `<ul class="lines">${tb.map(t => `<li><span class="dot ${t.status === 'APPROVED' ? 'on' : ''}"></span><span>“${E(t.text.slice(0, 90))}${t.text.length > 90 ? '…' : ''}”</span> <span class="status-pill ${t.status === 'APPROVED' ? 'ok' : ''}">${E(st[t.status] || t.status)}</span>${t.review_note ? ` <span class="muted">· ${E(t.review_note)}</span>` : ''}</li>`).join('')}</ul>` : ''}
  </section>`;
}

function awayCard() {
  if (!away) return '';
  const t = { practice_prepared: `prepared your next ${nounSingle()}`, question_queued: `picked one question for ${persona()}`, correction: 'approved a new page', question_answered: 'answered the agent’s question', teachback_review: 'reviewed your explanation' };
  return `<section class="card away"><div class="row"><h2>Welcome back</h2><button type="button" class="link" data-act="dismiss-away">dismiss</button></div>
    <p class="muted">Since ${E(fmt(away.since))}, recorded in the log:</p>
    <ul>${away.items.map(i => `<li>${E(SRC[i.source] || VIA[i.source] || i.source)} ${E(t[i.kind] || i.kind)} <small>${E(fmt(i.at))}</small></li>`).join('')}</ul></section>`;
}

function cook() {
  const intro = active().version === 1 && !state.attempts.some(a => !a.seed) && !last;
  const hero = intro
    ? `<section class="hero">
        <p class="eyebrow">${isRice() ? 'A fictional recipe, a real problem' : E(state.domain.title)}</p>
        <h1>${E(personaTitle())} won’t always be there to ask.</h1>
        <p class="lede">${isRice() ? 'Every family recipe hides an “it depends.” Try hers — and watch the notebook learn what she approves.' : 'Conditional know-how stays fragile in one head. Practise it — and watch the notebook track every approved change.'}</p>
      </section>`
    : `<div class="crumb-row"><span class="crumb">${E(state.domain.title)} · page ${active().version}</span><button type="button" class="link" data-go="book">View notebook</button></div>`;
  return `${awayCard()}${hero}${changedBanner()}${caseCard()}${twoPots()}${agentStrip()}${notebookCard()}${map()}${probeCard()}${passOn()}`;
}

/* ---------- Notebook View ---------- */
function bookView() {
  const v = state.versions, cur = active(), pv = prev(), ch = pv ? cells().filter(changed) : [];
  const log = [];
  state.receipts.forEach(r => log.push({ at: r.at, t: r.kind === 'practice_prepared' ? `Prepared next ${nounSingle()}` : `Picked one question for ${persona()}`, by: SRC[r.source] || r.source, real: r.source === 'cron_exec' }));
  state.events.forEach(e => {
    const by = VIA[e.via] || '';
    const t = { correction: `Page ${e.version} approved (${e.changed} ${nounPlural()} changed)`, question_answered: 'Question answered', teachback_review: 'Explanation reviewed', gap_flagged: 'Unsupported situation queued for review' }[e.kind];
    if (t) log.push({ at: e.at, t, by });
  });
  log.sort((a, b) => b.at - a.at);
  const hist = state.attempts.slice().reverse();
  return `<section class="hero small"><p class="eyebrow">Approved record</p><h1>${E(personaTitle())}’s notebook</h1></section>
    <section class="card">${v.map(r => `<div class="pagewrap">${notePage(r, r === cur)}${r.source.media ? `<audio controls src="/api/clip/${E(r.source.media)}"></audio>` : ''}</div>`).join('')}</section>
    ${pv ? `<section class="card"><h2>What page ${cur.version} changed</h2><p class="muted">${ch.length} of ${cells().length} ${nounPlural()}. The other ${cells().length - ch.length} keep their earlier answer and evidence.</p>
      <table class="diff"><thead><tr><th>Situation</th><th>Before</th><th>Now</th></tr></thead><tbody>${ch.map(c => `<tr><td>${E(short(c))}</td><td>${E(label(evalRule(pv, c)))}</td><td><b>${E(label(evalRule(cur, c)))}</b></td></tr>`).join('')}</tbody></table></section>` : ''}
    <section class="card"><h2>Your history</h2>${hist.length ? `<ul class="hist">${hist.map(a => `<li><span class="dot ${a.status === 'SUPPORTED' ? 'on' : 'amber'}"></span><div><b>${E(short(a.context))}</b> <span class="muted">${a.seed ? '· sample history' : ''} · page ${a.version}</span><br>${E(label(a.response))} — ${a.status === 'SUPPORTED' ? 'still stands' : 'needs another look'}</div></li>`).join('')}</ul>` : '<p class="muted">No attempts yet.</p>'}</section>
    <section class="card"><h2>Agent log</h2><p class="muted">Only real recorded actions, strictly separating scheduled Sprite wakes from manual runs.</p>${log.length ? `<ul class="lines">${log.slice(0, 16).map(l => `<li><span class="dot ${l.real ? 'on' : ''}"></span><span>${E(l.t)}</span> <small>${E(l.by)} · ${E(fmt(l.at))}</small></li>`).join('')}</ul>` : '<p class="muted">No logged runs yet.</p>'}</section>
    <section class="card cardprint" id="recipe-card"><h2>${E(state.domain.title)}</h2><p class="hand">${E(v.map(r => r.source.text).join(' '))}</p>
      <p class="muted">Version ${cur.version} · ${v.length} page${v.length > 1 ? 's' : ''} · ${E(provenance(cur))}</p><button type="button" class="btn small ghost noprint" data-act="print">Print this card</button></section>
    <details class="card tech"><summary>Technical details</summary>
      <p class="fine">Current rule hash (SHA-256): <code>${E(cur.hash)}</code>. Question policy: ${E(state.questions.length ? state.questions[state.questions.length - 1].policy : 'not run yet')} — “effort” is a synthetic cost weight, not measured minutes. State schema: 5.</p>
      <button type="button" class="btn small ghost" data-act="export">Download session JSON</button>
    </details>`;
}

/* ---------- Owner's Desk (with Live Rule Ripple Preview) ---------- */
function deskCount() {
  if (!state) return 0;
  return state.questions.filter(q => q.status === 'PENDING').length + state.teachbacks.filter(t => t.status === 'AWAITING_CONTRIBUTOR').length + (state.gaps || []).length + (offer() ? 1 : 0);
}
function deskHTML() {
  const ex = state.domain.exception, cur = active(), q = state.questions.find(x => x.status === 'PENDING');
  const fix = ex && cur.version === 1;
  const init = fix ? ex.when : {}, ans0 = fix ? ex.answer : 'REVERSE', note0 = fix ? ex.note : '';
  const axes = Object.keys(state.axes);
  const tbs = state.teachbacks.filter(t => t.status === 'AWAITING_CONTRIBUTOR');
  return `${TOKEN ? `<p class="lede">You’re the owner of this knowledge. Nothing changes unless you approve it here.</p>`
    : `<div class="demo-banner"><b>Stepping in as ${E(persona())}</b> (demo role-play). In real life ${E(persona())} uses a private phone link asynchronously: <button type="button" class="link" data-act="desk-link">get private link</button>.<div id="link-out" class="link-out" hidden></div></div>`}
    <section class="deskcard">
      <h3>${fix ? `${E(personaTitle())}’s voice note` : 'Add a conditional exception'}</h3>
      ${fix && isRice() ? `<div class="voice"><button type="button" class="btn small" data-hear="note" data-text="${E(ex.note)}">▶ Hear the note</button><span class="voice-status" role="status"></span></div><p class="fine">Prepared fictional note — synthesized when live, never a real family recording.</p>` : ''}
      <label class="lbl" for="c-note">Rule explanation</label>
      <textarea id="c-note" maxlength="1000" rows="3">${E(note0)}</textarea>${micUI('c-note')}
      <div class="lbl">When should the rule change?</div>
      <div class="when"><span>When</span>
        ${axes.map((k, i) => `<select id="c-ax-${i}" aria-label="${E(k)}"><option value="">any ${E(k)}</option>${state.axes[k].map(v => `<option value="${E(v)}" ${init[k] === v ? 'selected' : ''}>${E(v)}</option>`).join('')}</select>`).join('')}
        <span>→</span>
        <select id="c-ans" aria-label="Then do">${['FOLD', 'SCORE', 'REVERSE'].map(a => `<option value="${a}" ${a === ans0 ? 'selected' : ''}>${E(state.actions[a])}</option>`).join('')}</select>
      </div>
      <div class="ripple-box" aria-live="polite">
        <p id="c-preview" class="preview"></p>
        <div id="c-ripple" class="ripple-grid" aria-hidden="true"></div>
        <p id="c-ripple-sub" class="fine"></p>
      </div>
      <p class="fine">You choose the meaning; no AI guesses a rule from free text.</p>
      <button type="button" class="btn big" id="c-approve" data-act="approve">Approve — turn the page</button>
    </section>
    ${q ? `<section class="deskcard"><h3>Agent’s prioritized question</h3><p class="ask2">${E(state.domain.question)}</p>
      <div class="kitchen">${facts(q.context).map(f => `<span>${E(f)}</span>`).join('')}</div>
      <p class="fine">${q.candidates} possible exceptions remain; this answer eliminates the most for the lowest effort. Never activates a rule by itself.</p>
      <div class="btn-row">
        <button type="button" class="btn small" data-q="${q.id}" data-a="YES">Yes — different</button>
        <button type="button" class="btn small ghost" data-q="${q.id}" data-a="NO">No — the usual</button>
        <button type="button" class="btn small ghost" data-q="${q.id}" data-a="UNKNOWN">Not sure</button>
      </div></section>` : ''}
    ${tbs.length ? `<section class="deskcard"><h3>Explanations to check</h3>${tbs.map(t => `<div class="tb"><p class="hand">“${E(t.text)}”</p><input id="rn-${t.id}" maxlength="200" placeholder="Short note (optional)"><div class="btn-row"><button type="button" class="btn small" data-rv="${t.id}" data-d="APPROVED">Approve</button><button type="button" class="btn small ghost" data-rv="${t.id}" data-d="NEEDS_ADJUSTMENT">Needs tweak</button></div></div>`).join('')}</section>` : ''}
    ${(state.gaps || []).length ? `<section class="deskcard"><h3>Uncovered ${nounPlural()}</h3><ul class="lines">${state.gaps.map(g => `<li><span class="dot amber"></span>${E(Object.entries(g.context).map(([k, v]) => v === 'other' ? `${k}: ?` : v).join(' · '))}</li>`).join('')}</ul><p class="fine">The agent refused to guess. Add an exception above if you want to cover these.</p></section>` : ''}
    <section class="deskcard danger"><h3>Withdraw</h3><p class="fine">Stops practice and removes local recordings. External copies cannot be recalled.</p><button type="button" class="btn small ghost" data-act="withdraw">Withdraw this knowledge</button></section>`;
}

function previewCorrection() {
  const p = $('#c-preview'), grid = $('#c-ripple'), sub = $('#c-ripple-sub'), b = $('#c-approve');
  if (!p) return;
  const cond = {};
  Object.keys(state.axes).forEach((k, i) => { const v = $('#c-ax-' + i)?.value; if (v) cond[k] = v; });
  const ans = $('#c-ans')?.value;
  const all = cells();
  const hasCond = Object.keys(cond).length > 0;
  const hitSet = all.map(c => hasCond && Object.entries(cond).every(([k, v]) => c[k] === v) && evalRule(active(), c) !== ans);
  const n = hitSet.filter(Boolean).length;
  const kept = all.length - n;
  const invalidOld = hasCond ? state.attempts.filter(a => a.status === 'SUPPORTED' && Object.entries(cond).every(([k, v]) => a.context[k] === v) && a.expected !== ans).length : 0;
  const validOld = state.attempts.filter(a => a.status === 'SUPPORTED').length - invalidOld;

  p.textContent = hasCond
    ? (n ? `Live impact: ${n} of ${all.length} ${nounPlural()} shift — ${kept} stay untouched.` : 'That matches no rule change yet.')
    : 'Pick at least one condition above to preview the ripple.';
  if (grid) {
    grid.innerHTML = hitSet.map(hit => `<div class="rg-dot ${hit ? 'hit' : hasCond ? 'kept' : ''}"></div>`).join('');
  }
  if (sub) {
    sub.textContent = hasCond && n
      ? `${invalidOld} earlier decision${invalidOld === 1 ? '' : 's'} would need another look · ${validOld} still stand${validOld === 1 ? 's' : ''}.`
      : '';
  }
  if (b) {
    const okNote = Boolean($('#c-note')?.value.trim());
    b.disabled = !n || !okNote;
    b.textContent = b.disabled ? (!hasCond ? 'Select a condition first' : !n ? 'Change must affect ≥1 case' : 'Add a short explanation') : `Approve — turn to Page ${active().version + 1}`;
  }
}

/* ---------- Sheets & Reusability ---------- */
function openSheet(kind) {
  sheet = kind; const el = $('#sheet');
  if (kind === 'desk') el.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${E(deskTitle())}</h2><button type="button" class="x" data-act="close" aria-label="Close">✕</button></div><div class="sheet-body">${deskHTML()}</div>`;
  else el.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">More</h2><button type="button" class="x" data-act="close" aria-label="Close">✕</button></div><div class="sheet-body">${moreHTML()}</div>`;
  sheetOpener = document.activeElement; el.hidden = false; $('#sheet-back').hidden = false;
  document.body.classList.add('locked'); $('#main').inert = true; document.querySelector('.top').inert = true;
  el.querySelector('.x').focus(); previewCorrection();
}
function closeSheet() {
  const was = sheet; sheet = null; $('#sheet').hidden = true; $('#sheet-back').hidden = true;
  document.body.classList.remove('locked'); $('#main').inert = false; document.querySelector('.top').inert = false;
  stopAudio(); if (was) (sheetOpener?.isConnected ? sheetOpener : $(was === 'desk' ? '#desk-btn' : '#more-btn')).focus();
}
function moreHTML() {
  return `<section class="deskcard"><h3>Switch routine (proves reusability)</h3>
    <p class="fine">The exact same versioned engine, ripple preview, and abstention rules run any 4-condition routine.</p>
    <div class="preset-list">
      <div class="preset-item"><div><strong>Nana Rose’s Sunday rice</strong><span class="fine">Kitchen heat &amp; pot thickness</span></div><button type="button" class="btn small ghost" data-tpl="rice">Open</button></div>
      <div class="preset-item"><div><strong>Welcome someone home</strong><span class="fine">Auntie Mae’s hospitality rule</span></div><button type="button" class="btn small ghost" data-tpl="welcome">Open</button></div>
      <div class="preset-item"><div><strong>Author your own routine</strong><span class="fine">4 conditions, 3 actions, zero seed history</span></div><button type="button" class="btn small" data-act="custom">Create</button></div>
    </div></section>
    <section class="deskcard"><h3>What’s real vs. fictional</h3><ul class="plain">
      <li><b>Fictional:</b> ${E(personaTitle())}, the example rule, seeded sample history, and prepared voice note.</li>
      <li><b>Real code:</b> server-enforced desk authority, versioned rule hashes, live ripple diff, contrast pairing, abstention, and honest agent receipts.</li>
      <li><b>Voice:</b> Deepgram Aura-2 / Nova-3 through Fly Sprite connector; falls back cleanly locally.</li>
    </ul></section>
    <section class="deskcard"><h3>Session data</h3><div class="btn-row"><button type="button" class="btn small ghost" data-act="export">Download JSON</button><button type="button" class="btn small ghost" data-act="fresh">Start fresh</button></div></section>`;
}
function customHTML() {
  const f = i => `<div class="cond"><input id="ax-${i}" maxlength="40" placeholder="Condition ${i + 1}"><input id="a-${i}" maxlength="40" placeholder="value A"><input id="b-${i}" maxlength="40" placeholder="value B"></div>`;
  return `<div class="sheet-head"><h2 id="sheet-title">Your own routine</h2><button type="button" class="x" data-act="close" aria-label="Close">✕</button></div><div class="sheet-body">
    <label class="lbl" for="t">Name</label><input id="t" maxlength="100" placeholder="Grandpa’s tea">
    <div class="lbl">Four conditions, two values each</div>${[0, 1, 2, 3].map(f).join('')}
    <div class="lbl">Three actions (3rd reserved for a later exception)</div>
    ${[0, 1, 2].map(i => `<input id="act-${i}" maxlength="150" placeholder="Action ${i + 1}">`).join('')}
    <label class="lbl" for="src">Your starting instruction</label><textarea id="src" maxlength="1000" rows="3"></textarea>${micUI('src')}
    <p class="fine">Fictional or non-sensitive practices only. Creating it approves Page 1.</p>
    <button type="button" class="btn big" data-act="create">Create and start</button></div>`;
}

/* ---------- Render ---------- */
function render() {
  if (!state) return;
  const dl = $('#desk-label'); if (dl) dl.textContent = deskTitle();
  const b = $('#desk-count'), n = deskCount(); b.textContent = n; b.hidden = !n;
  document.querySelectorAll('.tab').forEach(t => { const on = t.dataset.go === tab; t.classList.toggle('active', on); t.setAttribute('aria-current', on ? 'page' : 'false'); });
  if (TOKEN) {
    document.body.classList.add('desk-mode');
    $('#main').innerHTML = `<section class="hero small"><p class="eyebrow">Private page</p><h1>${E(personaTitle())}, this is yours.</h1></section><section class="card notebook">${state.versions.map(r => notePage(r, r === active())).join('')}</section><section class="card desk-inline">${state.revoked ? '<p>This recipe was withdrawn.</p>' : deskHTML()}</section>`;
    previewCorrection(); return;
  }
  if (state.revoked) {
    $('#main').innerHTML = `<section class="hero"><p class="eyebrow">Withdrawn</p><h1>This knowledge was taken back.</h1><p class="lede">Practice is stopped and local recordings were removed.</p><button type="button" class="btn" data-act="fresh">Start a fresh routine</button></section>`;
    return;
  }
  const scroll = window.scrollY;
  $('#main').innerHTML = tab === 'book' ? bookView() : cook();
  applyCoverageWidths();
  if (rippleFlash) { setTimeout(() => { rippleFlash = false; }, 700); }
  window.scrollTo(0, scroll);
  if (sheet === 'desk') {
    const el = $('.sheet-body');
    if (el && !document.activeElement?.closest('#sheet')) el.innerHTML = deskHTML();
    previewCorrection();
  }
}
function go(t) { tab = t; closeSheet(); history.replaceState(null, '', '#' + t); render(); window.scrollTo(0, 0); }

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const t = e.target;
  const g = t.closest('[data-go]'); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const tpl = t.closest('[data-tpl]');
  if (tpl) {
    const x = await post('create_skill', { template: tpl.dataset.tpl, approved: true });
    if (x) { last = null; probe = {}; probeOut = null; mapSel = null; closeSheet(); go('cook'); toast('Switched routine — same engine.'); }
    return;
  }
  const ch = t.closest('.choice');
  if (ch) {
    const m = pending(); if (!m) return;
    const x = await post('attempt', { mission: m.id, response: ch.dataset.answer, why: '' });
    if (x) { last = { attempt: x }; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); const f = $('.feedback'); if (f) f.focus({ preventScroll: true }); }
    return;
  }
  const cl = t.closest('[data-cell]'); if (cl) { mapSel = mapSel === cl.dataset.cell ? null : cl.dataset.cell; return render(); }
  const pr = t.closest('[data-probe]');
  if (pr) {
    probe[pr.dataset.probe] = pr.dataset.v; probeOut = null;
    if (Object.keys(state.axes).every(k => probe[k])) {
      const ctx = Object.fromEntries(Object.keys(state.axes).map(k => [k, probe[k]]));
      const r = await post('boundary', { context: ctx });
      if (r) probeOut = { ask: r.result === 'ASK', answer: r.result };
    }
    return render();
  }
  const hr = t.closest('[data-hear]'); if (hr) { const which = hr.dataset.hear === 'all' ? 'v1' : hr.dataset.hear; return hear(which, hr.dataset.text, hr); }
  const mic = t.closest('[data-mic]'); if (mic) return record(mic.dataset.mic, mic);
  const qa = t.closest('[data-q]'); if (qa) { if (await post('answer_question', { question: qa.dataset.q, answer: qa.dataset.a, approved: true }) !== undefined) { toast('Answer saved — agent narrowed candidate patterns.'); render(); openSheet('desk'); } return; }
  const rv = t.closest('[data-rv]'); if (rv) { if (await post('review', { id: rv.dataset.rv, approved: true, decision: rv.dataset.d, note: $('#rn-' + rv.dataset.rv)?.value || '' }) !== undefined) { render(); openSheet('desk'); } return; }
  const a = t.closest('[data-act]'); if (!a) { if (t.id === 'sheet-back') closeSheet(); return; }
  const act = a.dataset.act;
  if (act === 'close') return closeSheet();
  if (act === 'open-desk') return openSheet('desk');
  if (act === 'dismiss-away') { away = null; return render(); }
  if (act === 'next') { last = null; const x = await post('next'); if (x === null) toast('All bounded cases completed.'); return render(); }
  if (act === 'tick') { const x = await post('manual_tick'); if (x) { toast(x.queued ? 'Agent ran — logged as manual.' : 'Nothing new to prepare right now.'); render(); } return; }
  if (act === 'gap') {
    const ctx = Object.fromEntries(Object.keys(state.axes).map(k => [k, state.axes[k].includes(probe[k]) ? probe[k] : 'other']));
    if (await post('flag_gap', { context: ctx })) { toast(`Left for ${persona()}. Agent won’t guess.`); render(); }
    return;
  }
  if (act === 'teach') {
    const text = $('#teach').value; if (!text.trim()) return toast('Write a sentence first.');
    if (await post('teachback', { text, clip: audioId, request_review: a.dataset.review === '1' })) { audioId = null; toast(a.dataset.review === '1' ? `Sent to ${persona()}.` : 'Saved.'); render(); }
    return;
  }
  if (act === 'approve') {
    const condition = {}; Object.keys(state.axes).forEach((k, i) => { const v = $('#c-ax-' + i).value; if (v) condition[k] = v; });
    const x = await post('correct', { condition, answer: $('#c-ans').value, note: $('#c-note').value, approved: true, version: active().version, clip: audioId });
    if (x) { audioId = null; last = null; mapSel = null; rippleFlash = true; if (!TOKEN) { closeSheet(); tab = 'cook'; history.replaceState(null, '', '#cook'); } toast('Page turned — only affected situations changed.'); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    return;
  }
  if (act === 'desk-link') {
    const x = await post('desk_link');
    if (x?.token) { const url = `${location.origin}/nana/${x.token}`, o = $('#link-out'); o.hidden = false; o.innerHTML = `<input readonly value="${E(url)}" aria-label="Private link"><span class="fine">Keep private; anyone with this link can approve changes.</span>`; o.querySelector('input').select(); }
    return;
  }
  if (act === 'withdraw') { if (confirm('Withdraw this knowledge? Practice stops and recordings are deleted.')) { if (await post('revoke', { confirmed: true })) { closeSheet(); render(); } } return; }
  if (act === 'export') { const u = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = 'home-tongue-notebook.json'; l.click(); URL.revokeObjectURL(u); return; }
  if (act === 'print') return window.print();
  if (act === 'fresh') { if (!confirm('Start a fresh fictional session?')) return; const x = await post('create_skill', { template: 'rice', approved: true }); if (x) { last = null; probe = {}; probeOut = null; mapSel = null; closeSheet(); go('cook'); } return; }
  if (act === 'custom') { $('#sheet').innerHTML = customHTML(); return; }
  if (act === 'create') {
    const x = await post('create_skill', { template: 'custom', approved: true, title: $('#t').value, axes: [0, 1, 2, 3].map(i => ({ name: $('#ax-' + i).value, a: $('#a-' + i).value, b: $('#b-' + i).value })), actions: [0, 1, 2].map(i => $('#act-' + i).value), source: $('#src').value, clip: audioId });
    if (x) { last = null; probe = {}; probeOut = null; mapSel = null; audioId = null; closeSheet(); go('cook'); }
    return;
  }
});

document.addEventListener('input', e => { if (e.target.closest('#sheet, .desk-inline')) previewCorrection(); });
document.addEventListener('change', e => { if (e.target.closest('#sheet, .desk-inline')) previewCorrection(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheet) closeSheet();
  if (e.key === 'Tab' && sheet) {
    const f = [...$('#sheet').querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});
$('#desk-btn').addEventListener('click', () => openSheet('desk'));
$('#more-btn').addEventListener('click', () => openSheet('more'));
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if ((h === 'cook' || h === 'book') && h !== tab) go(h); });
if (location.hash === '#book') tab = 'book';
load().catch(e => { $('#main').innerHTML = `<p class="loading">Couldn’t open the notebook. ${E(e.message)}</p>`; });
