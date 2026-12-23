// Checkpoint exams (A1, A2) and the placement test.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { C } from './course.js';
import { get, update, countEx } from './store.js';
import { playAll, stopAll, play } from './audio.js';
import { check, shuffle } from './text.js';
import { SpeakBox, Top, WriteBox } from './steps.jsx';
import { useClock, Runner } from './runner.jsx';
import { Bar, Btn, Icon, Rich, Say } from './ui.jsx';

const SK = { lesen: 'Lesen · reading', hoeren: 'Hören · listening', schreiben: 'Schreiben · writing', sprechen: 'Sprechen · speaking' };
const right = (q, v) => v !== undefined && (q.t === 'mc' ? v === q.a : check(String(v), q.a).ok);
const RF = new Set(['richtig', 'falsch']);

function Clock({ min }) {
  const [s, set] = useState(min * 60); useEffect(() => { const t = setInterval(() => set(x => x - 1), 1000); return () => clearInterval(t); }, []);
  const a = Math.abs(s); return <span class={'clk' + (s < 0 ? ' over' : '')}>{s < 0 ? '+' : ''}{Math.floor(a / 60)}:{String(a % 60).padStart(2, '0')}</span>;
}
function Clip({ lines, max }) {
  const [n, setN] = useState(0), [on, setOn] = useState(false); const left = max - n;
  const go = async () => { if (on) return; setOn(true); setN(n + 1); await playAll(lines, () => { }); setOn(false); };
  return <div class="clip"><Btn c="sign" onClick={go} disabled={on || left < 1}><Icon n="play" s={18} /> {on ? 'Playing …' : left > 0 ? 'Play recording' : 'No plays left'}</Btn><span class="muted">{left > 0 ? `${left} ${left === 1 ? 'play' : 'plays'} left` : ''}</span></div>;
}

export function Exam({ id, exit }) {
  const ex = C.exams.find(e => e.id === id); useClock();
  const [pi, setPi] = useState(-1), [ans, setAns] = useState({}), [self, setSelf] = useState({}), [fin, setFin] = useState(null);
  useEffect(() => { scrollTo(0, 0); return stopAll; }, [pi, fin]);
  const items = p => p.items.map((x, i) => ({ x, i }));
  const score = () => { const r = {}; ex.parts.forEach((p, k) => { const s = r[p.skill] ||= { ok: 0, n: 0 }; p.items.forEach((x, i) => { const key = k + '.' + i; if (x.q) { s.n++; if (right(x.q, ans[key])) s.ok++; } else if (x.write || x.speak) { s.n++; s.ok += self[key] || 0; } }); }); return r; };
  if (fin) return <Results ex={ex} r={fin} ans={ans} exit={exit} />;
  if (pi < 0) return <div class="page"><Top title={ex.title} sub={'Level ' + ex.level} exit={exit} /><p>{ex.intro}</p>
    <ul class="pts">{ex.parts.map(p => <li><b>{p.title}</b> · {p.min} min</li>)}</ul>
    <p>Total: about {ex.parts.reduce((a, p) => a + p.min, 0)} minutes. The clock is only a guide; nothing stops when it runs out. You see the answers at the end.</p>
    <div class="stick"><Btn c="go" onClick={() => setPi(0)}>Start</Btn></div></div>;
  const p = ex.parts[pi], twice = /twice/i.test(p.intro), last = pi + 1 === ex.parts.length;
  const open = p.items.filter((x, i) => x.q && (ans[pi + '.' + i] ?? '') === '').length;
  const go = () => { if (last) { const r = score(); update(s => { (s.exam[id] ||= []).push({ t: Date.now(), r }); }); countEx(Object.values(r).reduce((a, x) => a + x.n, 0)); setFin(r); } else setPi(pi + 1); };
  return <div class="page"><Top title={p.title} sub={SK[p.skill]} exit={exit}><Clock key={pi} min={p.min} /></Top><Bar v={pi / ex.parts.length} /><p class="lead">{p.intro}</p>
    <div class="exam">{items(p).map(({ x, i }) => { const key = pi + '.' + i;
      if (x.text) return <div class={'etx' + (x.text.length > 1 ? ' many' : '')} lang="de">{x.text.map(t => <Rich t={t} tag="div" class="sheet pre" />)}</div>;
      if (x.audio) return <Clip key={key} lines={x.audio} max={twice ? 2 : 1} />;
      if (x.q) return x.q.t !== 'mc' ? <label key={key} class="eq"><b lang="de">{x.q.q}</b><input class="inp" lang="de" value={ans[key] || ''} onInput={e => setAns({ ...ans, [key]: e.target.value })} autocomplete="off" autocorrect={false} spellcheck={false} /></label> : <Q key={key} q={x.q} v={ans[key]} set={v => setAns({ ...ans, [key]: v })} />;
      if (x.write) return <WriteBox key={key} id={'exam:' + id + ':' + key} task={x.write} points={[]} words={x.words} model={x.model} label={self[key] !== undefined ? 'Saved' : 'Save my rating'} onDone={v => setSelf({ ...self, [key]: v })} />;
      if (x.speak) return <SpeakItem key={key} x={x} v={self[key]} set={v => setSelf({ ...self, [key]: v })} />; })}</div>
    {open > 0 && <p class="muted">{open} {open === 1 ? 'question' : 'questions'} still open. An empty answer counts as wrong, so guess.</p>}
    <div class="row"><Btn c="go" onClick={go}>{last ? 'Finish the exam' : 'Next part'}</Btn>{pi > 0 && ex.parts[pi - 1].skill === p.skill && <Btn c="text" onClick={() => setPi(pi - 1)}>Previous part</Btn>}</div></div>;
}
function Q({ q, v, set }) {
  const o = useMemo(() => { const k = q.o.map((t, i) => ({ t, i })); return q.tf || RF.has(q.o[0]) ? k : q.o.every(t => /^([a-fX]|[A-B]|\d\. Stock|.*geschoss)$/.test(t)) ? k.sort((a, b) => a.t < b.t ? -1 : 1) : shuffle(k); }, []);
  return <fieldset class="eq"><legend lang="de">{q.q}</legend><div class={'opts' + (q.o.every(t => t.length < 9) ? ' short' : '')}>{o.map(({ t, i }) => <button type="button" class={'opt' + (v === i ? ' sel' : '')} aria-pressed={v === i} onClick={() => set(i)} lang="de">{t}</button>)}</div></fieldset>;
}
function SpeakItem({ x, v, set }) {
  const [open, setOpen] = useState(false);
  return <div class="eq"><p class="qt sm" lang="de">{!x.speak.startsWith('Karte') && <Say s={{ de: x.speak, g: 'f' }} />} {x.speak}</p><p class="en">{x.en}</p>
    {!open ? <Btn onClick={() => setOpen(true)}>I have answered: show an example</Btn> : <><div class="model"><p lang="de"><Say s={{ de: x.model }} slow /> {x.model}</p></div><SpeakBox model={x.model} /><p class="muted">How was your own answer?</p><div class="opts short">{[[0, 'Not yet'], [.5, 'Partly'], [1, 'Good']].map(([k, t]) => <button type="button" class={'opt' + (v === k ? ' sel' : '')} onClick={() => set(k)}>{t}</button>)}</div></>}</div>;
}
function Results({ ex, r, ans, exit }) {
  const tot = Object.values(r).reduce((a, s) => a + (s.n ? s.ok / s.n : 0), 0) / Object.keys(r).length;
  const wrong = ex.parts.flatMap((p, k) => p.items.map((x, i) => ({ p, x, a: ans[k + '.' + i] })).filter(o => o.x.q && !right(o.x.q, o.a)));
  return <div class="page"><Top title="Your result" sub={ex.title} exit={exit} /><p class="score"><b>{Math.round(tot * 100)}%</b> {tot >= .8 ? 'Very solid. You are ready for this level.' : tot >= .6 ? 'Good enough to pass, with some gaps.' : 'Not there yet. The list below shows where to work.'}</p>
    <ul class="skl">{Object.entries(r).map(([k, s]) => <li><span>{SK[k]}</span><Bar v={s.n ? s.ok / s.n : 0} /><b>{Math.round(100 * s.ok / s.n)}%</b></li>)}</ul>
    <p class="muted">Writing and speaking are your own ratings, so read them with care. A teacher or a conversation partner is the better judge there.</p>
    {wrong.length > 0 && <><h2>Look at these again</h2><ul class="wr">{wrong.map(({ p, x, a }) => <li><p class="muted">{p.title}</p><p lang="de"><b>{x.q.q}</b></p><p lang="de" class="mis">{(a ?? '') === '' ? 'no answer' : x.q.t === 'mc' ? x.q.o[a] : a}</p><p lang="de" class="hit">{x.q.t === 'mc' ? x.q.o[x.q.a] : x.q.a[0]}</p>{x.q.x && <Rich t={x.q.x} tag="p" class="muted" />}</li>)}</ul></>}
    <Btn c="go" onClick={exit}>Done</Btn></div>;
}

/** Placement: two questions per unit, stops after three weak units in a row. */
export function Placement({ exit, onSet }) {
  const all = useMemo(() => C.placement.map(q => ({ ...q, unit: q.u, keep: false })), []);
  const [from, setFrom] = useState(0), [res, setRes] = useState(null); const ok = useRef({});
  if (res) return <div class="page"><Top title="Your starting point" exit={exit} /><p class="score"><b>Unit {res}</b> {C.units[res - 1].title}</p><p>{res === 1 ? 'Start at the very beginning. That is the best foundation.' : `You already know most of units 1 to ${res - 1}. They stay open, and their grammar joins your mixed training so nothing gets lost.`}</p><p>Too easy or too hard? You can open any unit at any time, and change the starting point in the settings.</p><Btn c="go" onClick={() => onSet(res)}>Start with unit {res}</Btn></div>;
  const block = all.slice(from, from + 8);
  return <Runner key={from} items={block} repeat={false} onExit={exit} onAnswer={(x, r) => { (ok.current[x.unit] ||= []).push(r); }} onDone={() => {
    const us = Object.keys(ok.current).map(Number).sort((a, b) => a - b), pass = u => ok.current[u].every(Boolean); const first = us.find((u, i) => !pass(u) && (!us[i + 1] || !pass(us[i + 1]) || !us[i + 2] || !pass(us[i + 2])));
    if (first && us[us.length - 1] - first >= 1) setRes(first); else if (from + 8 >= all.length) setRes(first || 24); else setFrom(from + 8); }} />;
}
