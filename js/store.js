import { EX } from './plan.js';

const KEY = 'workout-v1';
const DEFAULTS = { sessions: [], active: null, settings: { rest: 120, gluteTarget: 20, planStart: '2026-12-08' } };

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) return { ...DEFAULTS, ...raw, settings: { ...DEFAULTS.settings, ...(raw.settings || {}) } };
  } catch {}
  return structuredClone(DEFAULTS);
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const iso = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
  return z.toISOString().slice(0, 10);
};
export const parseDay = s => new Date(s + 'T00:00:00');

export function weekStart(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
}

export function exName(ex) { return ex.name || EX[ex.key]?.name || 'Exercise'; }

// Glute sets done this week (Mon–Sun), counting the session in progress too.
export function weekGluteSets(state, ref = new Date()) {
  const start = weekStart(ref), end = new Date(start); end.setDate(end.getDate() + 7);
  const all = [...state.sessions.filter(s => s.completed), ...(state.active ? [state.active] : [])];
  let n = 0;
  for (const s of all) {
    const d = parseDay(s.date);
    if (d < start || d >= end) continue;
    for (const ex of s.exercises) if (EX[ex.key]?.glute) n += ex.sets.filter(x => x.done).length;
  }
  return n;
}

export function weekSessions(state, ref = new Date()) {
  const start = weekStart(ref), end = new Date(start); end.setDate(end.getDate() + 7);
  return state.sessions.filter(s => s.completed && parseDay(s.date) >= start && parseDay(s.date) < end);
}

// Most recent completed sets for an exercise, from any session type.
export function lastSets(state, key, excludeId) {
  const s = [...state.sessions].filter(x => x.completed && x.id !== excludeId)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.startTime || 0) - (a.startTime || 0))
    .find(x => x.exercises.some(e => e.key === key && e.sets.some(t => t.done)));
  if (!s) return null;
  return { date: s.date, sets: s.exercises.find(e => e.key === key).sets.filter(t => t.done) };
}

// What to do next time, from the last session's sets.
export function progressHint(state, key, excludeId) {
  const def = EX[key]; if (!def) return null;
  const last = lastSets(state, key, excludeId); if (!last || !last.sets.length) return null;
  const top = def.range[1];
  const allTop = last.sets.every(t => Number(t.r) >= top);
  if (!allTop) return { type: 'hold', text: `Same weight. Aim to add a rep or two until every set reaches ${top}.` };
  if (def.kind !== 'load') return { type: 'harder', text: 'Every set hit the top last time. Make it harder: slower reps, a pause at the top, or a stronger band.' };
  const w = Math.max(...last.sets.map(t => Number(t.w) || 0));
  if (def.max && w + def.inc > def.max) return { type: 'harder', text: `You're at your ${def.max} kg limit. Add a 3-second hold or go single-leg instead of adding weight.` };
  const next = Math.round((w + def.inc) * 10) / 10;
  return { type: 'up', weight: next, text: `Every set hit ${top} last time. Add weight and start again at ${def.range[0]} reps.` };
}

// The most recent glute session that still needs a next-morning back check.
export function pendingBackCheck(state, today = iso()) {
  const s = [...state.sessions].filter(x => x.completed && x.date < today && !x.back && x.exercises.some(e => EX[e.key]?.glute && e.sets.some(t => t.done)))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!s) return null;
  const days = (parseDay(today) - parseDay(s.date)) / 864e5;
  return days <= 3 ? s : null;
}

export function lastBackAnswer(state) {
  const s = [...state.sessions].filter(x => x.completed && x.back).sort((a, b) => b.date.localeCompare(a.date))[0];
  return s || null;
}

// ── CSV (same columns as the old Hourglass tracker, so old exports import) ──
const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
export function toCSV(sessions) {
  const rows = ['Date,Day Type,Duration (min),Tags,Notes,Exercise,Set,Weight (kg),Reps,Done,Back next morning'];
  for (const s of sessions) for (const ex of s.exercises) ex.sets.forEach((t, i) =>
    rows.push([s.date, q(s.title), s.duration || 0, q((s.tags || []).join(';')), q(s.notes), q(exName(ex)), i + 1, t.w ?? '', t.r ?? '', t.done ? 'Yes' : 'No', q(s.back || '')].join(',')));
  return rows.join('\n');
}
function splitCSVLine(line) {
  const out = []; let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') inQ = false; else cur += c; }
    else if (c === '"') inQ = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
const byName = Object.fromEntries(Object.entries(EX).map(([k, v]) => [v.name.toLowerCase(), k]));
export function fromCSV(text) {
  const lines = text.trim().split(/\r?\n/); if (lines.length < 2) return [];
  const bucket = {};
  for (const line of lines.slice(1)) {
    const [date, title, dur, tags, notes, exn, setNum, w, r, done, back] = splitCSVLine(line);
    if (!date || !title) continue;
    const k = date + '__' + title;
    bucket[k] ??= { id: uid(), date, title, template: 'imported', duration: parseInt(dur) || 0, tags: tags ? tags.split(';').filter(Boolean) : [], notes: notes || '', exercises: [], completed: true, back: back || null };
    if (!exn) continue;
    const s = bucket[k];
    let ex = s.exercises.find(x => exName(x) === exn);
    if (!ex) { const key = byName[exn.toLowerCase()]; ex = key ? { key, sets: [] } : { key: 'custom', name: exn, sets: [] }; s.exercises.push(ex); }
    if (setNum) ex.sets.push({ w: w || '', r: r || '', done: /^y/i.test(done || '') });
  }
  return Object.values(bucket);
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
