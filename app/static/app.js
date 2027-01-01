'use strict';

let state, csrf, view = 'practice', role = 'learner', selected = null, busy = false;
let boundaryResult = null, boundaryOpen = false, audioId = null;
let recorder = null, recordTimer = null, activeStream = null, narrationURL = null, narrationStatus = '';

const VIEWS = new Set(['practice', 'impact', 'handoff', 'create']);
const $ = s => document.querySelector(s);
const E = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => new Date(t * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const tag = (t, k = '') => `<span class="tag ${k}">${E(t)}</span>`;
const btn = (t, id, kind = '', extra = '') => `<button type="button" class="btn ${kind}" id="${id}" ${extra}>${E(t)}</button>`;
const navBtn = (t, target, kind = '') => `<button type="button" class="btn ${kind}" data-nav="${target}">${E(t)}</button>`;
const panel = (s, k = '') => `<section class="panel ${k}">${s}</section>`;
const title = (label, h, p) => `<div class="eyebrow">${E(label)}</div><h1>${E(h)}</h1><p class="intro">${E(p)}</p>`;
const context = c => `<div class="context">${Object.entries(c).map(([k, v]) => `<div><small>${E(k)}</small><strong>${E(v)}</strong></div>`).join('')}</div>`;
const active = () => state.versions[state.versions.length - 1];
const latest = () => state.missions.find(m => m.status === 'PENDING');
const actionLabel = a => state.actions[a] || 'Withdrawn';
const statusLabel = s => ({
  SUPPORTED: 'Supported',
  NEEDS_REVIEW: 'Needs review',
  REVIEW_REQUIRED: 'Review required',
  REVOKED: 'Withdrawn',
  SELF_PRACTICE: 'Saved for self',
  AWAITING_CONTRIBUTOR: 'Awaiting Contributor',
  APPROVED: 'Approved',
  NEEDS_ADJUSTMENT: 'Needs adjustment'
}[s] || s.replaceAll('_', ' '));

function toast(t) {
  const box = $('#toast');
  box.textContent = t;
  box.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => box.classList.remove('show'), 4000);
}

function on(id, fn) {
  const el = $('#' + id);
  if (el) el.addEventListener('click', fn);
}

function stopMedia() {
  if (narrationURL) { URL.revokeObjectURL(narrationURL); narrationURL = null; }
  narrationStatus = '';
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (recorder?.state === 'recording') recorder.stop();
}

function hashToView() {
  const h = window.location.hash.replace(/^#/, '').trim();
  return VIEWS.has(h) ? h : 'practice';
}

function setRole(next) {
  if (next !== 'learner' && next !== 'contributor') return;
  role = next;
  try { sessionStorage.setItem('ht_role', role); } catch (_) {}
  render();
  toast(role === 'contributor' ? 'Demo role: Contributor (can approve rule changes & reviews).' : 'Demo role: Learner (practise independently).');
}

function nav(v, pushHash = true) {
  if (!VIEWS.has(v)) v = 'practice';
  stopMedia();
  view = v;
  selected = null;
  audioId = null;
  if (pushHash && window.location.hash !== '#' + v) {
    history.replaceState(null, '', '#' + v);
  }
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function acceptState(x) {
  if (!x.state?.domain || !x.state?.learning || !('transfer' in x.state)) {
    throw Error('The browser received an older application response. Reload this preview.');
  }
  state = x.state;
  if (x.csrf) csrf = x.csrf;
}

async function refresh() {
  const r = await fetch('/api/state?schema=4', { cache: 'no-store' });
  const x = await r.json();
  if (!r.ok) throw Error(x.error || 'Could not load state');
  acceptState(x);
  render();
}

async function post(action, p = {}) {
  if (busy) return undefined;
  busy = true;
  document.querySelectorAll('main button').forEach(b => b.disabled = true);
  try {
    const r = await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-HT-CSRF': csrf },
      body: JSON.stringify({ action, request_id: crypto.randomUUID(), ...p })
    });
    const x = await r.json();
    if (!r.ok) throw Error(x.error || 'Request failed');
    acceptState(x);
    return x.result;
  } catch (e) {
    toast(e.message);
    return undefined;
  } finally {
    busy = false;
    document.querySelectorAll('main button').forEach(b => b.disabled = false);
  }
}

function speak() {
  if (!('speechSynthesis' in window)) {
    toast('Device voice unavailable; read the approved instruction above.');
    return;
  }
  const u = new SpeechSynthesisUtterance(active().source.text);
  u.lang = 'en-US';
  u.rate = 0.94;
  const voices = speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('en'));
  const preferred =
    voices.find(v => /premium|enhanced|natural|neural/i.test(v.name) && v.localService) ||
    voices.find(v => /samantha|ava|allison|serena/i.test(v.name) && v.localService) ||
    voices.find(v => v.lang === 'en-US' && v.localService);
  if (preferred) u.voice = preferred;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function demoNarrationAvailable() {
  const r = active();
  return state.domain.title === 'Welcome someone into our home' && r.version === 1 && r.source.kind === 'fictional fixture' && !r.source.media;
}

async function narrate() {
  const b = $('#natural-voice'), slot = $('#narration');
  if (!b || !slot) return;
  b.disabled = true;
  narrationStatus = 'Preparing fictional AI demo voice…';
  slot.textContent = narrationStatus;
  try {
    const response = await fetch('/api/narration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-HT-CSRF': csrf, 'X-HT-Narration': 'demo-only' },
      body: '{}'
    });
    if (!response.ok) {
      const x = await response.json();
      throw Error(x.error || 'AI voice unavailable');
    }
    if (narrationURL) URL.revokeObjectURL(narrationURL);
    narrationURL = URL.createObjectURL(await response.blob());
    if (!$('#narration')) return;
    const target = $('#narration');
    target.textContent = 'AI demo voice (Deepgram Aura-2, fictional sample — not a family recording)';
    const player = document.createElement('audio');
    player.controls = true;
    player.src = narrationURL;
    target.appendChild(player);
    player.play().catch(() => {});
  } catch (e) {
    narrationStatus = /device voice/i.test(e.message) ? `${e.message}.` : `${e.message} — use Device voice above.`;
    if ($('#narration')) $('#narration').textContent = narrationStatus;
    toast('AI voice unavailable — use device voice.');
  } finally {
    if ($('#natural-voice')) $('#natural-voice').disabled = false;
  }
}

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

function scene(c) {
  if (state.domain.title === 'Welcome someone into our home' && c['guest preference'] && c.room) {
    return `<p class="scenario-story">A guest arrives ${c.arrival === 'unexpected' ? 'without notice' : 'as expected'} for a ${E(c.visit)} visit. They prefer ${c['guest preference'] === 'quiet' ? 'quiet' : 'conversation'}, and the room is ${E(c.room)}. What would you do first?</p>`;
  }
  return '<p class="scenario-story">Consider these four conditions together. What would you do first?</p>';
}

function ruleCard() {
  const r = active();
  const hasMedia = Boolean(r.source.media);
  const canAI = demoNarrationAvailable();
  return `<section class="rule-card" aria-label="Approved instruction">
    <div class="row">
      <div class="eyebrow">Approved instruction · v${r.version}</div>
      ${tag(role === 'contributor' ? 'Contributor view' : 'Human approved')}
    </div>
    <blockquote class="source-quote">${E(r.source.text)}</blockquote>
    <div class="audio-bar">
      ${hasMedia ? `<audio controls src="/api/clip/${E(r.source.media)}"></audio>` : btn('Device voice', 'listen', 'rule-audio-btn')}
      ${canAI ? btn('AI demo voice', 'natural-voice', 'rule-audio-btn') : ''}
    </div>
    <p class="audio-note">${E(hasMedia ? 'Recorded source clip.' : canAI ? 'Fictional example · AI demo voice uses Deepgram Aura-2 when live; Device voice works offline.' : 'Device voice reads the current approved rule aloud.')}</p>
    <div id="narration" class="narration" role="status">${narrationURL ? 'AI demo voice ready — press Device voice or play again.' : E(narrationStatus)}</div>
  </section>`;
}

function progress() {
  const r = active(), l = state.learning;
  const seeded = state.attempts.filter(a => a.seed).length;
  const seededReview = state.attempts.filter(a => a.seed && a.status === 'REVIEW_REQUIRED').length;
  return panel(`<div class="solo-status">
    <div>
      <strong>Your session progress · v${r.version}</strong>
      <p class="sub">${seeded ? `${seeded} seeded demo decision${seeded === 1 ? '' : 's'} shown separately in Rule & Impact${seededReview ? ` (${seededReview} flagged for review)` : ''}.` : 'No seeded history in this custom practice.'}</p>
    </div>
    <div class="solo-count">
      <strong>${l.supported}/${l.total}</strong>
      <small>Supported by v${r.version}</small>
    </div>
  </div>
  <progress class="learning-bar" max="${l.total}" value="${l.supported}" aria-label="Current decisions supported by approved rule"></progress>
  <div class="status-line">
    <span>${l.needs_practice} of your decisions to revisit</span>
    <span>${l.pending_review || l.pending_question ? 'Contributor input pending · practice stays open' : 'Practice independently at your pace'}</span>
  </div>`);
}

function transferCard(showAction = false) {
  const t = state.transfer;
  if (!t) return '';
  const both = t.supported === t.cases.length;
  const diff = Object.keys(t.cases[0].context).filter(k => t.cases[0].context[k] !== t.cases[1].context[k]);
  return panel(`<div class="row">
    <div>
      <div class="eyebrow">Transfer check · v${t.from_version} → v${t.version}</div>
      <h2>Two contrasting cases</h2>
    </div>
    ${tag(both ? 'Both supported' : `${t.supported}/2 supported`, both ? '' : 'warn')}
  </div>
  <p>One unseen case needs the updated rule; the closest neighbour still follows the original rule.</p>
  <div class="contrast-delta">Only difference: ${E(diff.join(' · '))}</div>
  <div class="contrast-pair">
    ${t.cases.map((c, i) => `<div class="contrast-case ${c.status === 'SUPPORTED' ? 'passed' : ''}">
      <small>CASE ${i === 0 ? 'A · Changed' : 'B · Unchanged'}</small>
      <strong>${E(Object.entries(c.context).filter(([k]) => diff.includes(k)).map(([k, v]) => `${k}: ${v}`).join(' · '))}</strong>
      <span>${E(Object.entries(c.context).filter(([k]) => !diff.includes(k)).map(([, v]) => v).join(' · '))}</span>
      <span>${E(c.status === 'SUPPORTED' ? 'Matches approved rule' : c.status === 'NEEDS_PRACTICE' ? 'Needs another try' : 'Not tried yet')}</span>
    </div>`).join('')}
  </div>
  ${showAction ? `<div class="spacer"></div><div class="btn-row">${navBtn('Try the next case in Practice', 'practice')}${navBtn('Teach it back', 'handoff', 'secondary')}</div>` : ''}`, 'transfer-card');
}

function boundaryCard() {
  return panel(`<div class="row">
    <div>
      <h3>Not every situation is covered.</h3>
      <p class="sub">When a condition falls outside the approved record, the app must abstain instead of guessing.</p>
    </div>
    ${btn(boundaryOpen ? 'Hide test' : 'Test unsupported case', 'toggle-boundary', 'weak')}
  </div>
  ${boundaryOpen ? `<div class="spacer"></div>
    <p class="sub">Try asking the rule engine about a situation with an unapproved condition:</p>
    <div class="spacer"></div>
    <div class="btn-row">
      <button type="button" class="btn secondary boundary-try" data-case="unknown">Unknown condition ("guest mood: unknown")</button>
      <button type="button" class="btn secondary boundary-try" data-case="missing">Missing condition (incomplete context)</button>
    </div>
    ${boundaryResult ? `<div class="boundary-result">
      <div class="row">
        <strong>Outside the approved record</strong>
        <button type="button" class="btn weak btn-sm" id="dismiss-boundary">Dismiss</button>
      </div>
      <p class="boundary-msg">${E(actionLabel(boundaryResult.result))}</p>
      <p class="sub boundary-meta">Tested: ${E(boundaryResult.label)} · Result: abstained safely without inventing a rule.</p>
    </div>` : ''}` : ''}`, 'boundary-panel');
}

function practice() {
  const m = latest(), last = state.attempts.filter(a => !a.seed).at(-1), r = active();
  const headline =
    m?.purpose === 'CONTRAST_CONTROL' ? 'Try the neighbouring case' :
    m?.bridge ? 'Apply the updated rule' :
    m?.purpose === 'TARGETED_PRACTICE' ? 'Try the principle again' :
    m?.purpose === 'RECHECK' ? 'Recheck a previous decision' :
    m?.purpose === 'REHEARSAL' ? 'Practise an illustrated case' :
    'What would you do?';

  const badge =
    m?.purpose === 'CONTRAST_CONTROL' ? 'Contrast case' :
    m?.bridge ? 'New case after correction' :
    m?.purpose === 'TARGETED_PRACTICE' ? 'Targeted practice' :
    m?.purpose === 'RECHECK' ? 'Recheck' :
    m?.purpose === 'REHEARSAL' ? 'Rehearsal' :
    'New situation';

  return `<div class="practice-head">
    <div>
      <div class="eyebrow">Living knowledge practice</div>
      <h1>${E(state.domain.title)}.</h1>
      <p>Read the approved rule below, decide on a new situation, then switch to Contributor to see how one correction updates only what it affects.</p>
    </div>
    ${navBtn('Rule & Impact →', 'impact', 'weak')}
  </div>` +
  ruleCard() +
  (m ? panel(`<div class="row">
      <h2>${headline}</h2>
      ${tag(badge, m.bridge ? 'warn' : '')}
    </div>
    ${scene(m.context)}
    ${context(m.context)}
    <div class="decisions" role="group" aria-label="Choose your action">
      ${Object.entries(state.actions).map(([k, v]) => `<button type="button" class="choice ${selected === k ? 'selected' : ''}" data-answer="${k}" aria-pressed="${selected === k}"><span class="dot" aria-hidden="true"></span>${E(v)}</button>`).join('')}
    </div>
    <details class="fold">
      <summary>Explain your choice (optional)</summary>
      <label class="label" for="why">In your own words</label>
      <textarea id="why" placeholder="I would… because…"></textarea>
      ${recordUI('why')}
    </details>
    ${btn('Submit decision', 'submit', 'wide')}`) :
  panel(`<h2>${last ? 'Decision recorded' : 'No pending case'}</h2>
    ${last ? `<div class="result ${last.status === 'SUPPORTED' ? '' : 'warn'}">
      <strong>${last.status === 'SUPPORTED' ? 'Matches the approved instruction' : 'This choice needs another try'}</strong>
      <p>You chose: ${E(actionLabel(last.response))}</p>
      <p>Approved action: ${E(actionLabel(last.expected))}</p>
    </div>` : ''}
    <div class="btn-row">
      ${btn('Next case', 'next')}
      ${navBtn('Rule & Impact', 'impact', 'secondary')}
      ${navBtn('Teach it back', 'handoff', 'weak')}
    </div>`)) +
  transferCard(false) +
  progress() +
  boundaryCard() +
  panel(`<div class="row">
    <div>
      <h3>${state.questions.some(q => q.status === 'PENDING') ? 'A follow-up question is ready' : 'Background practice agent'}</h3>
      <p class="sub">${state.questions.some(q => q.status === 'PENDING') ? 'The Contributor can answer later; your practice continues uninterrupted.' : 'Prepares new cases and selects one high-value question when requested.'}</p>
    </div>
    ${navBtn(state.questions.some(q => q.status === 'PENDING') ? 'View question' : 'Open Teach & Agent', 'handoff', 'weak')}
  </div>`);
}

function impact() {
  const r = active(), old = state.versions.at(-2), all = cells();
  const changed = old ? all.filter(c => evalRule(old, c) !== evalRule(r, c)) : [];
  const affected = state.attempts.filter(a => a.status === 'REVIEW_REQUIRED');
  const retained = state.attempts.filter(a => a.status === 'SUPPORTED');
  const ex = state.domain.exception;

  return title('Rule & Impact', old ? `Version ${old.version} → ${r.version}: what changed.` : 'One rule. Every affected decision.', 'Only an approved Contributor edit can change this rule. Past decisions keep their original version; only affected ones require review.') +
  (role === 'learner'
    ? panel(`<div><strong>Viewing as Learner (read-only)</strong><p class="sub">Switch to Contributor (demo) to approve a condition exception or withdraw this source.</p></div>${btn('Switch to Contributor (demo)', 'switch-contributor', 'secondary')}`, 'role-banner')
    : panel(`<div><strong>Contributor mode (fictional sandbox)</strong><p class="sub">You can approve a correction below. Only the scenarios matching your condition will change.</p></div>${btn('Back to Learner view', 'switch-learner', 'weak')}`, 'role-banner contributor')) +
  (changed.length ? panel(`<div class="eyebrow">Correction impact · v${old.version} → v${r.version}</div>
    <div class="grid impact">
      <div><small>Before (v${old.version})</small><h3>${E(actionLabel(evalRule(old, changed[0])))}</h3></div>
      <div><small>Now (v${r.version})</small><h3>${E(actionLabel(evalRule(r, changed[0])))}</h3></div>
    </div>
    <p><strong>${changed.length} of ${all.length}</strong> scenarios changed. The other ${all.length - changed.length} kept their original rule.</p>
    <div class="spacer"></div>
    <div class="btn-row">${navBtn('Practise the updated cases', 'practice')}</div>`, 'soft') : '') +
  transferCard(true) +
  `<div class="grid">
    ${panel(`<div class="stat warn">${affected.length}</div><h3>Review required</h3><p class="sub">Previously supported decisions whose answer changed under v${r.version}.</p>`)}
    ${panel(`<div class="stat">${retained.length}</div><h3>Still supported</h3><p class="sub">Decisions that remain valid under their original version.</p>`)}
  </div>` +
  panel(`<div class="row"><h2>All ${all.length} scenarios</h2>${tag('v' + r.version)}</div>
    <p class="sub">Green = unchanged · Amber = changed by the latest correction.</p>
    <div class="map">${all.map(c => `<div class="cell ${old && evalRule(old, c) !== evalRule(r, c) ? 'changed' : ''}" title="${E(Object.entries(c).map(([k, v]) => `${k}: ${v}`).join(', '))}"><span>${E(Object.values(c).join(' · '))}</span></div>`).join('')}</div>
    ${changed.length ? `<details class="fold"><summary>List the ${changed.length} changed scenario${changed.length === 1 ? '' : 's'}</summary>${changed.map(c => `<div class="rule-row"><div><strong>${E(Object.values(c).join(' · '))}</strong><p class="sub">${E(actionLabel(evalRule(old, c)))} → ${E(actionLabel(evalRule(r, c)))}</p></div>${tag('Changed', 'warn')}</div>`).join('')}</details>` : ''}`) +
  (role === 'contributor' ? panel(`<div class="eyebrow">Contributor action</div>
    <h2>Approve a condition exception</h2>
    <p class="sub">${ex ? 'Try the pre-filled fictional exception, or pick your own conditions.' : 'Select the conditions that require a different action.'}</p>
    <div class="spacer"></div>
    <div class="grid">${Object.entries(state.axes).map(([k, vs], i) => `<label><span class="label">${E(k)}</span><select id="cond-${i}"><option value="">Any</option>${vs.map(v => `<option value="${E(v)}" ${ex?.when[k] === v ? 'selected' : ''}>${E(v)}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="spacer"></div>
    <label class="label" for="correction-action">New authorized action</label>
    <select id="correction-action">${Object.entries(state.actions).map(([k, v]) => `<option value="${k}" ${k === 'REVERSE' ? 'selected' : ''}>${E(v)}</option>`).join('')}</select>
    <div class="spacer"></div>
    <label class="label" for="note">Explain why the action changes</label>
    <textarea id="note">${E(ex?.note || '')}</textarea>
    <details class="fold"><summary>Record the correction instead (optional)</summary>${recordUI('note')}</details>
    <div class="spacer"></div>
    <label class="check"><input type="checkbox" id="approve">I approve this rule for this fictional practice and have checked its meaning.</label>
    <div class="spacer"></div>
    ${btn('Approve & see what changes', 'correct', 'wide')}`) : '') +
  panel(`<h2>Decision history</h2>
    <p class="sub">Distinguishes seeded demo history from your own attempts.</p>
    <div class="spacer"></div>
    ${[...state.attempts].reverse().map(a => `<div class="history-row">
      <div>
        <strong>${E(Object.values(a.context).join(' · '))}</strong>
        ${a.clip ? `<audio controls src="/api/clip/${E(a.clip)}"></audio>` : ''}
        <p class="sub">${E(actionLabel(a.response))} · v${a.version} · ${a.seed ? 'seeded demo history' : 'your session'}</p>
      </div>
      ${tag(statusLabel(a.status), a.status === 'SUPPORTED' ? '' : 'warn')}
    </div>`).join('')}`) +
  (role === 'contributor' ? panel(`<h3>Withdraw this contribution</h3>
    <p class="sub">Blocks future practice and removes local recordings and active derived text. External snapshots are not guaranteed erased.</p>
    <div class="spacer"></div>
    ${btn('Withdraw source', 'revoke', 'danger')}`, 'danger') : '');
}

function handoff() {
  const q = state.questions.find(x => x.status === 'PENDING');
  const r = active();
  const auditSummary = `${state.versions.length} rule version${state.versions.length === 1 ? '' : 's'} · ${state.receipts.length} worker receipt${state.receipts.length === 1 ? '' : 's'} · ${state.hypothesis_count} candidate patterns`;

  return title('Teach & Agent', 'Teach the next person.', 'Explain the approved principle in your own words. Save it for yourself or request Contributor review — neither blocks your practice.') +
  panel(`<h2>Your teach-back</h2>
    <p class="sub">Imagine explaining this routine to someone who has never tried it.</p>
    <div class="spacer"></div>
    <label class="label" for="teach">Your explanation</label>
    <textarea id="teach" placeholder="When… I would… because…"></textarea>
    <details class="fold"><summary>Record your explanation (optional)</summary>${recordUI('teach')}</details>
    <div class="spacer"></div>
    <div class="btn-group">
      ${btn('Save my practice', 'teachback')}
      ${btn('Save & request review', 'teachback-review', 'secondary')}
    </div>
    <p class="footnote">Saving an explanation does not certify practical mastery.</p>`) +
  panel(`<div class="row"><h2>Saved explanations</h2>${tag(role === 'contributor' ? 'Contributor review active' : 'Learner view', role === 'contributor' ? 'warn' : 'neutral')}</div>
    ${state.teachbacks.length ? state.teachbacks.map(t => `<div class="history-row">
      <div>
        <p class="ink-text">${E(t.text)}</p>
        ${t.clip ? `<audio controls src="/api/clip/${E(t.clip)}"></audio>` : ''}
        <p class="sub">v${t.version} · ${E(statusLabel(t.status))}</p>
        ${t.review_note ? `<p class="sub">Note: ${E(t.review_note)}</p>` : ''}
      </div>
      ${t.status === 'SELF_PRACTICE' && t.version === r.version ? `<button type="button" class="btn weak ask-review" data-id="${t.id}">Request review</button>` : ''}
      ${t.status === 'AWAITING_CONTRIBUTOR'
        ? (role === 'contributor'
            ? `<div class="review-controls">
                <label class="label">Contributor feedback (optional)<textarea id="review-${t.id}" maxlength="500"></textarea></label>
                <div class="btn-row">
                  <button type="button" class="btn review" data-id="${t.id}" data-decision="APPROVED">Approve</button>
                  <button type="button" class="btn secondary review" data-id="${t.id}" data-decision="NEEDS_ADJUSTMENT">Needs adjustment</button>
                </div>
              </div>`
            : `<button type="button" class="btn weak switch-to-contrib-inline">Switch to Contributor to review</button>`)
        : ''}
    </div>`).join('') : '<p class="sub">No explanation saved yet.</p>'}`) +
  panel(`<div class="row"><h2>One useful follow-up question</h2>${tag('Agent queue')}</div>
    <p class="sub">${state.questions_enabled ? 'The agent can propose one high-value question for the contributor to clarify an exception.' : 'Question exploration is paused until you request it.'}</p>
    ${q ? `${context(q.context)}
      <p class="ink-text"><strong>${E(state.domain.question)}</strong></p>
      <p class="sub">Answering narrows candidate patterns without automatically activating any rule.</p>
      <div class="spacer"></div>
      ${role === 'contributor'
        ? `<label class="check"><input type="checkbox" id="qapprove">I confirm my answer as the demo Contributor.</label>
           <div class="spacer"></div>
           <div class="btn-row">${['YES', 'NO', 'UNKNOWN'].map(v => `<button type="button" class="btn weak qanswer" data-q="${q.id}" data-answer="${v}">${v}</button>`).join('')}</div>`
        : `<button type="button" class="btn weak switch-to-contrib-inline">Switch to Contributor to answer</button>`}`
    : `<div class="spacer"></div>
       ${state.questions_enabled ? btn('Prepare question now (manual)', 'manual', 'secondary') : btn('Enable follow-up questions', 'request-question', 'secondary')}
       <p class="footnote">Manual preparation is recorded separately from scheduled Fly worker runs.</p>`}`) +
  `<details class="fold">
    <summary>Audit &amp; technical details (${E(auditSummary)})</summary>
    <div class="spacer"></div>
    ${q ? `<p class="sub"><strong>Active question policy:</strong> ${E(q.policy.replaceAll('_', ' '))} · Information gain ${q.gain} bits · synthetic effort ${q.cost} units · ${q.candidates} candidate patterns (synthetic weights, not measured minutes).</p><div class="spacer"></div>` : `<p class="sub"><strong>Candidate patterns remaining:</strong> ${state.hypothesis_count} (synthetic effort weights, not measured minutes).</p><div class="spacer"></div>`}
    <h3>Execution evidence</h3>
    ${state.receipts.length ? [...state.receipts].reverse().map(x => `<div class="history-row"><div><strong>${E(x.source === 'cron_exec' ? 'Scheduled worker execution' : 'Manual UI execution')} · ${E(x.kind === 'practice_prepared' ? 'Practice prepared' : 'Question queued')}</strong><p class="sub">${E(fmt(x.at))} · v${x.version}</p></div>${tag(x.source, 'neutral')}</div>`).join('') : '<p class="sub">No background or manual job receipt yet for this session.</p>'}
    <div class="spacer"></div>
    <h3>Source versions &amp; integrity hashes</h3>
    ${[...state.versions].reverse().map(x => `<div class="rule-row"><div><strong>Version ${x.version}</strong><p class="sub">${E(x.source.text)}</p><p class="mono">SHA-256 ${E(x.hash.slice(0, 16))}…</p></div>${tag(x === r ? 'Current' : 'Historical', 'neutral')}</div>`).join('')}
    <div class="spacer"></div>
    <div class="btn-row">
      ${btn('Refresh evidence', 'reload', 'weak')}
      ${btn('Export session JSON', 'export', 'weak')}
    </div>
  </details>`;
}

function create() {
  return title('Create a practice', 'Start with what you know.', 'Reopen the fictional welcome example or author your own safe, fictional routine. No real family data.') +
  panel(`<div class="row">
    <div>
      <h2>Welcome someone into our home</h2>
      <p class="sub">The default fictional routine with a prepared v1 → v2 exception.</p>
    </div>
    ${btn('Open example', 'welcome')}
  </div>
  <p class="footnote">Opens a separate sandbox session.</p>`) +
  panel(`<h2>Author a new practice</h2>
    <p class="sub">Four two-value conditions create 16 testable situations. You control the initial rule and every correction.</p>
    <div class="spacer"></div>
    <label class="label" for="skill-title">Practice title</label>
    <input id="skill-title" type="text" maxlength="100" placeholder="A safe, fictional household routine">
    <div class="spacer"></div>
    <h3>Conditions</h3>
    <p class="sub">Condition 1 sets the two initial actions; the others can become exceptions later.</p>
    ${[0, 1, 2, 3].map(i => `<div class="author-row">
      <label><span class="label">Condition ${i + 1}</span><input type="text" maxlength="40" id="axis-${i}" placeholder="${['Preference', 'Time', 'Setting', 'Material'][i]}"></label>
      <label><span class="label">Value A</span><input type="text" maxlength="40" id="a-${i}"></label>
      <label><span class="label">Value B</span><input type="text" maxlength="40" id="b-${i}"></label>
    </div>`).join('')}
    <div class="spacer"></div>
    <h3>Actions</h3>
    ${['When condition 1 is A', 'When condition 1 is B', 'Alternative action for a later correction'].map((l, i) => `<label class="label" for="act-${i}">${l}</label><input type="text" maxlength="150" id="act-${i}"><div class="spacer"></div>`).join('')}
    <label class="label" for="new-source">Your instruction in your own words</label>
    <textarea id="new-source" maxlength="1000" placeholder="Explain the two initial actions and why they matter."></textarea>
    <details class="fold"><summary>Record your instruction (optional)</summary>${recordUI('new-source')}</details>
    <div class="spacer"></div>
    <label class="check"><input type="checkbox" id="new-approve">I authorize these two initial rules for this fictional practice. The alternate action stays unused until approved.</label>
    <div class="spacer"></div>
    ${btn('Create & start practice', 'create-skill', 'wide')}
    <p class="footnote">Starts a clean sandbox session with no seeded attempts.</p>`);
}

function recordUI(target) {
  return `<div class="record">
    <label class="check"><input type="checkbox" id="voice-consent">I consent to send a fictional, non-personal English sample to Deepgram and retain it locally in this sandbox.</label>
    <div class="spacer"></div>
    <div class="row">
      ${btn('Record voice', 'record', 'weak')}
      <span class="sub" id="record-status">Up to 20 seconds · text fallback available</span>
    </div>
    <div id="record-preview"></div>
    <input type="hidden" id="voice-target" value="${target}">
  </div>`;
}

async function wav(blob) {
  const ctx = new AudioContext();
  try {
    const data = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (data.duration > 25 || data.duration < 0.25) throw Error('Use a recording between 0.25 and 25 seconds');
    const rate = 16000, n = Math.floor(data.duration * rate), out = new ArrayBuffer(44 + 2 * n), d = new DataView(out);
    const str = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
    str(0, 'RIFF'); d.setUint32(4, 36 + 2 * n, true); str(8, 'WAVE'); str(12, 'fmt ');
    d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true);
    d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, 2 * n, true);
    const ch = data.getChannelData(0);
    for (let i = 0; i < n; i++) d.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, ch[Math.min(ch.length - 1, Math.floor(i * data.sampleRate / rate))])) * 32767, true);
    return out;
  } finally {
    await ctx.close();
  }
}

async function record() {
  if (recorder?.state === 'recording') { recorder.stop(); return; }
  if (!$('#voice-consent')?.checked) { toast('Confirm fixture-only consent first.'); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Microphone not available; use the text field.'); return; }
  const target = $('#voice-target').value;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeStream = stream;
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(recordTimer);
      stream.getTracks().forEach(t => t.stop());
      activeStream = null;
      if (!$('#voice-target') || $('#voice-target').value !== target) return;
      $('#record').disabled = true;
      $('#record-status').textContent = 'Transcribing through the gateway…';
      try {
        const bytes = await wav(new Blob(chunks, { type: recorder.mimeType }));
        const r = await fetch('/api/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'audio/wav', 'X-HT-CSRF': csrf, 'X-HT-Consent': 'fixture-only' },
          body: bytes
        });
        const x = await r.json();
        if (!r.ok) throw Error(x.error || 'Voice transcription failed');
        if (!$('#' + target)) return;
        audioId = x.id;
        $('#' + target).value = x.transcript;
        $('#record-status').textContent = `Deepgram transcript · ${Math.round(x.confidence * 100)}% model confidence · review before saving`;
        $('#record-preview').innerHTML = `<audio controls src="/api/clip/${E(x.id)}"></audio>`;
      } catch (e) {
        toast(e.message);
        if ($('#record-status')) $('#record-status').textContent = 'Voice unavailable — use text.';
      } finally {
        if ($('#record')) { $('#record').disabled = false; $('#record').textContent = 'Record again'; }
      }
    };
    recorder.start();
    $('#record').textContent = 'Stop recording';
    $('#record-status').textContent = 'Recording…';
    recordTimer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 20000);
  } catch (_) {
    toast('Microphone access unavailable. Use text.');
  }
}

function render() {
  document.querySelectorAll('nav button').forEach(b => {
    const activeTab = b.dataset.view === view;
    b.classList.toggle('active', activeTab);
    b.setAttribute('aria-current', activeTab ? 'page' : 'false');
  });
  document.querySelectorAll('.role-btn').forEach(b => {
    const activeRole = b.dataset.role === role;
    b.classList.toggle('active', activeRole);
    b.setAttribute('aria-pressed', String(activeRole));
  });

  if (state.revoked) {
    $('#main').innerHTML =
      title('Withdrawn', 'This knowledge is no longer available.', 'The source was withdrawn by the demo contributor. New practice and audio requests are blocked.') +
      panel('<h2>Ask the contributor</h2><p class="sub">Local recordings and active derived text were removed. External snapshots are not guaranteed deleted.</p><div class="spacer"></div>' + navBtn('Start a new fictional practice', 'create'));
    return;
  }

  $('#main').innerHTML = ({ practice, impact, handoff, create }[view])();

  on('listen', () => {
    if (active().source.media) {
      const a = new Audio('/api/clip/' + active().source.media);
      a.play().catch(e => toast(e.message));
    } else speak();
  });
  on('natural-voice', narrate);
  on('record', record);
  on('switch-contributor', () => setRole('contributor'));
  on('switch-learner', () => setRole('learner'));
  document.querySelectorAll('.switch-to-contrib-inline').forEach(b => b.addEventListener('click', () => setRole('contributor')));

  on('toggle-boundary', () => { boundaryOpen = !boundaryOpen; render(); });
  on('dismiss-boundary', () => { boundaryResult = null; render(); });
  document.querySelectorAll('.boundary-try').forEach(b => b.addEventListener('click', async () => {
    const isMissing = b.dataset.case === 'missing';
    const ctx = isMissing ? {} : { unknown_condition: 'unapproved' };
    const label = isMissing ? 'Incomplete context (missing conditions)' : 'Unknown condition (outside approved domain)';
    const x = await post('boundary', { context: ctx });
    if (x) {
      boundaryResult = { result: x.result, label };
      render();
      toast('Outside the approved record: ask the contributor.');
    }
  }));

  on('welcome', async () => {
    if (!confirm('Open a new fictional sandbox?')) return;
    const x = await post('create_skill', { template: 'welcome', approved: true });
    if (x) nav('practice');
  });

  on('create-skill', async () => {
    if (!$('#new-approve').checked) { toast('Approve the two initial rules first.'); return; }
    if (!confirm('Start a separate sandbox session?')) return;
    const axes = [0, 1, 2, 3].map(i => ({ name: $('#axis-' + i).value, a: $('#a-' + i).value, b: $('#b-' + i).value }));
    const x = await post('create_skill', {
      template: 'custom',
      approved: true,
      title: $('#skill-title').value,
      axes,
      actions: [0, 1, 2].map(i => $('#act-' + i).value),
      source: $('#new-source').value,
      clip: audioId
    });
    if (x) nav('practice');
  });

  document.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => {
    selected = b.dataset.answer;
    document.querySelectorAll('.choice').forEach(x => {
      x.classList.toggle('selected', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
  }));

  on('submit', async () => {
    if (!selected) { toast('Choose an action first.'); return; }
    const x = await post('attempt', { mission: latest().id, response: selected, why: $('#why')?.value || '', clip: audioId });
    if (x) { selected = null; audioId = null; render(); }
  });

  on('next', async () => {
    const x = await post('next');
    selected = null;
    render();
    if (x === null) toast('No more bounded practice cases available.');
  });

  on('correct', async () => {
    if (!$('#approve').checked) { toast('Contributor approval required.'); return; }
    const condition = {};
    for (const [i, k] of Object.keys(state.axes).entries()) {
      const val = $('#cond-' + i).value;
      if (val) condition[k] = val;
    }
    const x = await post('correct', {
      condition,
      answer: $('#correction-action').value,
      note: $('#note').value,
      approved: true,
      version: active().version,
      clip: audioId
    });
    if (x) {
      toast('Correction approved — see what changed and what stayed.');
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  on('revoke', async () => {
    if (!confirm('Withdraw this source and remove local recordings?')) return;
    const x = await post('revoke', { confirmed: true });
    if (x) render();
  });

  on('request-question', async () => {
    const x = await post('request_question');
    if (x) { render(); toast('Follow-up questions enabled.'); }
  });

  on('manual', async () => {
    const x = await post('manual_tick');
    if (x) { render(); if (!x.queued) toast('No question due or one is already pending.'); }
  });

  async function saveTeach(request_review) {
    const x = await post('teachback', { text: $('#teach').value, clip: audioId, request_review });
    if (x) {
      audioId = null;
      render();
      toast(request_review ? 'Saved for Contributor review; practice remains open.' : 'Saved for your own practice.');
    }
  }
  on('teachback', () => saveTeach(false));
  on('teachback-review', () => saveTeach(true));

  document.querySelectorAll('.ask-review').forEach(b => b.addEventListener('click', async () => {
    const x = await post('request_review', { id: b.dataset.id });
    if (x) render();
  }));

  document.querySelectorAll('.review').forEach(b => b.addEventListener('click', async () => {
    const note = $('#review-' + b.dataset.id)?.value || '';
    const x = await post('review', { id: b.dataset.id, approved: true, decision: b.dataset.decision, note });
    if (x) render();
  }));

  document.querySelectorAll('.qanswer').forEach(b => b.addEventListener('click', async () => {
    if (!$('#qapprove')?.checked) { toast('Confirm your answer first.'); return; }
    const x = await post('answer_question', { question: b.dataset.q, answer: b.dataset.answer, approved: true });
    if (x) render();
  }));

  on('reload', () => refresh().catch(e => toast(e.message)));
  on('export', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'home-tongue-demo.json'; a.click(); URL.revokeObjectURL(url);
  });
}

// Global event delegation for navigation & role switching (prevents duplicate-ID bugs)
document.addEventListener('click', e => {
  const navEl = e.target.closest('[data-nav]');
  if (navEl) {
    e.preventDefault();
    nav(navEl.dataset.nav);
    return;
  }
  const roleEl = e.target.closest('[data-role]');
  if (roleEl) {
    e.preventDefault();
    setRole(roleEl.dataset.role);
  }
});

window.addEventListener('hashchange', () => {
  const next = hashToView();
  if (next !== view) nav(next, false);
});

try {
  const savedRole = sessionStorage.getItem('ht_role');
  if (savedRole === 'learner' || savedRole === 'contributor') role = savedRole;
} catch (_) {}

view = hashToView();
if (!window.location.hash) history.replaceState(null, '', '#' + view);
refresh().catch(e => { $('#main').textContent = 'Could not open the practice room. ' + e.message; });
