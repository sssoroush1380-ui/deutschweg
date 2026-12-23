import './polyfill.js';
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as S from './store.js';
import { C, setContent, W, findStep, unitDone, currentUnit, nextSteps, makePlan, mixItems, mistakes, packs, doneLessons } from './course.js';
import { D, MODES, full } from './drills.js';
import { num } from './german.js';
import { norm, fold, pick } from './text.js';
import { N, stopAll } from './audio.js';
import { Runner } from './runner.jsx';
import { GramText, PhraseList, Result, Review, Shadow, Step, Top } from './steps.jsx';
import { Exam, Placement } from './exam.jsx';
import { Bar, Btn, En, Fa, Icon, Rich, Say, useStore, Word } from './ui.jsx';
import { Why } from './why.jsx';

export const go = h => { location.hash = '#/' + h; };
const back = () => { stopAll(); if (history.length > 1 && sessionStorage.nav > 0) history.back(); else go(''); };
const KI = { words: 'words', gram: 'gram', dialog: 'ear', read: 'book', phr: 'talk', speak: 'mic', write: 'pen', test: 'flag', review: 'repeat', mix: 'mix', listen: 'ear', shadow: 'mic' };

function useRoute() { const [r, set] = useState(location.hash.slice(2)); useEffect(() => { const f = () => { sessionStorage.nav = (+sessionStorage.nav || 0) + 1; stopAll(); set(location.hash.slice(2)); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); return r; }

function App() {
  const s = useStore(), r = useRoute(), [a, b] = r.split('/').map(decodeURIComponent);
  useEffect(() => { const q = matchMedia('(prefers-color-scheme: dark)'); const f = () => { const d = s.set.theme === 'dark' || (s.set.theme === 'auto' && q.matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; try { N?.theme(d); } catch { /* older shell */ } }; f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, [s.set.theme]);
  if (!s.set.onboarded && a !== 'place') return <Welcome />;
  const lesson = { step: () => <Step key={b} id={b} exit={back} done={() => { tick('step', b); back(); }} />, plan: () => <PlanItem key={b} i={+b} />, review: () => <ReviewScreen />, drill: () => <Drill key={b} k={b} />, exam: () => <Exam key={b} id={b} exit={back} />, mistakes: () => <Mistakes />,
    place: () => <Placement exit={() => { if (!s.set.onboarded) S.setOpt('onboarded', true); go(''); }} onSet={u => { S.update(x => { x.start = u; x.plan = null; }); S.setOpt('onboarded', true); go(''); }} /> }[a];
  if (lesson) return lesson();
  const page = { '': () => <Home s={s} />, course: () => <Course s={s} />, unit: () => <Unit s={s} u={C.units[+b - 1]} />, words: () => <Words s={s} />, train: () => <Train s={s} />, more: () => <More s={s} />, grammar: () => <Grammar id={b} />, phrases: () => <AllPhrases />, medical: () => <Medical s={s} />, exams: () => <Exams s={s} />, stats: () => <Stats s={s} />, settings: () => <Settings s={s} />, why: () => <Sub title="Why this works"><Why /></Sub>, verbs: () => <Verbs />, licences: () => <Licences /> }[a] || (() => <Home s={s} />);
  const tab = ['', 'course', 'words', 'train'].includes(a) ? a : a === 'unit' ? 'course' : 'more';
  return <div class="shell"><nav class="nav" aria-label="Main">{[['', 'home', 'Today'], ['course', 'path', 'Course'], ['words', 'words', 'Words'], ['train', 'train', 'Train'], ['more', 'more', 'More']].map(([k, i, t]) => <a href={'#/' + k} class={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined}><Icon n={i} /><span>{t}</span></a>)}</nav><div class="body">{page()}</div></div>;
}
const Sub = ({ title, sub, children }) => <div class="page"><Top title={title} sub={sub} exit={back} />{children}</div>;

// --- first start ---
function Welcome() {
  const [st, set] = useState(0), s = S.get(); const end = to => { S.setOpt('onboarded', true); go(to); };
  return <div class="page wel"><div class="plate"><p class="lab">Deutschweg</p><h1>From your first word to the end of A2</h1></div>
    {st === 0 ? <><p>24 stations. At each one: words, grammar, a dialogue, a story, speaking, writing and a test. The app plans every day for you and brings words back just before you forget them.</p>
      <p>Everything works offline, and your progress stays on this device.</p>
      <h3>How much time do you have on a normal day?</h3><div class="opts short">{[15, 30, 60].map(m => <button type="button" class={'opt' + (s.set.minutes === m ? ' sel' : '')} onClick={() => S.setOpt('minutes', m)}>{m} min</button>)}</div>
      <p class="muted">Every day a little beats one long evening a week. You can change this at any time.</p>
      <h3>Help languages</h3><Toggle k="en" t="English translations" /><Toggle k="fa" t="Persian translations and grammar notes (فارسی)" />
      <div class="row"><Btn c="go" onClick={() => set(1)}>Next</Btn></div></>
      : <><h3>Where do you want to start?</h3><div class="row col"><Btn c="go" onClick={() => end('')}>I am a beginner: start with unit 1</Btn><Btn onClick={() => go('place')}>I know some German: find my unit (5–10 min)</Btn></div></>}</div>;
}

// --- today ---
function plan() { const s = S.get(); if (!s.plan || s.plan.day !== S.today() || s.plan.minutes !== s.set.minutes) S.update(x => { x.plan = makePlan(x); }); return S.get().plan; }
function tick(k, id) { S.update(s => { const i = s.plan?.items.find(x => !x.done && x.k === k && (id === undefined || x.id === id)); if (i) i.done = true; }); }
function info(it, s) {
  if (it.k === 'step') { const x = findStep(it.id); return { t: x.title, d: `Unit ${x.u} · ${C.units[x.u - 1].title}`, i: KI[x.k] }; }
  return { review: { t: `${it.n} reviews`, d: 'Words and phrases that are about to fade', i: KI.review }, mix: { t: 'Mixed grammar', d: 'Earlier topics and your last mistakes', i: KI.mix }, listen: { t: 'Dictation', d: 'Hear it, write it', i: KI.listen }, shadow: { t: 'Speak along', d: `Dialogue from unit ${it.u}`, i: KI.shadow } }[it.k];
}
function Home({ s }) {
  useEffect(() => { plan(); }, [s.set.minutes]); const p = s.plan && s.plan.day === S.today() ? s.plan : makePlan(s);
  const next = p.items.findIndex(x => !x.done), left = p.items.filter(x => !x.done).reduce((a, x) => a + x.min, 0), t = S.dayTotal(s, S.today()), st = S.streak(s), cu = currentUnit(s), u = C.units[cu - 1];
  const days = [...Array(7)].map((_, i) => { const d = Date.now() - (6 - i) * S.DAY, x = S.dayTotal(s, S.today(d)); return { l: 'SMTWTFS'[new Date(d - 3 * 36e5).getDay()], on: x.rev + x.neu + x.ex > 0, now: i === 6 }; });
  const more = () => S.update(x => { const have = new Set(x.plan.items.map(i => i.id)); const add = nextSteps(x, 1, z => have.has(z.id))[0]; x.plan.items.push(add ? { k: 'step', id: add.id, min: add.min, done: false } : { k: 'mix', min: 5, done: false }); });
  return <div class="page home">
    <a class="plate" href={'#/unit/' + cu}><p class="lab">{u.level} · Station {cu} of 24</p><h1 lang="de">{u.title}</h1><p>{u.en}</p><Bar v={unitDone(s, u)} /></a>
    <section class="week"><div class="days" aria-label="Last seven days">{days.map(d => <span class={(d.on ? 'on ' : '') + (d.now ? 'now' : '')}>{d.l}</span>)}</div><p>{st > 0 ? <><b>{st}</b> {st === 1 ? 'day' : 'days'} in a row</> : 'Your first day starts now'} · {Math.round(t.ms / 6e4)} min today</p></section>
    <h2>{next < 0 ? 'Done for today' : 'Today'} {next >= 0 && <small>about {left} min</small>}</h2>
    {p.late && <p class="note">Many reviews have piled up, so today brings no new words. The pile will be gone in a few days.</p>}
    <ol class="plan">{p.items.map((it, i) => { const x = info(it, s); return <li class={it.done ? 'done' : i === next ? 'next' : ''}><button type="button" onClick={() => go('plan/' + i)}><span class="dot"><Icon n={it.done ? 'check' : x.i} s={20} /></span><span class="pt"><b><Rich t={x.t} /></b><span>{x.d}</span></span><span class="mn">{it.min} min</span></button></li>; })}</ol>
    {next >= 0 ? <div class="stick"><Btn c="go" onClick={() => go('plan/' + next)}>{next === 0 ? 'Start' : 'Continue'}</Btn></div>
      : <><p>Good work. Sleep helps your brain store what you learned today.</p><div class="row"><Btn onClick={more}>One more lesson</Btn><Btn c="text" onClick={() => go('train')}>Free training</Btn></div></>}
    {next >= 0 && <p class="muted">Bad day? Do only the first item. Coming back tomorrow matters more than finishing the list.</p>}
  </div>;
}
function PlanItem({ i }) {
  const it = useMemo(() => plan().items[i], []); const [res, setRes] = useState(null); const s = S.get(); const u = currentUnit(s);
  const items = useMemo(() => !it ? [] : it.k === 'mix' ? mixItems(s, s.set.minutes === 15 ? 6 : 10) : it.k === 'listen' ? D.dictation(Math.max(1, u - 1), 6) : [], []);
  const fin = () => S.update(x => { if (x.plan.items[i]) x.plan.items[i].done = true; });
  if (!it) { setTimeout(() => go(''), 0); return null; }
  if (it.k === 'step') return <Step id={it.id} exit={back} done={() => { fin(); back(); }} />;
  if (it.k === 'review') return <Review ids={S.dueCards().slice(0, it.n)} exit={back} done={() => { fin(); back(); }} />;
  if (res !== null) return <Result score={res} title={info(it, s).t} onDone={back} />;
  if (it.k === 'shadow') return <Shadow lines={C.units[it.u - 1].dialog.lines} exit={back} onDone={() => { fin(); S.countEx(1); back(); }} />;
  return <Runner items={items} onExit={back} onDone={x => { fin(); setRes(x); }} />;
}
function ReviewScreen() { const [r, set] = useState(null); const s = S.get(); const ids = useMemo(() => S.dueCards(s).slice(0, 60), []); return r ? <Result score={r[0]} title={r[1] + ' reviews'} onDone={back} /> : <Review ids={ids} exit={back} done={(a, n) => { tick('review'); n ? set([a, n]) : back(); }} />; }

// --- course ---
function Course({ s }) {
  const cu = currentUnit(s);
  return <div class="page"><h1>Course</h1><p class="muted">24 stations. Follow the line, or get on anywhere.</p>{['A1', 'A2'].map(l => <section class={'tram ' + l}><h2><span class="badge">{l}</span> {l === 'A1' ? 'First steps' : 'Everyday life'}</h2><ol>{C.units.filter(u => u.level === l).map(u => { const d = unitDone(s, u), ok = s.done[`u${u.id}:test`]?.s >= .8; return <li class={(ok ? 'ok ' : '') + (u.id === cu ? 'cur' : '')}><a href={'#/unit/' + u.id}><span class="st">{ok ? <Icon n="check" s={16} /> : u.id}</span><span class="pt"><b lang="de">{u.title}</b><span>{u.en}</span></span>{d > 0 && !ok && <span class="mn">{Math.round(d * 100)}%</span>}</a></li>; })}<li class="term"><a href="#/exams"><span class="st"><Icon n="flag" s={16} /></span><span class="pt"><b>{l} checkpoint exam</b><span>Reading, listening, writing, speaking</span></span></a></li></ol></section>)}</div>;
}
function Unit({ s, u }) {
  if (!u) return <Home s={s} />; const nx = u.steps.find(x => !s.done[x.id]);
  return <div class="page"><Top title={<span lang="de">{u.title}</span>} sub={`Unit ${u.id} · ${u.level} · ${u.en}`} exit={() => go('course')} /><Fa t={u.fa} /><div class="goals"><h3>After this unit you can</h3><ul>{u.goals.map(g => <li>{g}</li>)}</ul></div>
    <ol class="plan steps">{u.steps.map(x => <li class={s.done[x.id] ? 'done' : x === nx ? 'next' : ''}><a href={'#/step/' + x.id}><span class="dot"><Icon n={s.done[x.id] ? 'check' : KI[x.k]} s={20} /></span><span class="pt"><b><Rich t={x.title} /></b>{x.k === 'words' && <span lang="de">{x.words.slice(0, 4).map(w => w.h).join(', ')} …</span>}</span><span class="mn">{s.done[x.id] && s.done[x.id].s < 1 ? Math.round(s.done[x.id].s * 100) + '%' : x.min + ' min'}</span></a></li>)}</ol></div>;
}

// --- words ---
function Words({ s }) {
  const [q, setQ] = useState(''), [f, setF] = useState('mine'), [open, setOpen] = useState(null), [lim, setLim] = useState(60);
  const k = fold(q), list = useMemo(() => { let l = C.words; if (k.length > 1) { const sc = w => { const h = fold(w.h), a = fold(full(w)); return h === k || a === k ? 0 : h.startsWith(k) ? 1 : norm(w.en).split(/ (?:or )?/).includes(norm(q)) ? 2 : h.includes(k) ? 3 : w.en.toLowerCase().includes(q.toLowerCase().trim()) || (w.fa || '').includes(q.trim()) ? 4 : 9; }; return l.map(w => [sc(w), w]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
    return f === 'mine' ? l.filter(w => s.cards['w:' + w.id]).sort((a, b) => s.cards['w:' + a.id].s - s.cards['w:' + b.id].s) : f === 'all' ? l.filter(w => w.u > 0) : l.filter(w => w.u === +f); }, [q, f, s.cards, Object.keys(s.cards).length]);
  useEffect(() => setLim(60), [q, f]); const cnt = [0, 0, 0, 0]; C.words.forEach(w => cnt[S.strength(s.cards['w:' + w.id])]++); const due = S.dueCards(s).length;
  return <div class="page"><h1>Words</h1><div class="cnts"><p><b>{cnt[1]}</b>learning</p><p><b>{cnt[2]}</b>familiar</p><p><b>{cnt[3]}</b>solid</p><p><b>{C.words.length}</b>in the course</p></div>
    {due > 0 && <Btn c="go" onClick={() => go('review')}>Review {due} now</Btn>}
    <label class="srch"><Icon n="search" s={20} /><input type="search" value={q} onInput={e => setQ(e.target.value)} placeholder="Search German, English or Persian" aria-label="Search words" /></label>
    {k.length < 2 && <select class="inp sel" value={f} onChange={e => setF(e.target.value)} aria-label="Show"><option value="mine">My words, weakest first</option><option value="all">All words</option>{C.units.map(u => <option value={u.id}>Unit {u.id}: {u.title}</option>)}<option value="0">Medical German</option></select>}
    {!list.length && <p class="note">{k.length > 1 ? 'No word found. Try the basic form, for example “gehen” instead of “ging”.' : 'No words yet. They appear here after your first word lesson.'}</p>}
    <ul class="wl">{list.slice(0, lim).map(w => <li class={open === w.id ? 'open' : ''}><button type="button" class="wr1" onClick={() => setOpen(open === w.id ? null : w.id)} aria-expanded={open === w.id}><i class={'s s' + S.strength(s.cards['w:' + w.id])} /><Word w={w} /><span class="en">{w.en}</span></button>{open === w.id && <WordInfo w={w} s={s} />}</li>)}</ul>
    {list.length > lim && <Btn onClick={() => setLim(lim + 100)}>Show more</Btn>}</div>;
}
function WordInfo({ w, s }) {
  const c = s.cards['w:' + w.id];
  return <div class="wi"><p><Say s={{ de: full(w) }} slow /> {w.pl && <span lang="de">{w.pl[0] === '(' ? 'only plural' : 'die ' + w.pl}</span>}{w.forms && <span lang="de">{w.forms}</span>}{w.alt && <span> also: <span lang="de">{w.alt}</span></span>}</p><Fa t={w.fa} /><div class="exb"><Say s={{ de: w.ex }} /><div><p lang="de">{w.ex}</p><p class="en">{w.exen}</p></div></div>{w.tip && <p class="tip"><Rich t={w.tip} /></p>}
    {c ? <p class="muted">Next review: {c.d < Date.now() ? 'now' : new Date(c.d).toLocaleDateString()} · forgotten {c.l}×</p> : <Btn onClick={() => S.rate('w:' + w.id, S.Rating.Good)}>Add to my reviews</Btn>}</div>;
}

// --- training ---
function Train({ s }) {
  const m = mistakes(s).length, d = doneLessons(s).length;
  return <div class="page"><h1>Train</h1><p class="muted">Ten quick questions on one skill. The level follows your current unit.</p>
    <div class="hot"><button type="button" onClick={() => go('drill/mix')} disabled={!d}><Icon n="mix" /><b>Mixed grammar</b><span>{d ? 'All topics you have done' : 'After your first grammar lesson'}</span></button><button type="button" onClick={() => go('mistakes')} disabled={!m}><Icon n="repeat" /><b>My mistakes</b><span>{m ? `${m} waiting` : 'None right now'}</span></button></div>
    <ul class="modes">{MODES.map(([k, t, x]) => <li><a href={'#/drill/' + k}><b>{t}</b><span>{x}</span><Icon n="next" s={18} /></a></li>)}</ul></div>;
}
function Drill({ k }) {
  const [n, setN] = useState(0), [r, setR] = useState(null), s = S.get(), u = currentUnit(s); const items = useMemo(() => k === 'mix' ? mixItems(s, 12) : (D[k] || D.articles)(u, k === 'match' ? 4 : 10), [n]); const t = k === 'mix' ? 'Mixed grammar' : (MODES.find(m => m[0] === k) || MODES[0])[1];
  if (r !== null) return <Result score={r} title={t} onDone={() => { setR(null); setN(n + 1); go('train'); }} again={() => { setN(n + 1); setR(null); }} />;
  return <Runner key={n} items={items} onExit={back} onDone={x => { if (k === 'mix') tick('mix'); if (k === 'dictation') tick('listen'); setR(x); }} />;
}
function Mistakes() { const [r, setR] = useState(null); const items = useMemo(() => mistakes(S.get()).slice(0, 15), []); if (!items.length) { setTimeout(() => go('train'), 0); return null; } return r !== null ? <Result score={r} title="My mistakes" lines={['A mistake leaves this list after two correct answers.']} onDone={() => go('train')} /> : <Runner items={items} onExit={back} onDone={setR} />; }

// --- more ---
const LINKS = [['grammar', 'Grammar reference', 'All 50 lessons, to look things up', 'gram'], ['verbs', 'Verb tables', 'Present, Perfekt and past forms', 'repeat'], ['phrases', 'Phrases', 'Useful blocks from every unit', 'talk'], ['exams', 'Checkpoint exams', 'One for A1, two for A2', 'flag'], ['medical', 'Medical German', 'A first step towards the Fachsprachprüfung', 'med'], ['stats', 'Progress', 'Time, words, streak', 'star'], ['why', 'Why this works', 'The research behind the app', 'book'], ['settings', 'Settings and backup', 'Move your progress to another device', 'more']];
const More = () => <div class="page"><h1>More</h1><ul class="modes ic2">{LINKS.map(([k, t, x, i]) => <li><a href={'#/' + k}><Icon n={i} /><b>{t}</b><span>{x}</span></a></li>)}</ul></div>;
function Grammar({ id }) {
  const all = C.units.flatMap(u => u.gram.map(g => ({ g, u }))), x = id && all.find(y => y.g.id === id), [q, setQ] = useState('');
  if (x) return <Sub title={<Rich t={x.g.title} />} sub={`Unit ${x.u.id}`}><GramText g={x.g} /><div class="stick"><Btn c="go" onClick={() => go('step/' + `u${x.u.id}:${x.g.id}`)}>Practise</Btn></div></Sub>;
  const hit = all.filter(({ g }) => !q || (g.title + ' ' + g.b.map(b => b.p || b.warn || '').join(' ')).toLowerCase().includes(q.toLowerCase()));
  return <Sub title="Grammar reference"><label class="srch"><Icon n="search" s={20} /><input type="search" value={q} onInput={e => setQ(e.target.value)} placeholder="Search, for example “dative” or “weil”" aria-label="Search grammar" /></label><ul class="modes">{hit.map(({ g, u }) => <li><a href={'#/grammar/' + g.id}><b><Rich t={g.title} /></b><span>Unit {u.id}</span><Icon n="next" s={18} /></a></li>)}</ul></Sub>;
}
function Verbs() {
  const [q, setQ] = useState(''), [o, setO] = useState(null); const l = C.verbs.filter(v => !q || fold(v.i).includes(fold(q)) || v.en.toLowerCase().includes(q.toLowerCase())); const P = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'];
  return <Sub title="Verb tables"><label class="srch"><Icon n="search" s={20} /><input type="search" value={q} onInput={e => setQ(e.target.value)} placeholder="Search a verb" aria-label="Search a verb" /></label><ul class="wl">{l.map(v => <li class={o === v.i ? 'open' : ''}><button type="button" class="wr1" onClick={() => setO(o === v.i ? null : v.i)} aria-expanded={o === v.i}><b lang="de">{v.i}</b><span class="en">{v.en}</span></button>{o === v.i && <div class="wi vt" lang="de"><dl>{v.p.map((f, i) => <><dt>{P[i]}</dt><dd>{f}</dd></>)}</dl><p>er/sie {v.aux} <b>{v.part}</b></p>{v.past && <p>Präteritum: er/sie <b>{v.past}</b></p>}</div>}</li>)}</ul></Sub>;
}
const AllPhrases = () => <Sub title="Phrases">{C.units.map(u => <details><summary><span class="muted">{u.id}</span> <span lang="de">{u.title}</span></summary><PhraseList list={u.phrases} /></details>)}</Sub>;
function Medical({ s }) {
  const ws = C.words.filter(w => w.u === 0), nw = ws.filter(w => !s.cards['w:' + w.id]), add = () => { nw.slice(0, 10).forEach(w => S.rate('w:' + w.id, S.Rating.Good)); };
  return <Sub title="Medical German" sub="Extra line: for work in a hospital or practice"><p>This part is optional. It does not replace preparation for the Fachsprachprüfung, which most states ask for on top of general B2 German, but it gives you the most common words and sentences early.</p>
    {C.medical.map(m => <details><summary>{m.title}</summary><PhraseList list={m.p} /></details>)}
    <details><summary>{ws.length} medical words</summary><ul class="wl">{ws.map(w => <li><div class="wr1"><i class={'s s' + S.strength(s.cards['w:' + w.id])} /><Word w={w} /><span class="en">{w.en}</span><Say s={{ de: full(w) }} /></div></li>)}</ul></details>
    {nw.length > 0 && <Btn c="go" onClick={add}>Add {Math.min(10, nw.length)} medical words to my reviews</Btn>}</Sub>;
}
function Exams({ s }) {
  return <Sub title="Checkpoint exams" sub="Original practice tests in the style of the common exams"><ul class="modes">{C.exams.map(e => { const r = s.exam[e.id]; const best = r && Math.max(...r.map(x => { const v = Object.values(x.r); return v.reduce((a, y) => a + y.ok / y.n, 0) / v.length; })); return <li><a href={'#/exam/' + e.id}><b>{e.title}</b><span>{r ? `Best result: ${Math.round(best * 100)}%` : `${e.parts.length} parts, about ${e.parts.reduce((a, p) => a + p.min, 0)} minutes`}</span><Icon n="next" s={18} /></a></li>; })}</ul><p class="muted">Take the A1 test after unit 12 and the A2 tests after unit 24. Before a real exam, also do the free official model test of the provider (Goethe-Institut, telc or ÖSD), because formats change. For the Goethe A2 exam you need 60 of 100 points, with at least 45 of 75 in the written part and 15 of 25 in the speaking part.</p></Sub>;
}
function Stats({ s }) {
  const d = [...Array(28)].map((_, i) => { const t = Date.now() - (27 - i) * S.DAY; return { t, ...S.dayTotal(s, S.today(t)) }; }), max = Math.max(15, ...d.map(x => x.ms / 6e4)); const all = Object.keys(s.log).map(k => S.dayTotal(s, k)).reduce((a, x) => ({ ms: a.ms + x.ms, rev: a.rev + x.rev, ok: a.ok + x.ok, ex: a.ex + x.ex }), { ms: 0, rev: 0, ok: 0, ex: 0 });
  const cs = Object.values(s.cards), soon = [...Array(7)].map((_, i) => cs.filter(c => i ? c.d > S.endOfDay() + (i - 1) * S.DAY && c.d <= S.endOfDay() + i * S.DAY : c.d <= S.endOfDay()).length);
  return <Sub title="Progress"><div class="cnts"><p><b>{(all.ms / 36e5).toFixed(1)}</b>hours in total</p><p><b>{S.streak(s)}</b>day streak</p><p><b>{all.rev ? Math.round(100 * all.ok / all.rev) + '%' : '–'}</b>reviews known</p><p><b>{C.units.filter(u => s.done[`u${u.id}:test`]?.s >= .8).length}</b>units closed</p></div>
    <h2>Minutes per day <small>last four weeks</small></h2><div class="chart" role="img" aria-label="Minutes studied per day in the last 28 days">{d.map(x => <i style={{ height: Math.max(2, 100 * x.ms / 6e4 / max) + '%' }} title={new Date(x.t).toLocaleDateString() + ': ' + Math.round(x.ms / 6e4) + ' min'} class={x.ms ? 'on' : ''} />)}</div><p class="ax"><span>4 weeks ago</span><span>highest: {Math.round(Math.max(...d.map(x => x.ms / 6e4)))} min</span><span>today</span></p>
    <h2>Reviews coming up</h2><ul class="skl">{soon.map((n, i) => <li><span>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(Date.now() + i * S.DAY).toLocaleDateString('en', { weekday: 'long' })}</span><Bar v={n / Math.max(1, ...soon)} /><b>{n}</b></li>)}</ul>
    <p class="muted">Teachers usually plan 150 to 200 lessons of 45 minutes for A1 and about as many again for A2. The app shows your real hours, so you can see where you stand.</p></Sub>;
}
function Toggle({ k, t, d }) { const s = S.get(); return <label class="tog"><span><b>{t}</b>{d && <span>{d}</span>}</span><input type="checkbox" role="switch" checked={!!s.set[k]} onChange={e => S.setOpt(k, e.target.checked)} /></label>; }
function Settings({ s }) {
  const [msg, setMsg] = useState(''), ref = useRef();
  const imp = async t => { try { S.importState(t); setMsg('Backup merged. Your progress from both devices is now together.'); } catch (e) { setMsg(e.message.includes('Deutschweg') ? e.message : 'This file could not be read.'); } };
  useEffect(() => { window.__dwImport = imp; window.__dwSaved = ok => setMsg(ok ? 'Backup saved.' : 'The backup was not saved.'); return () => { window.__dwImport = window.__dwSaved = null; }; }, []);
  const exp = () => { S.flush(); const j = JSON.stringify(S.get()), name = `deutschweg-${S.today()}.json`; if (N?.save) { N.save(name, j); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = name; a.click(); setMsg('Backup saved as ' + name + '.'); };
  const remind = v => { S.setOpt('remind', v); try { N?.remind(v); } catch { /* older shell */ } };
  const Seg = ({ k, o }) => <div class="opts short">{o.map(([v, t]) => <button type="button" class={'opt' + (s.set[k] === v ? ' sel' : '')} aria-pressed={s.set[k] === v} onClick={() => S.setOpt(k, v)}>{t}</button>)}</div>;
  return <Sub title="Settings and backup"><h2>Move your progress</h2><p>Save a backup on one device, send the file to yourself, and open it here on the other. Both are merged: nothing is overwritten.</p><div class="row"><Btn c="go" onClick={exp}>Save a backup</Btn><Btn onClick={() => N?.open ? N.open() : ref.current.click()}>Open a backup</Btn><input ref={ref} type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files[0]; if (f) imp(await f.text()); e.target.value = ''; }} /></div>{msg && <p class="note" role="status">{msg}</p>}
    <h2>Every day</h2><Seg k="minutes" o={[[15, '15 min'], [30, '30 min'], [60, '60 min']]} />{N?.remind && <label class="tog"><span><b>Daily reminder</b><span>Leave empty to switch it off</span></span><input type="time" value={s.set.remind} onChange={e => remind(e.target.value)} /></label>}
    <label class="tog"><span><b>Starting unit</b><span>Units before this one count as known</span></span><select value={s.start} onChange={e => S.update(x => { x.start = +e.target.value; x.plan = null; })}>{C.units.map(u => <option value={u.id}>{u.id} {u.title}</option>)}</select></label><Btn c="text" onClick={() => go('place')}>Take the placement test</Btn>
    <h2>Help</h2><Toggle k="en" t="English translations" /><Toggle k="fa" t="Persian translations and grammar notes" /><Toggle k="typing" t="Type the answers in reviews" d="Harder, and better for your memory. Off: cards you flip and rate yourself." />
    <h2>Sound</h2><Toggle k="autoplay" t="Play audio automatically" /><Seg k="rate" o={[[.75, 'Slow'], [.9, 'A little slower'], [1, 'Normal']]} />
    <h2>Look</h2><Seg k="theme" o={[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']]} />
    <h2>Start again</h2><p class="muted">Deletes all progress on this device.</p><Btn c="danger" onClick={() => { if (confirm('Delete all progress on this device? This cannot be undone. Save a backup first if you are not sure.')) { S.reset(); go(''); } }}>Delete all progress</Btn>
    <p class="muted"><a href="#/licences">About and licences</a></p></Sub>;
}
const Licences = () => <Sub title="About and licences"><p>Deutschweg 1.0. Free, without ads, without an account. It sends nothing to the internet. The one exception: speech recognition on Android is done by the phone's own speech service.</p><p>The German voices are computer voices, made with Supertonic 3. They are clear, but a real person sounds livelier, so listen to real German too.</p><ul class="pts"><li>Scheduling: ts-fsrs (MIT)</li><li>Interface: Preact (MIT)</li><li>Fonts: Barlow, Vazirmatn (SIL Open Font License)</li></ul><p>The full list with licences is in the source code, in the file LICENCES.md.</p></Sub>;

// --- start ---
(async () => {
  S.load(); sessionStorage.nav = 0;
  setContent(await (await fetch('data/content.json')).json());
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { S.flush(); stopAll(); } }); addEventListener('pagehide', S.flush);
  window.__dwBack = () => { if (location.hash.slice(2)) { back(); return true; } return false; };
  render(<App />, document.getElementById('app'));
})().catch(e => { console.error(e); const d = document.createElement('p'); d.className = 'page'; d.textContent = 'Deutschweg could not start. On Android, update “Android System WebView” and Chrome in the Play Store, then open the app again. (' + e.message + ')'; document.body.appendChild(d); });
