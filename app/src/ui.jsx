// Small shared UI pieces.
import { useEffect, useState, useRef } from 'preact/hooks';
import { subscribe, get } from './store.js';
import { play } from './audio.js';

export function useStore() { const [, f] = useState(0); useEffect(() => subscribe(() => f(x => x + 1)), []); return get(); }
const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.7V20h13V9.7', path: 'M6 4v16M6 6h9a3.5 3.5 0 0 1 0 7H6M6 13h11', words: 'M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3zM8 9h6M8 13h6', train: 'M13 3 5 13.5h6L10 21l8.5-11H12.5z', more: 'M4 7h16M4 12h16M4 17h16',
  play: 'M8 5.5v13l10.5-6.5z', slow: 'M4 12a8 8 0 1 1 8 8M12 7.5V12l3 2', mic: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3', stop: 'M7 7h10v10H7z', back: 'M14.5 5 8 12l6.5 7', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5 10 17.5 19.5 7', next: 'M9.5 5 16 12l-6.5 7',
  book: 'M12 6.5C10 5 7 4.5 4 5v13.5c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20', talk: 'M4 5h16v11H11l-4.5 4v-4H4z', pen: 'M5 19l1-4L16.5 4.500l3 3L9 18z', ear: 'M7 10a5 5 0 0 1 10 0c0 3.5-3 4-3 7a3 3 0 0 1-5 2M10 10a2 2 0 0 1 4 0c0 1.5-1.5 1.8-1.5 3', flag: 'M6 21V4h12l-2.5 4 2.5 4H6', repeat: 'M5 11a7 7 0 0 1 12-4l2 2M19 5v4h-4M19 13a7 7 0 0 1-12 4l-2-2M5 19v-4h4', gram: 'M5 19 11 5h2l6 14M7.5 14h9', mix: 'M4 7h4l8 10h4M4 17h4l2-2.500M14 9.5 16 7h4M17.5 4.5 20 7l-2.5 2.500M17.5 14.5 20 17l-2.5 2.5', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20.5 20.5', star: 'M12 4l2.3 5 5.4.6-4 3.7 1.1 5.400L12 16l-4.8 2.7 1.1-5.4-4-3.7 5.4-.600z', med: 'M12 5v14M5 12h14'
};
export const Icon = ({ n, s = 22 }) => <svg class="ic" width={s} height={s} viewBox="0 0 24 24" fill={n === 'play' || n === 'stop' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;

/** **bold** and *italic* from the course files; the two may overlap (***auf**stehen*). */
export function Rich({ t, tag: T = 'span', ...r }) {
  const out = []; let b = false, i = false;
  for (const x of t.split(/(\*{1,3})/)) {
    if (x === '***') { b = !b; i = !i; } else if (x === '**') b = !b; else if (x === '*') i = !i;
    else if (x) { const y = i ? <i lang="de">{x}</i> : x; out.push(b ? <b>{y}</b> : y); }
  }
  return <T {...r}>{out}</T>;
}
/** German inside Persian text must keep its own direction, or the full stops jump. */
const bidi = t => t.replace(/\*+/g, '').split(/((?<![A-Za-zÄÖÜäöüß0-9])-?[A-Za-zÄÖÜäöüß](?:[A-Za-zÄÖÜäöüß0-9 .,!?'’\-–+=/…]*[A-Za-zÄÖÜäöüß0-9])?-?(?:(?<= \S+ \S+)[.!?])?)/).map((x, i) => i % 2 ? <bdi dir="ltr" lang="de">{x}</bdi> : x);
export const Fa = ({ t, tag: T = 'div', c = '' }) => get().set.fa && t ? <T class={'fa ' + c} dir="rtl" lang="fa">{bidi(t)}</T> : null;
export const En = ({ t, tag: T = 'div', c = '' }) => get().set.en && t ? <T class={'en ' + c}>{t}</T> : null;
/** German word with its article in the gender colour. */
export const Word = ({ w }) => <span lang="de" class={w.a ? 'w g-' + w.a : 'w'}>{w.a && <span class="art">{w.a} </span>}{w.h}</span>;
export function Say({ s, slow, big, label }) {
  const [on, set] = useState(0); const alive = useRef(true); useEffect(() => () => { alive.current = false; }, []);
  const go = r => async e => { e?.stopPropagation(); set(r); await play(s, r === 2 ? .7 : undefined); if (alive.current) set(0); };
  return <span class="say"><button type="button" class={'snd' + (big ? ' big' : '') + (on === 1 ? ' on' : '')} onClick={go(1)} aria-label={label || 'Play audio'}><Icon n="play" s={big ? 34 : 18} /></button>
    {slow && <button type="button" class={'snd ghost' + (on === 2 ? ' on' : '')} onClick={go(2)} aria-label="Play slowly" title="Slow"><Icon n="slow" s={18} /></button>}</span>;
}
export const Bar = ({ v }) => <div class="bar" role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin="0" aria-valuemax="100"><i style={{ width: Math.round(v * 100) + '%' }} /></div>;
export const Btn = ({ children, c = '', ...p }) => <button type="button" class={'btn ' + c} {...p}>{children}</button>;
export function Table({ rows }) {
  // a course table may contain several sub-tables; a row starting with "Letters/Word/Person ..." style headers is drawn as header
  const head = i => i === 0 || (/^(Question word|Word|Preposition|Dative|Use|Job in the clause|Common irregular forms|Never → always|Plural|Ending)$/.test(rows[i][0]));
  return <div class="tw"><table>{rows.map((r, i) => <tr class={head(i) ? 'h' : ''}>{r.map(c => head(i) ? <th><Rich t={c} /></th> : <td><Rich t={c} /></td>)}</tr>)}</table></div>;
}
export const fmtDays = d => d < 1 ? 'today' : d < 14 ? d + ' d' : d < 60 ? Math.round(d / 7) + ' wk' : d < 360 ? Math.round(d / 30) + ' mo' : '1 y';
