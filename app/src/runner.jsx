// The exercise player. Shows a list of items one by one, gives feedback at once, repeats what went wrong at the end.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { check, diffWords, strip, shuffle, norm } from './text.js';
import { play, blip, stopAll } from './audio.js';
import { get, miss, countEx, addTime } from './store.js';
import { full } from './drills.js';
import { Bar, Btn, En, Fa, Icon, Rich, Say, Word } from './ui.jsx';

export function useClock() { // counts real study time; pauses longer than 90 s are not counted
  useEffect(() => { let last = Date.now(), sum = 0; const f = () => { const n = Date.now(); sum += Math.min(n - last, 9e4); last = n; if (sum > 2e4) { addTime(sum); sum = 0; } };
    const ev = ['pointerdown', 'keydown']; ev.forEach(e => addEventListener(e, f)); const t = setInterval(() => { if (document.visibilityState === 'visible') f(); else last = Date.now(); }, 3e4);
    return () => { f(); clearInterval(t); ev.forEach(e => removeEventListener(e, f)); if (sum) addTime(sum); }; }, []);
}

export function Runner({ items, title, onDone, onExit, onAnswer, repeat = true, test = false }) {
  useClock();
  const [queue, setQ] = useState(() => items.map((x, i) => ({ x, i, first: true })));
  const [n, setN] = useState(0); const res = useRef({}); const total = items.length;
  const cur = queue[n];
  useEffect(() => stopAll, []);
  const next = ok => {
    let q = queue; const { x, i, first } = cur; const scored = x.t !== 'intro';
    if (first && scored) { res.current[i] = ok ? 1 : 0; countEx(1); if (x.id) miss(x.id, ok); onAnswer?.(x, ok); }
    if (!ok && scored && repeat && queue.filter(c => c.i === i).length < 4) { q = [...queue, { x, i, first: false }]; setQ(q); }
    if (n + 1 >= q.length) { const v = Object.values(res.current); onDone(v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1, res.current); } else setN(n + 1);
  };
  if (!cur) return null;
  return <div class="run">
    <header class="runh"><button class="iconb" type="button" onClick={onExit} aria-label="Close"><Icon n="close" /></button><Bar v={n / queue.length} /><span class="cnt">{Math.min(n + 1, queue.length)}/{queue.length}</span></header>
    <Item key={n} x={cur.x} again={!cur.first} next={next} test={test} />
  </div>;
}

const KEYS = ['ä', 'ö', 'ü', 'ß'];
/** x: item, next(ok): called after the learner continues. */
export function Item({ x, next, again, test }) {
  window.__item = x; // read by the automated UI test
  const [st, set] = useState(null); // null = open, else {ok, ...}
  const done = r => { if (st) return; blip(r.ok); set(r); const s = x.say || r.say; if (s && !(x.listen && r.ok) && get().set.autoplay) play(s); };
  useEffect(() => { const s = x.listen || (x.t === 'intro' ? { de: full(x.word) } : x.t === 'dict' ? x.say : x.de ? x.say : null); if (s && get().set.autoplay) play(s); }, []);
  useEffect(() => { if (!st) return; const t = Date.now(); const f = e => { if (e.key === 'Enter' && Date.now() - t > 150 && !e.repeat) { e.preventDefault(); next(st.ok); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [st]);
  const V = { intro: Intro, mc: Mc, gap: Typed, tr: Typed, type: Typed, dict: Dict, ord: Order, match: Match }[x.t];
  return <><main class="item">{again && <p class="again">Once more</p>}<V x={x} st={st} done={done} next={next} />
    {st && x.t !== 'intro' && <Feedback x={x} st={st} next={next} set={set} />}</main></>;
}

function Feedback({ x, st, next, set }) {
  const ref = useRef(); useEffect(() => { ref.current?.scrollIntoView?.({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, []);
  const show = x.t !== 'mc' && x.t !== 'match' ? (st.best || (x.a && x.a[0]) || (x.s && x.s[0]) || x.say?.de) : null;
  const sent = x.t === 'gap' && x.q.includes('___') && /[.!?]/.test(x.q) ? strip(x.q).replace(/\s*\([^)]*\)$/, '').replace('___', st.best || x.a[0]) : null;
  const other = (x.t === 'tr' || x.t === 'type') && x.a.length > 1 && !x.digits ? x.a.filter(a => a !== show) : [];
  const snd = x.say || st.say || (sent ? { de: sent } : x.t === 'tr' ? { de: x.a[0] } : x.t === 'ord' ? x.listen || { de: x.s[0] } : null);
  return <section class={'fb ' + (st.ok ? 'ok' : 'no')} ref={ref} aria-live="polite">
    <p class="fbt"><Icon n={st.ok ? 'check' : 'close'} /> {st.ok ? (st.soft ? 'Counted as right' : 'Right') : st.near ? 'Almost: one small slip' : 'Not yet'}</p>
    {(!st.ok || st.caps || st.soft || x.x || snd) && <div class="fbb">
      {(show && (!st.ok || st.caps || st.soft)) && <p class="ans" lang="de">{snd && <Say s={snd} slow />} <span>{sent || show}</span></p>}
      {st.ok && !st.caps && !st.soft && snd && <p class="ans" lang="de"><Say s={snd} slow /> <span>{snd.de}</span></p>}
      {st.diff && st.diff.score < 1 && <p class="dif" lang="de">{st.diff.words.map(w => <span class={w.hit ? '' : 'mis'}>{w.w} </span>)}</p>}
      {st.caps && <p>Watch the capital letters: German writes every noun with a capital.</p>}
      {x.x && <Rich t={x.x} tag="p" />}
      {(x.t === 'dict' || (x.t === 'ord' && x.listen)) && x.en && <p class="en">{x.en}</p>}
      {other.length > 0 && <p class="muted">Also right: <span lang="de">{other.join(' · ')}</span></p>}
      {x.word && <p class="exs"><span lang="de">{x.word.ex}</span> <span class="en">{x.word.exen}</span></p>}
    </div>}
    <div class="row">
      <Btn c="go" onClick={() => next(st.ok)} autofocus>Continue</Btn>
      {!st.ok && st.input !== undefined && (st.near || x.t === 'tr' || x.t === 'dict') && <Btn c="text" onClick={() => set({ ...st, ok: true, soft: true })}>{st.near ? 'It was only a typo' : 'My answer is right too'}</Btn>}
    </div>
  </section>;
}

function Intro({ x, next }) {
  const w = x.word;
  useEffect(() => { const f = e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); next(true); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return <div class={'wcard ' + (w.a ? 'b-' + w.a : '')}>
    <p class="lab">New word</p>
    <h2 class="big"><Word w={w} /> <Say s={{ de: full(w) }} slow /></h2>
    {w.pl && <p class="forms" lang="de">{w.pl[0] === '(' ? 'only plural' : <>plural: die {w.pl}</>}</p>}
    {w.forms && <p class="forms" lang="de">{w.forms}</p>}{w.alt && <p class="forms">also: <span lang="de">{w.alt}</span></p>}
    <p class="mean">{w.en}</p><Fa t={w.fa} c="mean" />
    <div class="exb"><Say s={{ de: w.ex }} slow /><div><p lang="de">{w.ex}</p><p class="en">{w.exen}</p></div></div>
    {w.tip && <p class="tip"><Rich t={w.tip} /></p>}
    <p class="muted">Say it out loud before you go on.</p>
    <Btn c="go" onClick={() => next(true)}>Got it</Btn>
  </div>;
}

const Prompt = ({ x, children }) => <div class="q">{x.hint && <p class="hint">{x.hint}</p>}{x.listen && <p><Say s={x.listen} big slow /></p>}{x.q && <Rich t={x.q.replace('___', ' ___ ').replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').replace(/-_/g, '_')} tag="h2" class={'qt' + (x.de ? ' de' : '')} />}{x.sub && <p class="sub">{x.sub}</p>}{children}</div>;

function Mc({ x, st, done }) {
  const o = useMemo(() => { const k = x.o.map((t, i) => ({ t, i })); return x.keep || x.tf ? k : shuffle(k); }, []);
  const [sel, setSel] = useState(null);
  const choose = i => { if (st) return; setSel(i); done({ ok: i === x.a, say: sayOf(x) }); };
  useEffect(() => { if (st) return; const f = e => { const n = +e.key; if (n >= 1 && n <= o.length) choose(o[n - 1].i); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  return <><Prompt x={x} /><div class={'opts' + (x.o.every(t => t.length < 9) ? ' short' : '')}>{o.map(({ t, i }, k) => <button type="button" class={'opt' + (st ? i === x.a ? ' right' : i === sel ? ' wrong' : ' off' : '') + (x.art ? ' g-' + t : '')} disabled={!!st} onClick={() => choose(i)}><span class="k">{k + 1}</span><Rich t={t} />{st && i === x.a && <Icon n="check" s={18} />}{st && i === sel && i !== x.a && <Icon n="close" s={18} />}</button>)}</div></>;
}
const sayOf = x => x.say || !x.g || !x.q.includes('___') || x.q.includes('*') ? null : { de: strip(x.q).replace(/\s*\([^)]*\)/, '').replace('___', x.o[x.a]) };

export function Keys({ into }) {
  const ins = c => { const e = into.current; if (!e) return; const a = e.selectionStart, b = e.selectionEnd; e.setRangeText(c, a, b, 'end'); e.dispatchEvent(new Event('input', { bubbles: true })); e.focus(); };
  return <div class="keys" aria-label="German letters">{KEYS.map(c => <button type="button" onPointerDown={e => e.preventDefault()} onClick={() => ins(c)}>{c}</button>)}</div>;
}
function Typed({ x, st, done }) {
  const ref = useRef(); const [v, setV] = useState('');
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  const go = e => { e?.preventDefault(); if (st || !v.trim()) return; const r = check(v, x.a); if (x.digits) r.caps = r.near = false; const s = x.t === 'gap' && /[.!?]/.test(x.q) ? { de: strip(x.q).replace(/\s*\([^)]*\)$/, '').replace('___', r.best) } : x.t === 'tr' ? { de: r.best } : null; done({ ...r, input: v, say: s, diff: x.t === 'tr' && !r.ok ? diffWords(v, r.best) : null }); };
  return <><Prompt x={x.t === 'tr' ? { ...x, hint: 'Say it in German' } : x.t === 'gap' && !x.hint ? { ...x, hint: 'Fill the gap' } : x}>{(x.t === 'tr' || x.t === 'type') && x.en && <h2 class="qt">{x.en}</h2>}{x.t === 'type' && <Fa t={x.fa} />}</Prompt>
    <form onSubmit={go}><input ref={ref} class="inp" lang="de" value={v} onInput={e => setV(e.target.value)} readOnly={!!st} autocomplete="off" autocorrect={false} autocapitalize="off" spellcheck={false} inputmode={x.digits ? 'numeric' : 'text'} aria-label="Your answer" enterkeyhint="go" />
      {!st && <>{!x.digits && <Keys into={ref} />}<div class="row"><button class="btn go" disabled={!v.trim()}>Check</button><Btn c="text" onClick={() => done({ ok: false, best: x.a[0], input: undefined })}>I don't know</Btn></div></>}</form></>;
}
function Dict({ x, st, done }) {
  const ref = useRef(); const [v, setV] = useState(''); useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  const go = e => { e?.preventDefault(); if (st || !v.trim()) return; const d = diffWords(v, x.say.de); const r = check(v, [x.say.de]); done({ ok: r.ok, near: r.near, best: x.say.de, diff: d, input: v }); };
  return <><div class="q"><p class="hint">Write what you hear</p><p><Say s={x.say} big slow /></p></div>
    <form onSubmit={go}><input ref={ref} class="inp" lang="de" value={v} onInput={e => setV(e.target.value)} readOnly={!!st} autocomplete="off" autocapitalize="off" autocorrect={false} spellcheck={false} aria-label="Your answer" enterkeyhint="go" />
      {!st && <><Keys into={ref} /><div class="row"><button class="btn go" disabled={!v.trim()}>Check</button><Btn c="text" onClick={() => done({ ok: false, best: x.say.de, diff: diffWords(v, x.say.de) })}>I don't know</Btn></div></>}</form></>;
}
function Order({ x, st, done }) {
  const toks = useMemo(() => { const w = x.s[0].replace(/[.!?]+$/, '').split(/\s+/).map((t, i) => ({ t: i === 0 && !x.listen ? t : t, i })); let s = shuffle(w); for (let k = 0; k < 5 && s.every((t, i) => t.i === i); k++) s = shuffle(w); return s; }, []);
  const [sel, setSel] = useState([]); const end = (x.s[0].match(/[.!?]+$/) || [''])[0];
  const go = () => { const u = sel.map(t => t.t).join(' '); const ok = x.s.some(s => norm(s) === norm(u)); done({ ok, best: x.s[0], say: x.listen || { de: x.s.find(s => norm(s) === norm(u)) || x.s[0] } }); };
  return <><Prompt x={{ ...x, hint: x.hint || 'Put the words in order' }}>{!x.listen && <h2 class="qt">{x.en}</h2>}</Prompt>
    <div class="line" lang="de">{sel.map(t => <button type="button" class="tok" disabled={!!st} onClick={() => setSel(sel.filter(y => y !== t))}>{t.t}</button>)}{sel.length === toks.length && <span class="end">{end}</span>}</div>
    <div class="bank" lang="de">{toks.map(t => <button type="button" class={'tok' + (sel.includes(t) ? ' used' : '')} disabled={!!st || sel.includes(t)} onClick={() => setSel([...sel, t])}>{t.t}</button>)}</div>
    {!st && <div class="row"><Btn c="go" disabled={sel.length !== toks.length} onClick={go}>Check</Btn><Btn c="text" onClick={() => setSel([])}>Clear</Btn></div>}</>;
}
function Match({ x, st, done }) {
  const L = useMemo(() => shuffle(x.words), []), R = useMemo(() => shuffle(x.words), []);
  const [a, setA] = useState(null), [hit, setHit] = useState([]), [bad, setBad] = useState(null); const err = useRef(0);
  const pickR = w => { if (!a || hit.includes(w)) return; if (w === a) { const h = [...hit, w]; setHit(h); setA(null); if (h.length === x.words.length) done({ ok: err.current < 2 }); } else { err.current++; setBad(w); setTimeout(() => setBad(null), 350); } };
  return <><div class="q"><p class="hint">Match the pairs</p></div><div class="match"><div>{L.map(w => <button type="button" class={'opt' + (hit.includes(w) ? ' off' : a === w ? ' sel' : '')} disabled={hit.includes(w)} onClick={() => { setA(w); play({ de: full(w) }); }}><Word w={w} /></button>)}</div><div>{R.map(w => <button type="button" class={'opt' + (hit.includes(w) ? ' off' : bad === w ? ' wrong' : '')} disabled={hit.includes(w)} onClick={() => pickR(w)}>{w.en}</button>)}</div></div></>;
}
