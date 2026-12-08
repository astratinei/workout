import { EX, TAGS, ACTIVITIES, templates, stageFor } from './plan.js';
import * as st from './store.js';

let S = st.load();
const ui = { view: S.active ? 'session' : 'today', exIdx: 0, histMonth: null, histDay: null, editing: null, openCard: null, log: null, logFrom: 'today' };
const persist = () => st.save(S);

// ── helpers ──────────────────────────────────────────────────────────────────
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60, hr = Math.floor(m / 60);
  return hr ? `${hr}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = d => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const shortDate = s => { const d = st.parseDay(s); return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? '' : Math.round(n * 10) / 10; };
const COLORS = { gym: 'crimson', home: 'olive', short_gym: 'olive', home_bb: 'berry', ht_stop: 'berry', activity: 'forest', imported: 'plum' };
const colorOf = s => COLORS[s.template] || 'plum';
const unitOf = key => EX[key]?.kind === 'time' ? 'sec' : 'reps';
const icon = (name) => ({
  today: '<path d="M4 5h16M4 12h16M4 19h10"/>',
  session: '<path d="M7 4h10M7 20h10M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8"/>',
  history: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  minus: '<path d="M6 12h12"/>', plus: '<path d="M12 6v12M6 12h12"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
}[name]);
const svg = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${icon(name)}</svg>`;

// ── session building ─────────────────────────────────────────────────────────
function stage() { return stageFor(S.settings.planStart); }

function buildSession(tpl) {
  const exercises = tpl.exercises.map(({ key, sets }) => {
    const last = st.lastSets(S, key);
    const prev = last?.sets || [];
    return { key, sets: Array.from({ length: sets }, (_, i) => {
      const p = prev[i] || prev[prev.length - 1];
      return { w: EX[key].kind === 'load' ? (p?.w ?? '') : '', r: p?.r ?? EX[key].range[0], done: false };
    }) };
  });
  return { id: st.uid(), date: st.iso(), template: tpl.id, title: tpl.title, startTime: Date.now(), duration: 0,
    exercises, tags: [], notes: '', warmDone: [], completed: false, back: null, restEnd: null };
}

const tplById = id => templates(stage().idx).find(t => t.id === id);

// ── views ────────────────────────────────────────────────────────────────────
function viewToday() {
  const today = new Date(), stg = stage();
  const target = S.settings.gluteTarget, done = st.weekGluteSets(S);
  const ticks = Array.from({ length: Math.max(target, done) }, (_, i) => `<i class="${i < done ? 'on' : ''}${i >= target ? ' over' : ''}"></i>`).join('');
  const weekS = st.weekSessions(S), ws = st.weekStart();
  const strip = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(ws); d.setDate(d.getDate() + i); const ds = st.iso(d);
    const dots = weekS.filter(s => s.date === ds).map(s => `<b class="c-${colorOf(s)}"></b>`).join('');
    return `<div class="wd${ds === st.iso() ? ' now' : ''}"><span>${'MTWTFSS'[i]}</span><div class="dots">${dots}</div></div>`;
  }).join('');

  const check = st.pendingBackCheck(S);
  const lastBack = st.lastBackAnswer(S);
  const recentSore = lastBack && lastBack.back !== 'fine' && (st.parseDay(st.iso()) - st.parseDay(lastBack.date)) / 864e5 <= 8;
  const secondDone = weekS.some(s => s.template === 'home_bb' || s.template === 'ht_stop');

  const rows = templates(stg.idx).map(t => {
    const locked = t.from && stg.idx < t.from;
    const doneNote = t.second && secondDone ? 'Done this week' : '';
    return `<li class="tpl c-${t.color}${locked ? ' locked' : ''}">
      <div class="grow">
        <h3>${h(t.title)}</h3>
        <p>${h(t.where)}. ${h(t.minutes)}${doneNote ? `. <em>${doneNote}</em>` : ''}</p>
      </div>
      ${locked ? '<span class="soon">From week 3</span>' : `<button class="start" data-act="start" data-id="${t.id}">Start</button>`}
    </li>`;
  }).join('');

  return `
  <header class="hello">
    <p class="kicker">${longDate(today)}</p>
    <h1>Week ${stg.week}</h1>
    <p class="stage"><strong>${h(stg.title)}.</strong> ${h(stg.text)}</p>
  </header>

  ${S.active ? `<button class="resume" data-act="go" data-v="session"><span>${h(S.active.title)} in progress</span><span class="resume-t" data-live="elapsed">${clock((Date.now() - S.active.startTime) / 1000)}</span></button>` : ''}

  ${check ? `<section class="backcheck">
    <h2>How is your lower back this morning?</h2>
    <p>After ${h(check.title.toLowerCase())} on ${shortDate(check.date)}.</p>
    <div class="seg">
      <button data-act="back" data-id="${check.id}" data-v="fine">Fine</button>
      <button data-act="back" data-id="${check.id}" data-v="sore">A bit sore</button>
      <button data-act="back" data-id="${check.id}" data-v="flare">Flare</button>
    </div>
  </section>` : ''}

  ${!check && recentSore ? `<section class="warn">
    <p><strong>Your back was ${lastBack.back === 'flare' ? 'flaring' : 'sore'} after ${h(lastBack.title.toLowerCase())} on ${shortDate(lastBack.date)}.</strong>
    Repeat that week's loads next time: no extra weight and no extra sets.${lastBack.back === 'flare' ? ' Numbness in the groin or saddle area, leg weakness, or bladder or bowel changes mean see a doctor.' : ''}</p>
  </section>` : ''}

  <section class="glass">
    <div class="glass-head">
      <span class="glass-n">${done}</span>
      <span class="glass-of">of ${target} glute sets<br>this week</span>
    </div>
    <div class="ticks" role="img" aria-label="${done} of ${target} glute sets">${ticks}</div>
    <div class="week">${strip}</div>
  </section>

  <h2 class="sec">Start a session</h2>
  <ul class="tpls">${rows}</ul>

  <button class="past-link" data-act="go" data-v="past">Log a session you did on another day</button>

  <h2 class="sec">Log something else</h2>
  <div class="acts">${ACTIVITIES.map(a => `<button data-act="logOpen" data-v="${a.type}">${a.type}</button>`).join('')}</div>
  `;
}

function exTarget(ex, sets) {
  const d = EX[ex.key]; if (!d) return `${sets} sets`;
  const [a, b] = d.range; const r = a === b ? `${a}` : `${a}–${b}`;
  return `${sets} ${sets === 1 ? 'set' : 'sets'} of ${r}${d.kind === 'time' ? ' seconds' : ''}${d.side ? ' per side' : ''}`;
}

function setRow(ex, si, t, ei) {
  const d = EX[ex.key] || { kind: 'load', inc: 2.5 };
  const wcell = d.kind === 'load' ? `
    <div class="step">
      <button data-act="step" data-ei="${ei}" data-si="${si}" data-f="w" data-d="-${d.inc || 2.5}" aria-label="Less weight">${svg('minus')}</button>
      <label><input data-in="w" data-ei="${ei}" data-si="${si}" inputmode="decimal" value="${h(t.w)}" placeholder="0" aria-label="Set ${si + 1} kg"><small>kg</small></label>
      <button data-act="step" data-ei="${ei}" data-si="${si}" data-f="w" data-d="${d.inc || 2.5}" aria-label="More weight">${svg('plus')}</button>
    </div>` : '';
  return `<div class="set${t.done ? ' done' : ''}${d.kind !== 'load' ? ' solo' : ''}">
    <span class="sn">${si + 1}</span>
    ${wcell}
    <div class="step">
      <button data-act="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="-1" aria-label="One less">${svg('minus')}</button>
      <label><input data-in="r" data-ei="${ei}" data-si="${si}" inputmode="numeric" value="${h(t.r)}" placeholder="0" aria-label="Set ${si + 1} ${unitOf(ex.key)}"><small>${unitOf(ex.key)}</small></label>
      <button data-act="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="1" aria-label="One more">${svg('plus')}</button>
    </div>
    <button class="tick" data-act="done" data-ei="${ei}" data-si="${si}" aria-pressed="${t.done}" aria-label="Set ${si + 1} done">${svg('check')}</button>
  </div>`;
}

function viewSession() {
  const editing = !!ui.editing;
  const s = editing ? ui.editing : S.active;
  if (!s) { ui.view = 'today'; return viewToday(); }
  const tpl = tplById(s.template);
  ui.exIdx = Math.min(ui.exIdx, s.exercises.length - 1);
  const ei = ui.exIdx, ex = s.exercises[ei];
  const total = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  const doneN = s.exercises.reduce((n, e) => n + e.sets.filter(t => t.done).length, 0);
  const d = EX[ex?.key];
  const last = ex ? st.lastSets(S, ex.key, s.id) : null;
  const hint = ex ? st.progressHint(S, ex.key, s.id) : null;
  const lastTxt = last ? last.sets.map(t => d?.kind === 'load' && t.w !== '' ? `${t.w}×${t.r}` : `${t.r}`).join(', ') : '';

  const chips = s.exercises.map((e, i) => {
    const dn = e.sets.filter(t => t.done).length, all = dn === e.sets.length && dn > 0;
    return `<button class="chip${i === ei ? ' on' : ''}${all ? ' all' : ''}" data-act="ex" data-i="${i}">${h(st.exName(e))}<span>${dn}/${e.sets.length}</span></button>`;
  }).join('');

  const warm = !editing && tpl?.warmup ? `<details class="warm"${s.warmDone.length < tpl.warmup.length && doneN === 0 ? ' open' : ''}>
      <summary>Warm-up <span>${s.warmDone.length}/${tpl.warmup.length}</span></summary>
      <ul>${tpl.warmup.map((w, i) => `<li><button data-act="warm" data-i="${i}" aria-pressed="${s.warmDone.includes(i)}">${svg('check')}</button>${h(w)}</li>`).join('')}</ul>
    </details>` : '';

  const addOpts = Object.entries(EX).map(([k, v]) => `<option value="${k}">${h(v.name)}</option>`).join('');

  const panel = ex ? `
    <section class="panel">
      <div class="ex-head">
        <h2>${h(st.exName(ex))}</h2>
        <p class="target">${exTarget(ex, ex.sets.length)}</p>
      </div>
      ${d?.cue ? `<p class="cue">${h(d.cue)}</p>` : ''}
      ${last ? `<p class="last"><span>Last time, ${shortDate(last.date)}</span> ${h(lastTxt)}</p>` : ''}
      ${hint ? `<div class="hint ${hint.type}"><p>${h(hint.text)}</p>${hint.weight ? `<button data-act="useW" data-ei="${ei}" data-w="${hint.weight}">Use ${hint.weight} kg</button>` : ''}</div>` : ''}
      <div class="sets">${ex.sets.map((t, si) => setRow(ex, si, t, ei)).join('')}</div>
      <div class="set-actions">
        ${editing ? `<button data-act="tickAll" data-ei="${ei}">Tick all sets</button>` : ''}
        <button data-act="addSet" data-ei="${ei}">Add a set</button>
        <button data-act="rmSet" data-ei="${ei}"${ex.sets.length <= 1 ? ' disabled' : ''}>Remove last set</button>
        <button data-act="moveEx" data-ei="${ei}" data-d="-1"${ei === 0 ? ' disabled' : ''}>Move earlier</button>
        <button data-act="moveEx" data-ei="${ei}" data-d="1"${ei >= s.exercises.length - 1 ? ' disabled' : ''}>Move later</button>
        <button data-act="rmEx" data-ei="${ei}" class="quiet">Remove exercise</button>
      </div>
      <div class="pager">
        <button data-act="ex" data-i="${ei - 1}"${ei === 0 ? ' disabled' : ''}>${svg('left')}<span>${ei > 0 ? h(st.exName(s.exercises[ei - 1])) : ''}</span></button>
        <button data-act="ex" data-i="${ei + 1}"${ei >= s.exercises.length - 1 ? ' disabled' : ''}><span>${ei < s.exercises.length - 1 ? h(st.exName(s.exercises[ei + 1])) : ''}</span>${svg('right')}</button>
      </div>
    </section>` : '<p class="empty">No exercises. Add one below.</p>';

  return `
  <header class="sess c-${colorOf(s)}">
    <div class="sess-top">
      <div>
        <p class="kicker">${editing ? (s.isNew ? `Logging ${shortDate(s.date)}` : 'Editing') : 'In progress'}</p>
        <h1>${h(s.title)}</h1>
      </div>
      ${editing ? '' : `<div class="timer" data-live="elapsed">${clock((Date.now() - s.startTime) / 1000)}</div>`}
    </div>
    <div class="bar"><i style="width:${total ? (doneN / total) * 100 : 0}%"></i></div>
    <p class="count">${doneN} of ${total} sets</p>
    <nav class="chips">${chips}</nav>
  </header>
  ${editing ? `<div class="edit-meta">
      <label>Date<input type="date" data-in="date" value="${h(s.date)}"></label>
      <label>Minutes<input inputmode="numeric" data-in="duration" value="${h(s.duration || '')}"></label>
    </div>` : ''}
  ${warm}
  ${tpl?.note && !editing ? `<p class="tpl-note">${h(tpl.note)}</p>` : ''}
  ${panel}
  <section class="extras">
    <label class="add"><span>Add an exercise</span>
      <select data-act-change="addEx"><option value="">Choose…</option>${addOpts}<option value="custom">Something else…</option></select>
    </label>
    ${tpl?.finish && !editing ? `<p class="finish-note"><strong>To finish:</strong> ${h(tpl.finish.join('. '))}.</p>` : ''}
    <h3>How it went</h3>
    <div class="tags">${TAGS.map(t => `<button data-act="tag" data-v="${h(t)}" aria-pressed="${s.tags.includes(t)}">${h(t)}</button>`).join('')}</div>
    <textarea data-in="notes" rows="3" placeholder="Anything to remember for next time">${h(s.notes)}</textarea>
    <div class="final">
      ${editing
        ? `<button class="primary" data-act="saveEdit">${s.isNew ? 'Save session' : 'Save changes'}</button><button data-act="cancelEdit">Cancel</button>`
        : `<button class="primary" data-act="finish">Finish workout</button><button data-act="discard">Discard</button>`}
    </div>
  </section>`;
}

function activityCard(s) {
  return `<article class="card c-forest">
    <button class="card-h" data-act="editLog" data-id="${s.id}">
      <div class="grow"><h3>${h(s.title)}</h3>
      <p>${shortDate(s.date)}${s.duration ? `, ${s.duration} min` : ''}${s.notes ? `. ${h(s.notes)}` : ''}</p></div>
      <span class="quiet edit-l">Edit</span>
    </button>
  </article>`;
}

function sessionCard(s) {
  if (s.template === 'activity') return activityCard(s);
  const open = ui.openCard === s.id;
  const sets = s.exercises.reduce((n, e) => n + e.sets.filter(t => t.done).length, 0);
  const back = s.back ? { fine: 'Back fine next morning', sore: 'Back a bit sore next morning', flare: 'Back flare next morning' }[s.back] : '';
  return `<article class="card c-${colorOf(s)}${open ? ' open' : ''}">
    <button class="card-h" data-act="card" data-id="${s.id}">
      <div class="grow"><h3>${h(s.title)}</h3>
      <p>${shortDate(s.date)}${s.duration ? `, ${s.duration} min` : ''}, ${sets} ${sets === 1 ? 'set' : 'sets'}</p></div>
      ${(s.tags || []).length ? `<div class="mini-tags">${s.tags.map(t => `<span>${h(t)}</span>`).join('')}</div>` : ''}
    </button>
    ${open ? `<div class="card-b">
      ${back ? `<p class="backline ${s.back}">${back}</p>` : ''}
      ${s.notes ? `<p class="note">${h(s.notes)}</p>` : ''}
      <table>${s.exercises.filter(e => e.sets.some(t => t.done)).map(e => `<tr><th>${h(st.exName(e))}</th><td>${e.sets.filter(t => t.done).map(t => `<span class="${t.done ? '' : 'skip'}">${EX[e.key]?.kind === 'load' || (!EX[e.key] && t.w) ? `${h(t.w || '–')}×${h(t.r || '–')}` : h(t.r || '–')}</span>`).join('')}</td></tr>`).join('')}</table>
      <div class="card-a"><button data-act="edit" data-id="${s.id}">Edit</button><button data-act="del" data-id="${s.id}" class="quiet">Delete</button></div>
    </div>` : ''}
  </article>`;
}

function viewHistory() {
  const now = new Date();
  const m = ui.histMonth || { y: now.getFullYear(), m: now.getMonth() };
  ui.histMonth = m;
  const first = new Date(m.y, m.m, 1), days = new Date(m.y, m.m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const by = {}; S.sessions.filter(s => s.completed).forEach(s => (by[s.date] ??= []).push(s));
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const ds = st.iso(new Date(m.y, m.m, d)); const list = by[ds] || [];
    cells += `<button class="day${list.length ? ' has' : ''}${ds === st.iso() ? ' now' : ''}${ui.histDay === ds ? ' sel' : ''}" data-act="day" data-v="${ds}"${list.length ? '' : ' disabled'}>
      <span>${d}</span><div class="dots">${list.map(s => `<b class="c-${colorOf(s)}"></b>`).join('')}</div></button>`;
  }
  const sorted = [...S.sessions].filter(s => s.completed).sort((a, b) => b.date.localeCompare(a.date) || (b.startTime || 0) - (a.startTime || 0));
  const shown = ui.histDay ? sorted.filter(s => s.date === ui.histDay) : sorted.slice(0, 40);
  return `
  <header class="page"><h1>History</h1></header>
  <section class="cal">
    <div class="cal-h">
      <button data-act="month" data-d="-1" aria-label="Previous month">${svg('left')}</button>
      <h2>${MONTHS[m.m]} ${m.y}</h2>
      <button data-act="month" data-d="1" aria-label="Next month">${svg('right')}</button>
    </div>
    <div class="grid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<em>${x}</em>`).join('')}${cells}</div>
    <div class="legend"><span><b class="c-crimson"></b>Gym day</span><span><b class="c-olive"></b>Home</span><span><b class="c-berry"></b>Second hip thrust day</span><span><b class="c-forest"></b>Pole and other</span></div>
  </section>
  ${ui.histDay ? `<p class="filter">Showing ${shortDate(ui.histDay)}. <button data-act="day" data-v="">Show all</button></p>` : ''}
  <div class="cards">${shown.length ? shown.map(sessionCard).join('') : '<p class="empty">Finished sessions show up here. Start one from Today.</p>'}</div>`;
}

function viewLog() {
  const l = ui.log; if (!l) { ui.view = 'today'; return viewToday(); }
  return `
  <header class="page"><p class="kicker">${l.id ? 'Edit' : 'Log'}</p><h1>${h(l.title)}</h1></header>
  <div class="acts pick">${ACTIVITIES.map(a => `<button data-act="logType" data-v="${a.type}" aria-pressed="${l.title === a.type}">${a.type}</button>`).join('')}</div>
  <section class="opts">
    <div class="opt"><div class="grow"><h3>Minutes</h3></div>
      <div class="step sm"><button data-act="logMin" data-d="-5" aria-label="5 minutes less">${svg('minus')}</button><output>${l.duration}</output><button data-act="logMin" data-d="5" aria-label="5 minutes more">${svg('plus')}</button></div></div>
    <div class="opt"><div class="grow"><h3>Day</h3></div><input type="date" data-in="logDate" value="${h(l.date)}"></div>
  </section>
  <textarea data-in="logNotes" rows="3" placeholder="${l.title === 'Pole' ? 'Moves you worked on, how your grip felt' : 'Anything worth remembering'}">${h(l.notes)}</textarea>
  <div class="final">
    <button class="primary" data-act="logSave">${l.id ? 'Save changes' : 'Save'}</button>
    <button data-act="logCancel">Cancel</button>
  </div>
  ${l.id ? '<button class="del-l quiet" data-act="logDel">Delete this entry</button>' : ''}`;
}

function viewPast() {
  ui.pastDate ??= st.iso(new Date(Date.now() - 864e5));
  const rows = templates(stage().idx).map(t => `<li class="tpl c-${t.color}">
      <div class="grow"><h3>${h(t.title)}</h3><p>${h(t.where)}</p></div>
      <button class="start" data-act="pastStart" data-id="${t.id}">Log</button></li>`).join('');
  return `
  <header class="page"><p class="kicker">Backlog</p><h1>Log a past session</h1></header>
  <section class="opts"><div class="opt"><div class="grow"><h3>Day</h3><p>When you did it.</p></div>
    <input type="date" data-in="pastDate" value="${h(ui.pastDate)}" max="${st.iso()}"></div></section>
  <p class="help">Pick the session, then fill in your weights and reps and tick the sets you did. Pole, stretching and the rest have their own day picker under "Log something else" on Today.</p>
  <ul class="tpls">${rows}</ul>`;
}

function viewSettings() {
  const s = S.settings;
  return `
  <header class="page"><h1>Settings</h1></header>
  <section class="opts">
    <div class="opt"><div class="grow"><h3>Rest between sets</h3><p>Starts when you tick a set.</p></div>
      <div class="step sm"><button data-act="setting" data-k="rest" data-d="-15" aria-label="Shorter">${svg('minus')}</button><output>${clock(s.rest)}</output><button data-act="setting" data-k="rest" data-d="15" aria-label="Longer">${svg('plus')}</button></div></div>
    <div class="opt"><div class="grow"><h3>Weekly glute sets</h3><p>Your target for the week.</p></div>
      <div class="step sm"><button data-act="setting" data-k="gluteTarget" data-d="-1" aria-label="Fewer">${svg('minus')}</button><output>${s.gluteTarget}</output><button data-act="setting" data-k="gluteTarget" data-d="1" aria-label="More">${svg('plus')}</button></div></div>
    <div class="opt"><div class="grow"><h3>Plan started</h3><p>Sets the week number and what unlocks when.</p></div>
      <input type="date" data-in="planStart" value="${h(s.planStart)}"></div>
  </section>
  <h2 class="sec">Your data</h2>
  <p class="help">Everything is saved on this phone only. Export a backup now and then.</p>
  <div class="btns">
    <button data-act="exportCSV">Export CSV</button>
    <button data-act="importCSV">Import CSV</button>
    <button data-act="backup">Save full backup</button>
    <button data-act="restore">Restore backup</button>
  </div>
  <input type="file" id="file" accept=".csv,.json,text/csv,application/json" hidden>
  <h2 class="sec">Install on your iPhone</h2>
  <ol class="help">
    <li>Open this page in Safari.</li>
    <li>Tap Share, then Add to Home Screen.</li>
    <li>Always open it from the Home Screen icon. The Safari tab keeps separate data.</li>
  </ol>`;
}

function nav() {
  const items = [['today', 'Today'], ['session', 'Session'], ['history', 'History'], ['settings', 'Settings']];
  return items.map(([v, l]) => {
    const dis = v === 'session' && !S.active && !ui.editing;
    return `<button class="${ui.view === v || (v === 'today' && (ui.view === 'past' || (ui.view === 'log' && ui.logFrom === 'today'))) || (v === 'history' && ui.view === 'log' && ui.logFrom === 'history') ? 'on' : ''}" data-act="go" data-v="${v}"${dis ? ' disabled' : ''}>${svg(v)}<span>${l}${v === 'session' && S.active ? '<b class="live"></b>' : ''}</span></button>`;
  }).join('');
}

function restBar() {
  const s = S.active; if (!s?.restEnd || ui.view !== 'session' || ui.editing) return '';
  const left = (s.restEnd - Date.now()) / 1000;
  if (left <= 0) return '';
  return `<div class="rest" role="timer">
    <div><small>Rest</small><span data-live="rest">${clock(left)}</span></div>
    <button data-act="rest" data-d="-15">−15</button><button data-act="rest" data-d="15">+15</button><button data-act="rest" data-d="skip">Skip</button>
  </div>`;
}

// ── render ───────────────────────────────────────────────────────────────────
const $view = document.getElementById('view'), $nav = document.getElementById('nav'), $rest = document.getElementById('restbar'), $toast = document.getElementById('toast');
function render(keepScroll = true) {
  const y = window.scrollY;
  const v = { today: viewToday, session: viewSession, history: viewHistory, settings: viewSettings, log: viewLog, past: viewPast }[ui.view] || viewToday;
  $view.innerHTML = v();
  $view.dataset.view = ui.view;
  $nav.innerHTML = nav();
  $rest.innerHTML = restBar();
  document.body.classList.toggle('resting', !!$rest.innerHTML);
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  const chip = $view.querySelector('.chip.on'); chip?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function go(v) { ui.view = v; render(false); }
function toast(msg) { $toast.textContent = msg; $toast.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => $toast.classList.remove('show'), 2400); }

// ── sound + screen ───────────────────────────────────────────────────────────
let actx;
function beep() {
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.28].forEach(t => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0.0001, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, actx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + 0.22);
      o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.25); });
    navigator.vibrate?.([200, 100, 200]);
  } catch {}
}
let lock;
async function keepAwake(on) { try { if (on && !lock && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); if (!on && lock) { await lock.release(); lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { lock = null; if (S.active) keepAwake(true); tick(); } });

// ── live timers ──────────────────────────────────────────────────────────────
let restWasOn = false;
function tick() {
  if (S.active) {
    const el = (Date.now() - S.active.startTime) / 1000;
    document.querySelectorAll('[data-live="elapsed"]').forEach(n => n.textContent = clock(el));
    if (S.active.restEnd) {
      const left = (S.active.restEnd - Date.now()) / 1000;
      const r = document.querySelector('[data-live="rest"]');
      if (left > 0) { restWasOn = true; if (r) r.textContent = clock(left); else if (ui.view === 'session' && !ui.editing) { $rest.innerHTML = restBar(); document.body.classList.add('resting'); } }
      else { S.active.restEnd = null; persist(); $rest.innerHTML = ''; document.body.classList.remove('resting'); if (restWasOn) beep(); restWasOn = false; }
    }
  }
}
setInterval(tick, 500);

// ── actions ──────────────────────────────────────────────────────────────────
const cur = () => ui.editing || S.active;
function changed() { if (!ui.editing) persist(); }

const actions = {
  go: b => { if (b.dataset.v === 'session' && !S.active && !ui.editing) return; go(b.dataset.v); },
  start: b => {
    if (S.active && !confirm(`You have ${S.active.title} in progress. Discard it and start a new session?`)) return;
    const tpl = tplById(b.dataset.id); S.active = buildSession(tpl); ui.exIdx = 0; ui.editing = null; persist(); keepAwake(true); go('session');
  },
  back: b => { const s = S.sessions.find(x => x.id === b.dataset.id); if (s) { s.back = b.dataset.v; persist(); toast(b.dataset.v === 'fine' ? 'Noted. Carry on as planned.' : 'Noted. Repeat those loads next time.'); render(); } },
  ex: b => { const i = +b.dataset.i; const s = cur(); if (i < 0 || i >= s.exercises.length) return; ui.exIdx = i; render(false); },
  warm: b => { const s = S.active, i = +b.dataset.i; s.warmDone = s.warmDone.includes(i) ? s.warmDone.filter(x => x !== i) : [...s.warmDone, i]; persist();
    b.setAttribute('aria-pressed', s.warmDone.includes(i)); b.closest('details').querySelector('summary span').textContent = `${s.warmDone.length}/${tplById(s.template).warmup.length}`; },
  step: b => {
    const s = cur(), t = s.exercises[+b.dataset.ei].sets[+b.dataset.si], f = b.dataset.f, dlt = parseFloat(b.dataset.d);
    const base = num(t[f]) === '' ? 0 : num(t[f]);
    t[f] = Math.max(0, Math.round((base + dlt) * 10) / 10);
    // fill later unticked sets with the same value
    s.exercises[+b.dataset.ei].sets.forEach((x, j) => { if (j > +b.dataset.si && !x.done) x[f] = t[f]; });
    changed(); render();
  },
  done: b => {
    const s = cur(), t = s.exercises[+b.dataset.ei].sets[+b.dataset.si]; t.done = !t.done;
    if (t.done && !ui.editing) { S.active.restEnd = Date.now() + S.settings.rest * 1000; restWasOn = true; try { actx ??= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch {} }
    if (!t.done && !ui.editing) S.active.restEnd = null;
    changed(); render();
  },
  useW: b => { const s = cur(); s.exercises[+b.dataset.ei].sets.forEach(t => { if (!t.done) { t.w = +b.dataset.w; t.r = EX[s.exercises[+b.dataset.ei].key].range[0]; } }); changed(); render(); },
  addSet: b => { const e = cur().exercises[+b.dataset.ei], l = e.sets[e.sets.length - 1] || { w: '', r: '' }; e.sets.push({ w: l.w, r: l.r, done: false }); changed(); render(); },
  rmSet: b => { const e = cur().exercises[+b.dataset.ei]; if (e.sets.length > 1) { e.sets.pop(); changed(); render(); } },
  rmEx: b => { const s = cur(); if (!confirm(`Remove ${st.exName(s.exercises[+b.dataset.ei])} from this session?`)) return; s.exercises.splice(+b.dataset.ei, 1); ui.exIdx = Math.max(0, ui.exIdx - 1); changed(); render(); },
  tag: b => { const s = cur(), v = b.dataset.v; s.tags = s.tags.includes(v) ? s.tags.filter(x => x !== v) : [...s.tags, v]; changed(); b.setAttribute('aria-pressed', s.tags.includes(v)); },
  rest: b => { if (!S.active?.restEnd) return; if (b.dataset.d === 'skip') { S.active.restEnd = null; restWasOn = false; } else S.active.restEnd += +b.dataset.d * 1000; persist(); $rest.innerHTML = restBar(); document.body.classList.toggle('resting', !!$rest.innerHTML); tick(); },
  finish: () => {
    const s = S.active; const n = s.exercises.reduce((a, e) => a + e.sets.filter(t => t.done).length, 0);
    if (!n && !confirm('No sets are ticked. Finish anyway?')) return;
    s.completed = true; s.duration = Math.round((Date.now() - s.startTime) / 6e4); delete s.restEnd;
    S.sessions.push(s); S.active = null; persist(); keepAwake(false);
    ui.openCard = s.id; ui.histDay = null; ui.histMonth = null; toast('Workout saved'); go('history');
  },
  discard: () => { if (!confirm('Discard this session? Nothing from it will be saved.')) return; S.active = null; persist(); keepAwake(false); go('today'); },
  moveEx: b => { const s = cur(), i = +b.dataset.ei, j = i + +b.dataset.d; if (j < 0 || j >= s.exercises.length) return;
    [s.exercises[i], s.exercises[j]] = [s.exercises[j], s.exercises[i]]; ui.exIdx = j; changed(); render(); },
  logOpen: b => { const a = ACTIVITIES.find(x => x.type === b.dataset.v); ui.log = { title: a.type, duration: a.minutes, date: st.iso(), notes: '' }; ui.logFrom = 'today'; go('log'); },
  logType: b => { const a = ACTIVITIES.find(x => x.type === b.dataset.v); const l = ui.log; if (!l.id && l.duration === (ACTIVITIES.find(x => x.type === l.title)?.minutes)) l.duration = a.minutes; l.title = a.type; render(); },
  logMin: b => { ui.log.duration = Math.max(5, Math.min(600, ui.log.duration + +b.dataset.d)); render(); },
  logSave: () => {
    const l = ui.log;
    if (l.id) { const i = S.sessions.findIndex(x => x.id === l.id); S.sessions[i] = { ...S.sessions[i], ...l }; }
    else S.sessions.push({ id: st.uid(), template: 'activity', startTime: Date.now(), exercises: [], tags: [], completed: true, back: null, ...l });
    persist(); ui.log = null; toast(`${l.title} saved`); go(ui.logFrom);
  },
  logCancel: () => { ui.log = null; go(ui.logFrom); },
  logDel: () => { const l = ui.log; if (!confirm(`Delete ${l.title} on ${shortDate(l.date)}?`)) return; S.sessions = S.sessions.filter(x => x.id !== l.id); persist(); ui.log = null; go(ui.logFrom); },
  editLog: b => { const s = S.sessions.find(x => x.id === b.dataset.id); ui.log = { id: s.id, title: s.title, duration: s.duration || 0, date: s.date, notes: s.notes || '' }; ui.logFrom = 'history'; go('log'); },
  card: b => { ui.openCard = ui.openCard === b.dataset.id ? null : b.dataset.id; render(); },
  edit: b => { ui.editing = structuredClone(S.sessions.find(x => x.id === b.dataset.id)); ui.exIdx = 0; go('session'); },
  saveEdit: () => {
    const e = ui.editing, isNew = e.isNew; delete e.isNew;
    if (isNew) S.sessions.push(e); else { const i = S.sessions.findIndex(x => x.id === e.id); S.sessions[i] = e; }
    ui.openCard = e.id; ui.histDay = null; ui.histMonth = null; ui.editing = null; persist(); toast(isNew ? 'Session saved' : 'Changes saved'); go('history');
  },
  cancelEdit: () => { const wasNew = ui.editing?.isNew; ui.editing = null; go(wasNew ? 'past' : 'history'); },
  pastStart: b => {
    if (!ui.pastDate) return;
    const s = buildSession(tplById(b.dataset.id));
    Object.assign(s, { date: ui.pastDate, startTime: new Date(ui.pastDate + 'T12:00:00').getTime(), completed: true, isNew: true, duration: 0 });
    delete s.restEnd; ui.editing = s; ui.exIdx = 0; go('session');
  },
  tickAll: b => { cur().exercises[+b.dataset.ei].sets.forEach(t => t.done = true); render(); },
  del: b => { const s = S.sessions.find(x => x.id === b.dataset.id); if (!confirm(`Delete ${s.title} on ${shortDate(s.date)}?`)) return; S.sessions = S.sessions.filter(x => x !== s); persist(); render(); },
  month: b => { const m = ui.histMonth; let mm = m.m + +b.dataset.d, y = m.y; if (mm < 0) { mm = 11; y--; } if (mm > 11) { mm = 0; y++; } ui.histMonth = { y, m: mm }; ui.histDay = null; render(); },
  day: b => { ui.histDay = b.dataset.v || null; render(); },
  setting: b => { const k = b.dataset.k, lim = { rest: [30, 300], gluteTarget: [4, 40] }[k]; S.settings[k] = Math.min(lim[1], Math.max(lim[0], S.settings[k] + +b.dataset.d)); persist(); render(); },
  exportCSV: () => st.download(`workouts-${st.iso()}.csv`, st.toCSV(S.sessions.filter(s => s.completed)), 'text/csv'),
  backup: () => st.download(`workout-backup-${st.iso()}.json`, JSON.stringify(S, null, 1), 'application/json'),
  importCSV: () => pickFile('csv'),
  restore: () => pickFile('json'),
};

function pickFile(kind) {
  const f = document.getElementById('file'); f.value = '';
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return; const text = await file.text();
    try {
      if (kind === 'json') {
        const data = JSON.parse(text); if (!Array.isArray(data.sessions)) throw 0;
        if (!confirm(`Replace everything on this phone with the backup (${data.sessions.length} sessions)?`)) return;
        S = { ...st.load(), ...data }; persist(); toast('Backup restored');
      } else {
        const got = st.fromCSV(text); const have = new Set(S.sessions.map(s => s.date + '__' + s.title));
        const fresh = got.filter(s => !have.has(s.date + '__' + s.title)); S.sessions.push(...fresh); persist();
        toast(`Imported ${fresh.length} session${fresh.length === 1 ? '' : 's'}`);
      }
      render();
    } catch { toast(kind === 'json' ? "That file isn't a Workout backup." : "That CSV couldn't be read. Export one from this app or the old tracker."); }
  };
  f.click();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  actions[b.dataset.act]?.(b);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.actChange === 'addEx') {
    const s = cur(); let key = t.value; if (!key) return;
    let entry;
    if (key === 'custom') { const name = prompt('Exercise name'); if (!name) { t.value = ''; return; } entry = { key: 'custom', name: name.trim(), sets: [{ w: '', r: '', done: false }] }; }
    else { const last = st.lastSets(S, key); const p = last?.sets?.at(-1); entry = { key, sets: Array.from({ length: 3 }, () => ({ w: p?.w ?? '', r: p?.r ?? '', done: false })) }; }
    s.exercises.push(entry); ui.exIdx = s.exercises.length - 1; changed(); render(false);
  }
  if (t.dataset.in === 'planStart' && t.value) { S.settings.planStart = t.value; persist(); render(); }
  if (t.dataset.in === 'date' && t.value && ui.editing) ui.editing.date = t.value;
  if (t.dataset.in === 'logDate' && t.value && ui.log) ui.log.date = t.value;
  if (t.dataset.in === 'pastDate' && t.value) ui.pastDate = t.value;
});
document.addEventListener('input', e => {
  const t = e.target, f = t.dataset.in; if (!f) return;
  if (f === 'logNotes') { ui.log.notes = t.value; return; }
  const s = cur(); if (!s) return;
  if (f === 'w' || f === 'r') { const set = s.exercises[+t.dataset.ei].sets[+t.dataset.si]; set[f] = t.value.replace(',', '.'); changed(); }
  else if (f === 'notes') { s.notes = t.value; changed(); }
  else if (f === 'duration' && ui.editing) ui.editing.duration = parseInt(t.value) || 0;
});
document.addEventListener('focusin', e => { if (e.target.matches('.step input')) e.target.select(); });

render(false);
if (S.active) keepAwake(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); });
}
