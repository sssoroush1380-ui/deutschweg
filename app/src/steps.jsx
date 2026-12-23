// The lesson screens of a unit, and the review session.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { C, findStep, cardOf, W, P, EX, mixItems, doneLessons } from './course.js';
import { get, finish, rate, update, dueCards, previewDays, schedule, Rating } from './store.js';
import { lessonWords, unitTest, full, wordType, wordDict, wordAnswers, D, sentences } from './drills.js';
import { Runner, Item, Keys, useClock } from './runner.jsx';
import { play, playAll, stopAll, startRec, stopRec, playUrl, canRecord, canListen, listen } from './audio.js';
import { diffWords, shuffle, check, pick } from './text.js';
import { Bar, Btn, En, Fa, fmtDays, Icon, Rich, Say, Table, Word } from './ui.jsx';

const unit = id => C.units.find(u => u.id === id);
export const Top = ({ title, sub, exit, children }) => <header class="top"><button class="iconb" type="button" onClick={exit} aria-label="Back"><Icon n="back" /></button><div><h1>{title}</h1>{sub && <p class="sub">{sub}</p>}</div>{children}</header>;

export function Result({ score, title, lines = [], onDone, again }) {
  const p = Math.round(score * 100);
  useEffect(() => { scrollTo(0, 0); const f = e => { if (e.key === 'Enter' && !e.repeat) onDone(); }; const t = setTimeout(() => addEventListener('keydown', f), 400); return () => { clearTimeout(t); removeEventListener('keydown', f); }; }, []);
  return <div class="res"><div class="plate"><p class="lab">Station reached</p><h1>{title}</h1></div>
    {score !== null && <p class="score"><b>{p}%</b> right at the first try</p>}{lines.map(l => <p>{l}</p>)}
    <div class="row"><Btn c="go" onClick={onDone}>Continue</Btn>{again && <Btn c="text" onClick={again}>Do it again</Btn>}</div></div>;
}

/** Shows any unit step and marks it as finished. */
export function Step({ id, exit, done }) {
  const st = findStep(id), u = unit(st.u); const [r, setR] = useState(null), [key, setKey] = useState(0);
  const end = (score = 1, lines) => { if (st.k !== 'test' || score >= .8) finish(id, score); else finish(id, score); setR({ score, lines }); };
  if (r) return <Result score={r.score} lines={r.lines} title={st.title} onDone={done} again={() => { setR(null); setKey(key + 1); }} />;
  const p = { key, st, u, exit, end };
  return { words: <Words {...p} />, gram: <Gram {...p} />, dialog: <Dialog {...p} />, read: <Dialog {...p} story />, phr: <Phrases {...p} />, speak: <Speak {...p} />, write: <Write {...p} />, test: <Test {...p} /> }[st.k];
}

function Words({ st, exit, end }) {
  const items = useMemo(() => lessonWords(st.words), []); const bad = useRef(new Set());
  return <Runner items={items} onExit={exit} onAnswer={(x, ok) => { if (!ok && x.word) bad.current.add(x.word.id); }}
    onDone={s => { for (const w of st.words) if (!get().cards['w:' + w.id]) rate('w:' + w.id, bad.current.has(w.id) ? Rating.Hard : Rating.Good); end(s, [`${st.words.length} words are now in your reviews. They come back just before you would forget them.`]); }} />;
}

const ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß'];
const Letters = () => <div class="abc">{ABC.map(l => <button type="button" lang="de" onClick={() => play({ de: l })} aria-label={'Hear the letter ' + l}>{l}</button>)}</div>;
export function GramText({ g }) {
  return <article class="gram">{g.id === 'g1-alphabet' && <><p>Tap a letter to hear its German name. You need them to spell your name.</p><Letters /></>}{g.b.map(b => b.p ? <Rich t={b.p} tag="p" /> : b.fa ? <Fa t={b.fa} c="key" /> : b.t ? <Table rows={b.t} /> : b.warn ? <div class="warn"><Icon n="flag" s={18} /><Rich t={b.warn} tag="p" /></div>
    : <ul class="exl">{b.ex.map(e => <li><Say s={e} /><div><p lang="de">{e.de}</p><p class="en">{e.en}</p></div></li>)}</ul>)}</article>;
}
function Gram({ st, exit, end }) {
  const [go, setGo] = useState(false); useClock(); useEffect(() => scrollTo(0, 0), [go]);
  if (go) return <Runner items={st.g.q} onExit={exit} onDone={s => end(s)} />;
  return <div class="page"><Top title={<Rich t={st.g.title} />} sub={get().set.fa ? <Fa t={st.g.fa} tag="span" /> : null} exit={exit} /><GramText g={st.g} /><div class="stick"><Btn c="go" onClick={() => setGo(true)}>Practise now ({st.g.q.length} exercises)</Btn></div></div>;
}

function Dialog({ st, u, exit, end, story }) {
  const d = story ? u.read : u.dialog, lines = useMemo(() => d.lines.map(l => ({ ...l, g: l.g || 'f' })), []);
  const [mode, setMode] = useState('listen'), [cur, setCur] = useState(-1), [show, setShow] = useState({}), [on, setOn] = useState(false), [tr, setTr] = useState(false); useClock();
  useEffect(() => { scrollTo(0, 0); return stopAll; }, [mode]);
  const all = async r => { if (on) { stopAll(); setOn(false); setCur(-1); return; } setOn(true); await playAll(lines, setCur, r); setOn(false); };
  if (mode === 'q') return <Runner items={d.q.map(q => ({ ...q, hint: 'Answer in German' }))} onExit={exit} onDone={s => { end(s); }} />;
  if (mode === 'shadow') return <Shadow lines={lines} exit={() => setMode('text')} onDone={() => setMode('q')} />;
  const text = mode === 'text';
  return <div class="page"><Top title={d.title} sub={story ? 'Read and listen at the same time' : d.intro} exit={exit} />
    <ol class="how"><li class={!text ? 'now' : 'ok'}>{story ? 'Listen once without the text' : 'Listen without reading'}</li><li class={text ? 'now' : ''}>Listen and read along</li><li>Speak along, then answer</li></ol>
    <div class="row pl"><Btn c={on ? 'dark' : 'sign'} onClick={() => all()}><Icon n={on ? 'stop' : 'play'} s={18} /> {on ? 'Stop' : 'Play all'}</Btn><Btn onClick={() => all(.75)} disabled={on}><Icon n="slow" s={18} /> Slow</Btn>{text && <Btn c="text" onClick={() => setTr(!tr)}><Icon n="eye" s={18} /> {tr ? 'Hide' : 'Show'} English</Btn>}</div>
    {!text ? <div class="hidden-text"><p>What do you understand already? Two or three words are enough for the first time.</p><div class="dots">{lines.map((l, i) => <i class={(i === cur ? 'on ' : '') + (l.g === 'f' ? 'f' : '')} />)}</div><Btn c="go" onClick={() => { stopAll(); setOn(false); setMode('text'); }}>Show the text</Btn></div>
      : <><div class={story ? 'story' : 'dlg'}>{lines.map((l, i) => <div class={'ln' + (i === cur ? ' on' : '') + (l.n && l.n !== lines[0].n ? ' r' : '')} onClick={() => setShow({ ...show, [i]: !show[i] })}>{l.n && l.n !== lines[i - 1]?.n && <p class="nm">{l.n}</p>}<div class="lt"><Say s={l} /><p lang="de">{l.de}</p></div>{(tr || show[i]) && <p class="en">{l.en}</p>}</div>)}</div>
        <p class="muted">Tap a line to see it in English.</p>
        <div class="stick row"><Btn c="go" onClick={() => { stopAll(); setMode('shadow'); }}>Speak along</Btn><Btn c="text" onClick={() => { stopAll(); setMode('q'); }}>Straight to the questions</Btn></div></>}
  </div>;
}

/** Recorder: on Android the phone writes down what it heard; elsewhere you compare your recording with the model. */
export function SpeakBox({ model, g, onOk }) {
  const [st, set] = useState('idle'), [u, setU] = useState(null), [r, setR] = useState(null), [err, setErr] = useState('');
  useEffect(() => () => { stopRec(); }, []);
  const hear = async () => { setErr(''); set('hear'); try { const t = await listen(); const d = diffWords(t, model); setR({ t, d }); if (d.score >= .7) onOk?.(); } catch (e) { setErr(e.message === 'permission' ? 'Please allow the microphone for Deutschweg in the phone settings.' : e.message === 'nomatch' ? 'I could not hear any German. Try again, a little louder.' : 'Speech recognition is not available right now (it may need the internet). Record yourself instead.'); } set('idle'); };
  const rec = async () => { if (st === 'rec') { const x = await stopRec(); setU(x); set('idle'); if (x) playUrl(x); onOk?.(); return; } setErr(''); try { await startRec(); set('rec'); } catch { setErr('No microphone access. You can still say it out loud and compare.'); } };
  return <div class="spk"><div class="row">
    {canListen() && <Btn c={st === 'hear' ? 'rec' : 'sign'} onClick={hear} disabled={st !== 'idle'}><Icon n="mic" /> {st === 'hear' ? 'Listening …' : 'Speak: check me'}</Btn>}
    {canRecord() && <Btn c={st === 'rec' ? 'rec' : ''} onClick={rec} disabled={st === 'hear'}><Icon n={st === 'rec' ? 'stop' : 'mic'} /> {st === 'rec' ? 'Stop' : 'Record myself'}</Btn>}
    {u && st === 'idle' && <Btn c="text" onClick={() => playUrl(u)}><Icon n="play" s={16} /> Me</Btn>}{u && st === 'idle' && <Btn c="text" onClick={() => play({ de: model, g })}><Icon n="play" s={16} /> Model</Btn>}</div>
    {r && <p class="dif" lang="de">{r.d.words.map(w => <span class={w.hit ? 'hit' : 'mis'}>{w.w} </span>)}<span class="muted"> · I heard: “{r.t}”</span></p>}{err && <p class="muted">{err}</p>}</div>;
}
export function Shadow({ lines, exit, onDone }) {
  const [i, setI] = useState(0); const l = lines[i]; useClock();
  useEffect(() => { play(l); return stopAll; }, [i]);
  return <div class="run"><header class="runh"><button class="iconb" type="button" onClick={exit} aria-label="Close"><Icon n="close" /></button><Bar v={i / lines.length} /><span class="cnt">{i + 1}/{lines.length}</span></header>
    <main class="item"><div class="q"><p class="hint">Listen, then say it at the same speed and with the same melody</p><h2 class="qt de" lang="de">{l.de}</h2><p class="en">{l.en}</p><Say s={l} big slow /></div>
      <SpeakBox key={i} model={l.de} g={l.g} /><div class="row"><Btn c="go" onClick={() => i + 1 < lines.length ? setI(i + 1) : onDone()}>{i + 1 < lines.length ? 'Next line' : 'Finish'}</Btn>{i > 0 && <Btn c="text" onClick={() => setI(i - 1)}>Back</Btn>}{lines.length > 5 && <Btn c="text" onClick={onDone}>That's enough</Btn>}</div></main></div>;
}

function Phrases({ st, u, exit, end }) {
  const [go, setGo] = useState(false); useClock();
  const items = useMemo(() => [...shuffle(u.phrases).map((p, i) => ({ t: 'mc', q: p.de, de: 1, o: shuffleKeep(p, u.phrases), a: 0, hint: 'What does it mean?', say: { de: p.de } })), ...shuffle(u.phrases).map(p => ({ t: 'ord', s: [p.de.split(/(?<=[.!?]) /)[0]], en: p.en.split(/(?<=[.!?]) /)[0] })).filter(x => x.s[0].split(' ').length > 2)], []);
  if (go) return <Runner items={items} onExit={exit} onDone={s => { u.phrases.forEach((_, i) => { const id = `p:${u.id}:${i}`; if (!get().cards[id]) rate(id, Rating.Good); }); end(s, ['These phrases are now in your reviews.']); }} />;
  return <div class="page"><Top title="Phrases you will really use" sub="Learn them as whole blocks. Listen and repeat each one twice." exit={exit} /><PhraseList list={u.phrases} /><div class="stick"><Btn c="go" onClick={() => setGo(true)}>Practise now</Btn></div></div>;
}
const shuffleKeep = (p, all) => [p.en, ...pick(all.filter(x => x !== p), 3).map(x => x.en)];
export const PhraseList = ({ list }) => <ul class="exl cardl">{list.map(p => <li><Say s={p} slow /><div><p lang="de">{p.de}</p><p class="en">{p.en}</p><Fa t={p.fa} /></div></li>)}</ul>;

export function Speak({ st, u, exit, end }) {
  const q = u.speak.q, [i, setI] = useState(0), [open, setOpen] = useState(false); const x = q[i]; useClock();
  useEffect(() => { setOpen(false); play({ de: x.de, g: 'f' }); return stopAll; }, [i]);
  return <div class="run"><header class="runh"><button class="iconb" type="button" onClick={exit} aria-label="Close"><Icon n="close" /></button><Bar v={i / q.length} /><span class="cnt">{i + 1}/{q.length}</span></header>
    <main class="item"><div class="q"><p class="hint">Answer out loud, in a whole sentence, about yourself</p><h2 class="qt de" lang="de">{x.de}</h2><En t={x.en} /><Say s={{ de: x.de, g: 'f' }} big slow /></div>
      {!open ? <><SpeakFree /><div class="row"><Btn c="go" onClick={() => setOpen(true)}>I have answered: show an example</Btn></div></>
        : <><div class="model"><p class="lab">Example answer</p><p lang="de"><Say s={{ de: x.model }} slow /> {x.model}</p></div><p class="muted">Now say the example, or your own version of it, once more.</p><SpeakBox key={i} model={x.model} /><div class="row"><Btn c="go" onClick={() => i + 1 < q.length ? setI(i + 1) : end(null)}>{i + 1 < q.length ? 'Next question' : 'Finish'}</Btn></div></>}</main></div>;
}
function SpeakFree() {
  const [on, set] = useState(false), [u, setU] = useState(null), [t, setT] = useState(''), [hear, setHear] = useState(false);
  useEffect(() => () => { stopRec(); }, []);
  const rec = async () => { if (on) { const x = await stopRec(); set(false); setU(x); if (x) playUrl(x); } else try { await startRec(); set(true); } catch { setT('No microphone access: just answer out loud.'); } };
  const l = async () => { setHear(true); try { setT('I heard: “' + await listen() + '”'); } catch { setT('I could not hear you. Just answer out loud.'); } setHear(false); };
  return <div class="spk"><div class="row">{canListen() && <Btn c={hear ? 'rec' : 'sign'} onClick={l} disabled={on || hear}><Icon n="mic" /> {hear ? 'Listening …' : 'Speak: write it down'}</Btn>}{canRecord() && <Btn c={on ? 'rec' : ''} onClick={rec} disabled={hear}><Icon n={on ? 'stop' : 'mic'} /> {on ? 'Stop' : 'Record my answer'}</Btn>}{u && !on && <Btn c="text" onClick={() => playUrl(u)}><Icon n="play" s={16} /> Listen to me</Btn>}</div>{t && <p class="muted">{t}</p>}</div>;
}

export function WriteBox({ id, task, points, words, model, onDone, label = 'Finish' }) {
  const s = get(), [v, setV] = useState(s.text[id]?.x || ''), [open, setOpen] = useState(false), [ck, setCk] = useState({}), [cp, setCp] = useState(''); const ref = useRef();
  const n = v.trim() ? v.trim().split(/\s+/).length : 0; const save = x => { setV(x); update(s => { s.text[id] = { t: Date.now(), x }; }); };
  const list = [...points, 'Every verb is in the right place (position 2, or at the end after weil, dass, wenn …)', 'All nouns start with a capital letter', 'I checked der, die, das and the endings'];
  const prompt = `I am learning German (level A1–A2). Please correct my text. First show the corrected version, then explain each mistake in one simple sentence, then give me two short exercises on my most important mistake.\n\nTask: ${task}\n${points.map(p => '- ' + p).join('\n')}\n\nMy text:\n${v}`;
  return <><p class="task">{task}</p><ul class="pts">{points.map(p => <li>{p}</li>)}</ul>
    <textarea ref={ref} class="inp ta" lang="de" rows="8" value={v} onInput={e => save(e.target.value)} spellcheck={false} placeholder="Schreib hier …" aria-label="Your text" /><Keys into={ref} /><p class="muted">{n} words · aim for about {words}</p>
    {!open ? <div class="row"><Btn c="go" disabled={n < 5} onClick={() => setOpen(true)}>Compare with a model text</Btn></div>
      : <><div class="model"><p class="lab">One good answer (yours can be different)</p><p lang="de" class="pre">{model}</p></div>
        <h3>Check your own text</h3><ul class="chk">{list.map((c, i) => <li><label><input type="checkbox" checked={!!ck[i]} onChange={() => setCk({ ...ck, [i]: !ck[i] })} /> {c}</label></li>)}</ul>
        <p class="muted">Want real corrections? Copy your text with a ready-made request and paste it into Claude or another AI chat.</p>
        <div class="row"><Btn onClick={async () => { try { await navigator.clipboard.writeText(prompt); setCp('Copied'); } catch { setCp('Could not copy'); } }}>{cp || 'Copy text for AI correction'}</Btn><Btn c="go" onClick={() => onDone(Object.values(ck).filter(Boolean).length / list.length)}>{label}</Btn></div></>}</>;
}
function Write({ st, u, exit, end }) { useClock(); const w = u.write; return <div class="page"><Top title={w.title} sub="Writing" exit={exit} /><WriteBox id={st.id} {...w} onDone={() => end(null, ['Your text is saved. Read it again in a week: you will find mistakes yourself.'])} /></div>; }

function Test({ st, u, exit, end }) {
  const [go, setGo] = useState(false), items = useMemo(() => unitTest(u), []);
  if (go) return <Runner items={items} repeat={false} onExit={exit} onDone={s => end(s, [s >= .8 ? 'Passed! The next unit is open, and the mixed training will keep this one fresh.' : 'You need 80% to close this unit. Your mistakes are in the mixed training now; try again tomorrow.'])} />;
  return <div class="page"><Top title={'Unit ' + u.id + ' test'} sub={u.title} exit={exit} /><p>{items.length} questions: grammar, words and listening from this unit. 80% closes the unit.</p><p>You can also take this test first. If you pass, you can skip the unit.</p><Btn c="go" onClick={() => setGo(true)}>Start the test</Btn></div>;
}

// --- reviews ---
export function Review({ ids, exit, done, title = 'Reviews' }) {
  useClock(); const [q, setQ] = useState(() => (ids || dueCards()).map(id => ({ id, first: true }))), [n, setN] = useState(0), [st, setSt] = useState(null); const ok = useRef([0, 0]); const total = useRef(q.length);
  const c = q[n];
  const step = r => { // r: rating 1..4
    let list = q; if (c.first) { rate(c.id, r); ok.current[1]++; if (r > 1) ok.current[0]++; }
    if (r === 1 && q.filter(x => x.id === c.id).length < 4) { list = [...q.slice(0, n + 1), ...insertAt(q.slice(n + 1), 5, { id: c.id, first: false })]; setQ(list); }
    if (n + 1 >= list.length) done(ok.current[1] ? ok.current[0] / ok.current[1] : 1, ok.current[1]); else { setN(n + 1); setSt(null); }
  };
  if (!c) return <Result score={null} title="No reviews waiting" lines={['Everything is still fresh in your memory.']} onDone={() => done(1, 0)} />;
  return <div class="run"><header class="runh"><button class="iconb" type="button" onClick={exit} aria-label="Close"><Icon n="close" /></button><Bar v={n / q.length} /><span class="cnt">{Math.min(n + 1, q.length)}/{q.length}</span></header><ReviewCard key={n + c.id} c={c} step={step} /></div>;
}
const insertAt = (a, i, x) => [...a.slice(0, i), x, ...a.slice(i)];
function ReviewCard({ c, step }) {
  const x = cardOf(c.id), card = get().cards[c.id], isW = c.id.startsWith('w:');
  const kind = useMemo(() => !card || card.s < 4 || !get().set.typing ? 'flip' : isW ? card.r % 3 === 2 ? 'dict' : 'type' : 'flipback', []);
  if (!x) { return <main class="item"><p>This card no longer exists.</p><Btn c="go" onClick={() => step(3)}>Continue</Btn></main>; }
  if (kind === 'type' || kind === 'dict') return <Item x={kind === 'type' ? wordType(x) : wordDict(x)} again={!c.first} next={ok => step(ok ? 3 : 1)} />;
  return <FlipCard x={x} isW={isW} back={kind === 'flipback'} c={c} card={card} step={step} />;
}
function FlipCard({ x, isW, back, c, card, step }) {
  const [open, setOpen] = useState(false); const de = isW ? full(x) : x.de; const pv = useMemo(() => previewDays(card), []);
  useEffect(() => { if (!back && get().set.autoplay) play({ de }); return stopAll; }, []);
  const show = () => { setOpen(true); if (back && get().set.autoplay) play({ de }); };
  useEffect(() => { const f = e => { if (e.repeat) return; if (!open && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); show(); } else if (open && '1234'.includes(e.key)) step(+e.key); else if (open && e.key === 'Enter') { e.preventDefault(); step(3); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  const G = isW ? <Word w={x} /> : <span lang="de">{x.de}</span>;
  return <main class="item"><div class={'wcard flip ' + (isW && x.a && (open || !back) ? 'b-' + x.a : '')}><p class="hint">{back ? 'Say it in German' : 'What does it mean?'}</p>
    {back ? <><h2 class="big">{x.en}</h2><Fa t={x.fa} /></> : <h2 class="big">{G} <Say s={{ de }} slow /></h2>}
    {open && <div class="ansb">{back ? <h2 class="big">{G} <Say s={{ de }} slow /></h2> : <><p class="mean">{x.en}</p><Fa t={x.fa} c="mean" /></>}{isW && <>{x.pl && <p class="forms" lang="de">{x.pl[0] === '(' ? 'only plural' : 'die ' + x.pl}</p>}{x.forms && <p class="forms" lang="de">{x.forms}</p>}<div class="exb"><Say s={{ de: x.ex }} /><div><p lang="de">{x.ex}</p><p class="en">{x.exen}</p></div></div></>}</div>}</div>
    {!open ? <div class="row"><Btn c="go" onClick={show}>Show the answer</Btn></div>
      : <div class="rate">{[[1, 'Forgot'], [2, 'Hard'], [3, 'Knew it'], [4, 'Easy']].map(([r, t]) => <button type="button" class={'r' + r} onClick={() => step(r)}><b>{t}</b><span>{r === 1 ? 'again now' : 'in ' + fmtDays(pv[r])}</span></button>)}</div>}</main>;
}
