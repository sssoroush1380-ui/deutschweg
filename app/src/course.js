// Course structure: the steps of every unit, and the plan for today.
import { today, dueCards, DAY } from './store.js';
import { shuffle } from './text.js';
export let C = null; export const W = {}, P = {}, EX = {};
export function setContent(c) {
  C = c;
  for (const w of c.words) W[w.id] = w;
  for (const u of c.units) {
    u.phrases.forEach((p, i) => { P[`p:${u.id}:${i}`] = p; });
    for (const g of u.gram) g.q.forEach((q, i) => { q.id = g.id + '#' + i; q.g = g.id; EX[q.id] = q; });
    u.steps = steps(u);
  }
  c.medical.forEach((m, i) => m.p.forEach((p, j) => { P[`p:m${i}:${j}`] = p; }));
}
export const cardOf = id => id.startsWith('w:') ? W[id.slice(2)] : P[id];
const chunk = (a, n) => { const k = Math.max(1, Math.round(a.length / n)), r = []; for (let i = 0; i < k; i++) r.push(a.slice(Math.floor(i * a.length / k), Math.floor((i + 1) * a.length / k))); return r; };
export const packs = u => chunk(C.words.filter(w => w.u === u), 10);

function steps(u) {
  const id = k => `u${u.id}:${k}`, g = u.gram.map(x => ({ id: id(x.id), k: 'gram', g: x, title: x.title, min: 10 }));
  const rest = [g[0], { id: id('dialog'), k: 'dialog', title: 'Dialogue: ' + u.dialog.title, min: 7 }, { id: id('phr'), k: 'phr', title: 'Phrases you will really use', min: 5 }, g[1],
    { id: id('read'), k: 'read', title: 'Story: ' + u.read.title, min: 7 }, g[2], { id: id('speak'), k: 'speak', title: 'Speaking: ' + u.speak.title, min: 6 }, { id: id('write'), k: 'write', title: 'Writing: ' + u.write.title, min: 10 }].filter(Boolean);
  const ps = packs(u.id).map((w, i, a) => ({ id: id('w' + i), k: 'words', words: w, title: `New words ${i + 1} of ${a.length}`, min: 7 }));
  const out = []; let used = 0;
  rest.forEach((s, i) => { const want = Math.ceil((i + 1) * ps.length / rest.length); while (used < want) out.push(ps[used++]); out.push(s); });
  while (used < ps.length) out.push(ps[used++]);
  out.push({ id: id('test'), k: 'test', title: 'Unit test', min: 10 });
  return out.map(s => ({ ...s, u: u.id }));
}
export const findStep = id => { const u = C.units.find(x => id.startsWith(`u${x.id}:`)); return u && u.steps.find(s => s.id === id); };
export const unitDone = (s, u) => u.steps.filter(x => s.done[x.id]).length / u.steps.length;
/** The next open steps on the path, from the placement unit on. A passed unit test closes its unit. */
export function nextSteps(s, n = 1, skip = () => false) {
  const out = [];
  for (const u of C.units) {
    if (u.id < s.start || s.done[`u${u.id}:test`]?.s >= .8) continue;
    for (const st of u.steps) if (!s.done[st.id] && !skip(st)) { out.push(st); if (out.length >= n) return out; }
  }
  return out;
}
export const currentUnit = s => { const n = nextSteps(s, 1)[0]; return n ? n.u : 24; };
export const doneLessons = s => C.units.flatMap(u => u.gram.filter(g => s.done[`u${u.id}:${g.id}`] || u.id < s.start));
export const CAP = { 15: 25, 30: 45, 60: 80 };

/** Plan for one day: reviews first, then new material, then listening, output and a mixed grammar round. */
export function makePlan(s, minutes = s.set.minutes) {
  const due = dueCards(s).length, cap = CAP[minutes], items = [], late = due > cap * 1.6;
  if (due) items.push({ k: 'review', n: Math.min(due, cap), min: Math.max(1, Math.round(Math.min(due, cap) / 6)) });
  let left = minutes * .85 - (items[0]?.min || 0), wp = minutes / 15; // at most 1, 2 or 4 word packs a day
  for (const st of nextSteps(s, 12, st => late && st.k === 'words')) { if (items.some(x => x.k === 'step') && (left < st.min * .6 || (st.k === 'words' && wp < 1))) break; items.push({ k: 'step', id: st.id, min: st.min }); left -= st.min; if (st.k === 'words') wp--; }
  const lessons = doneLessons(s).length;
  if (lessons >= 2) items.push({ k: 'mix', min: minutes === 15 ? 3 : 5 });
  const u = currentUnit(s);
  if (minutes >= 30 && (u > 1 || s.done['u1:dialog'])) items.push({ k: 'listen', min: 4 });
  if (minutes >= 60 && u > 1) items.push({ k: 'shadow', u: Math.max(1, u - 1), min: 5 });
  return { day: today(), minutes, late, items: items.map(x => ({ ...x, done: false })) };
}
export const planLeft = p => p ? p.items.filter(i => !i.done) : [];

/** Mixed grammar: earlier mistakes first, then older lessons, never two of the same lesson in a row if avoidable. */
export function mixItems(s, n = 10) {
  const bad = Object.keys(s.miss).filter(k => s.miss[k].n > 0 && EX[k]).sort((a, b) => s.miss[a].t - s.miss[b].t).slice(0, Math.ceil(n / 2)).map(k => EX[k]);
  const pool = shuffle(doneLessons(s)); let out = [...bad], guard = 0;
  while (out.length < n && pool.length && guard++ < 200) { const g = pool[guard % pool.length], q = g.q[Math.floor(Math.random() * g.q.length)]; if (!out.includes(q)) out.push(q); }
  out = shuffle(out);
  for (let i = 1; i < out.length; i++) if (out[i].g === out[i - 1].g) { const j = out.findIndex((x, k) => k > i && x.g !== out[i].g); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const mistakes = s => Object.keys(s.miss).filter(k => s.miss[k].n > 0 && EX[k]).map(k => EX[k]);
export { DAY };
