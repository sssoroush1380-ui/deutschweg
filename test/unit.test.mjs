// Tests for the learning engine and the course data. Run: npm test
import test from 'node:test'; import assert from 'node:assert/strict';
import { build } from 'esbuild'; import { readFileSync, existsSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const dir = mkdtempSync(join(tmpdir(), 'dw-')), out = join(dir, 'core.mjs');
await build({ stdin: { contents: "export * as T from './text.js';export * as S from './store.js';export * as K from './course.js';export * as D from './drills.js';export * as G from './german.js';", resolveDir: 'app/src' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const { T, S, K, D, G } = await import(pathToFileURL(out)); const C = JSON.parse(readFileSync('app/data/content.json', 'utf8')); K.setContent(C); S.load();
const DAY = 864e5, clip = s => { const f = v => { const k = T.clipKey(v, s.de); return existsSync(`app/audio/${k.at(-1)}/${k}.ogg`); }; return f('m') || f('f'); };

test('answers: forgiving about umlauts, case and punctuation, strict about endings', () => {
  assert.ok(T.check('ich heisse anna', ['Ich heiße Anna.']).ok); assert.ok(T.check('schoen', ['schön']).ok); assert.ok(!T.check('schon', ['schön']).ok);
  assert.ok(!T.check('den Mann', ['dem Mann']).ok); assert.ok(T.check('den Mann', ['dem Mann']).near); assert.ok(!T.check('', ['der']).ok); assert.ok(T.check('der tisch', ['der Tisch']).caps); assert.ok(!T.check('der Tisch', ['der Tisch']).caps); assert.ok(!T.check('Schoener Tisch', ['Schöner Tisch']).caps);
});
test('word diff marks the missing word', () => { const d = T.diffWords('ich gehe Hause', 'Ich gehe nach Hause.'); assert.deepEqual(d.words.map(w => w.hit), [true, true, false, true]); });
test('numbers and clock', () => { assert.equal(G.num(21), 'einundzwanzig'); assert.equal(G.num(999), 'neunhundertneunundneunzig'); assert.equal(G.num(1999), 'eintausendneunhundertneunundneunzig'); assert.equal(G.everyday(6, 30), 'halb sieben'); assert.equal(G.everyday(12, 45), 'Viertel vor eins'); assert.equal(G.official(1, 5), 'ein Uhr fünf'); });
test('spaced repetition: gaps grow, a lapse shortens them', () => {
  let c, t = Date.now(), gaps = []; for (let i = 0; i < 6; i++) { c = S.schedule(c, 3, t); gaps.push((c.d - t) / DAY); t = c.d; }
  for (let i = 1; i < 6; i++) assert.ok(gaps[i] > gaps[i - 1] * .95, gaps.join()); assert.ok(gaps[0] >= 1 && gaps[5] > 60); const l = S.schedule(c, 1, t); assert.ok((l.d - t) / DAY < gaps[5] / 4);
});
test('merging two devices keeps the newest review and all days, in both directions', () => {
  const a = S.fresh(), b = S.fresh(); a.dev = 'a'; b.dev = 'b'; a.cards = { x: { lr: 5, s: 1 }, y: { lr: 1 } }; b.cards = { x: { lr: 9, s: 2 }, z: { lr: 3 } }; a.log = { d1: { a: { ms: 10, rev: 1, ok: 1, neu: 0, ex: 0 } } }; b.log = { d1: { b: { ms: 20, rev: 2, ok: 1, neu: 0, ex: 0 } } }; a.done = { q: { t: 1, s: .9 } }; b.done = { q: { t: 2, s: .5 } };
  for (const m of [S.merge(a, b), S.merge(b, a)]) { assert.equal(m.cards.x.s, 2); assert.equal(Object.keys(m.cards).length, 3); assert.equal(S.dayTotal(m, 'd1').ms, 30); assert.equal(m.done.q.s, .9); }
  const m = S.merge(a, b); assert.deepEqual(S.merge(m, b).cards, m.cards);
});
test('bad backup files are refused', () => { for (const x of ['{}', '[]', 'null', '{"v":2}']) assert.throws(() => S.importState(x)); });
test('streak forgives one missed day, not two', () => { const s = S.fresh(), n = Date.now(), on = k => { s.log[S.today(n - k * DAY)] = { a: { ms: 1, rev: 1, ok: 1, neu: 0, ex: 0 } }; }; [0, 1, 3, 4].forEach(on); assert.equal(S.streak(s, n), 4); on(7); assert.equal(S.streak(s, n), 4); });
test('course: complete and consistent', () => {
  assert.equal(C.units.length, 24); const ids = new Set(); for (const u of C.units) { const packs = u.steps.filter(s => s.k === 'words').flatMap(s => s.words); assert.equal(packs.length, C.words.filter(w => w.u === u.id).length); for (const s of u.steps) { assert.ok(!ids.has(s.id), s.id); ids.add(s.id); assert.equal(K.findStep(s.id), s); } assert.equal(u.steps.at(-1).k, 'test'); }
  for (const w of C.words) for (const k of ['h', 'en', 'fa', 'ex', 'exen']) assert.ok(w[k], w.id + ' ' + k); assert.equal(new Set(C.words.map(w => w.id)).size, C.words.length);
});
const valid = x => {
  if (x.t === 'mc') { assert.ok(x.a >= 0 && x.a < x.o.length && x.o.length > 1, JSON.stringify(x)); assert.equal(new Set(x.o).size, x.o.length, JSON.stringify(x.o)); }
  if (['gap', 'tr', 'type'].includes(x.t)) { assert.ok(x.a.length, JSON.stringify(x)); for (const a of x.a) assert.ok(T.check(a, x.a).ok, a); }
  if (x.t === 'dict') assert.ok(T.check(x.say.de, [x.say.de]).ok); if (x.t === 'ord') for (const a of x.s) assert.equal(T.norm(a).split(' ').sort().join(), T.norm(x.s[0]).split(' ').sort().join(), 'same words: ' + a);
};
test('every exercise can be solved, and every generator works at every level', () => {
  for (const u of C.units) { for (const g of u.gram) g.q.forEach(valid); u.dialog.q.concat(u.read.q).forEach(valid); D.unitTest(u).forEach(valid); for (const s of u.steps) if (s.k === 'words') D.lessonWords(s.words).forEach(valid); for (const [k] of D.MODES) for (let i = 0; i < 4; i++) { const it = D.D[k](u.id, k === 'match' ? 4 : 10); assert.ok(it.length >= (k === 'match' ? 4 : 8), `${k} in unit ${u.id}: ${it.length}`); it.forEach(valid); } }
  C.placement.forEach(valid); C.exams.forEach(e => e.parts.forEach(p => p.items.forEach(i => i.q && valid(i.q))));
});
test('the daily plan leads through the whole course', () => {
  for (const min of [15, 30, 60]) { const s = S.fresh(); s.set.minutes = min; let days = 0; while (K.nextSteps(s, 1).length && days++ < 2000) { const p = K.makePlan(s, min); const st = p.items.filter(i => i.k === 'step'); assert.ok(st.length, 'a step every day'); for (const i of st) s.done[i.id] = { t: 1, s: .9 }; } console.log(`  ${min} min a day: about ${days} study days`); assert.ok(days < 700); }
});
test('a passed unit test closes the unit', () => { const s = S.fresh(); s.done['u1:test'] = { t: 1, s: .9 }; assert.equal(K.currentUnit(s), 2); s.start = 5; assert.equal(K.currentUnit(s), 5); });
test('every line that can be played has a clip', { skip: !existsSync('app/audio') }, () => {
  const L = []; for (const w of C.words) L.push({ de: D.full(w) }, { de: w.ex }); for (const u of C.units) { L.push(...u.dialog.lines, ...u.read.lines, ...u.phrases, ...u.speak.q, ...u.speak.q.map(q => ({ de: q.model }))); for (const g of u.gram) for (const b of g.b) if (b.ex) L.push(...b.ex); }
  for (const e of C.exams) for (const p of e.parts) for (const i of p.items) if (i.audio) L.push(...i.audio); C.medical.forEach(m => L.push(...m.p)); for (const n of G.SPOKEN_NUMBERS) L.push({ de: G.num(n) }); for (let i = 0; i < 20; i++) for (const x of D.D.clock(1, 10)) L.push(x.listen);
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß') L.push({ de: l }); const fill = (x, a) => T.strip(x.q).replace(/\s*\([^)]*\)$/, '').replace('___', a);
  for (const u of C.units) for (const g of u.gram) for (const x of g.q) { if (x.t === 'tr') L.push({ de: x.a[0] }); if (x.t === 'ord') L.push({ de: x.s[0] }); if (x.t === 'gap' && /[.!?]/.test(x.q)) L.push({ de: fill(x, x.a[0]) }); }
  const miss = L.filter(l => !clip(l)); assert.equal(miss.length, 0, `${miss.length} missing, e.g. ${miss.slice(0, 12).map(m => m.de).join(' | ')}`); console.log('  ' + L.length + ' lines checked');
});
