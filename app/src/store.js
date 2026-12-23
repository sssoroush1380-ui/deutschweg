// Learner state: one JSON object in localStorage. Two copies (phone + laptop) can be merged without losing anything.
import { fsrs, createEmptyCard, Rating } from 'ts-fsrs';
export const DAY = 864e5;
const KEY = 'deutschweg.v1';
const F = fsrs({ request_retention: 0.9, enable_fuzz: true, enable_short_term: false, maximum_interval: 365 });
export { Rating };

export const fresh = () => ({
  v: 1, dev: Math.random().toString(36).slice(2, 8), created: Date.now(),
  set: { t: 0, minutes: 30, fa: true, en: true, theme: 'auto', rate: 1, typing: true, autoplay: true, remind: '', medical: false, onboarded: false },
  start: 1,          // unit suggested by the placement test
  cards: {},         // id -> compact FSRS card
  done: {},          // step id -> {t: time, s: best score 0..1}
  miss: {},          // exercise id -> {n: still to get right, t}
  log: {},           // yyyy-mm-dd -> device -> {ms, rev, ok, neu, ex}
  text: {},          // writing task id -> {t, x}
  exam: {},          // exam id -> [{t, r}]
  plan: null
});

let S = null; const subs = new Set(); let timer = null;
export const get = () => S;
export function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  const f = fresh(); S = S && S.v === 1 ? { ...f, ...S, set: { ...f.set, ...S.set } } : f;
  return S;
}
export function flush() { clearTimeout(timer); timer = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.error(e); } }
export function update(fn) { fn(S); if (!timer) timer = setTimeout(flush, 300); subs.forEach(f => f()); }
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export const setOpt = (k, v) => update(s => { s.set[k] = v; s.set.t = Date.now(); });

export const today = (t = Date.now()) => { const d = new Date(t - 3 * 36e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; // a day ends at 3 a.m.
export const endOfDay = (t = Date.now()) => { const d = new Date(t - 3 * 36e5); d.setHours(27, 0, 0, 0); return d.getTime(); };

// --- spaced repetition ---
const pack = c => ({ d: +c.due, s: +c.stability.toFixed(3), f: +c.difficulty.toFixed(3), r: c.reps, l: c.lapses, st: c.state, lr: c.last_review ? +c.last_review : 0, sd: c.scheduled_days });
const unpack = c => ({ due: new Date(c.d), stability: c.s, difficulty: c.f, elapsed_days: 0, scheduled_days: c.sd, learning_steps: 0, reps: c.r, lapses: c.l, state: c.st, last_review: c.lr ? new Date(c.lr) : undefined });
export function schedule(card, rating, now = Date.now()) { return pack(F.next(card ? unpack(card) : createEmptyCard(new Date(now)), new Date(now), rating).card); }
export function previewDays(card, now = Date.now()) { const r = {}; for (const g of [1, 2, 3, 4]) r[g] = Math.max(1, Math.round((schedule(card, g, now).d - now) / DAY)); return r; }
export function rate(id, rating, now = Date.now()) {
  update(s => {
    const isNew = !s.cards[id]; s.cards[id] = schedule(s.cards[id], rating, now);
    const l = logOf(s, now); if (isNew) l.neu++; else { l.rev++; if (rating > 1) l.ok++; }
  });
}
export const dueCards = (s = S, now = Date.now()) => Object.keys(s.cards).filter(k => s.cards[k].d <= endOfDay(now)).sort((a, b) => s.cards[a].d - s.cards[b].d);
export const known = (s, id) => !!s.cards[id];
export const strength = c => !c ? 0 : c.s < 4 ? 1 : c.s < 21 ? 2 : 3; // learning, familiar, solid

function logOf(s, now = Date.now()) { const d = s.log[today(now)] ||= {}; return d[s.dev] ||= { ms: 0, rev: 0, ok: 0, neu: 0, ex: 0 }; }
export const addTime = ms => update(s => { logOf(s).ms += ms; });
export const countEx = n => update(s => { logOf(s).ex += n; });
export const dayTotal = (s, d) => Object.values(s.log[d] || {}).reduce((a, x) => ({ ms: a.ms + x.ms, rev: a.rev + x.rev, ok: a.ok + x.ok, neu: a.neu + x.neu, ex: a.ex + x.ex }), { ms: 0, rev: 0, ok: 0, neu: 0, ex: 0 });
const active = (s, d) => { const t = dayTotal(s, d); return t.rev + t.neu + t.ex > 0; };
/** Days in a row. One missed day is forgiven, so a single busy day does not wipe it out. */
export function streak(s, now = Date.now()) {
  let n = 0, gap = 0;
  for (let i = 0; i < 1000; i++) { if (active(s, today(now - i * DAY))) { n++; gap = 0; } else if (i > 0 && ++gap > 1) break; }
  return n;
}

export function finish(id, score = 1) { update(s => { const o = s.done[id]; s.done[id] = { t: Date.now(), s: Math.max(o ? o.s : 0, score) }; }); }
export function miss(id, ok) {
  update(s => { const m = s.miss[id]; if (!ok) s.miss[id] = { n: 2, t: Date.now() }; else if (m) { if (m.n <= 1) s.miss[id] = { n: 0, t: Date.now() }; else s.miss[id] = { n: m.n - 1, t: Date.now() }; } });
}

/** Merge two states: for every entry the more recent one wins; study logs are kept per device and added up. */
export function merge(a, b) {
  const newer = (x = {}, y = {}, t) => { const o = { ...x }; for (const k in y) if (!o[k] || t(y[k]) > t(o[k])) o[k] = y[k]; return o; };
  const log = {}; for (const d of new Set([...Object.keys(a.log), ...Object.keys(b.log)])) { const x = a.log[d] || {}, y = b.log[d] || {}; log[d] = { ...x }; for (const k in y) if (!x[k] || y[k].ms > x[k].ms) log[d][k] = y[k]; }
  const done = { ...a.done }; for (const k in b.done) { const x = done[k], y = b.done[k]; done[k] = x ? { t: Math.max(x.t, y.t), s: Math.max(x.s, y.s) } : y; }
  const exam = { ...a.exam }; for (const k in b.exam) { const seen = new Set((exam[k] || []).map(r => r.t)); exam[k] = [...(exam[k] || []), ...b.exam[k].filter(r => !seen.has(r.t))].sort((p, q) => p.t - q.t); }
  return { ...a, created: Math.min(a.created, b.created), start: Math.max(a.start, b.start), set: (b.set.t || 0) > (a.set.t || 0) ? { ...b.set, remind: a.set.remind } : a.set,
    cards: newer(a.cards, b.cards, x => x.lr), miss: newer(a.miss, b.miss, x => x.t), text: newer(a.text, b.text, x => x.t), done, exam, log };
}
export function importState(json) {
  const b = JSON.parse(json); if (!b || b.v !== 1 || !b.cards || !b.log || !b.done || !b.set) throw new Error('This is not a Deutschweg backup file.');
  update(() => { S = merge(S, { ...fresh(), ...b, set: { ...fresh().set, ...b.set } }); }); flush();
}
export function reset() { S = fresh(); flush(); subs.forEach(f => f()); }
