// Exercise generators. Every item is a plain object the runner can show:
// mc {q,o,a}, gap {q,a}, ord {s,en}, tr {en,a}, dict {say}, build {say}, type {en,a}, flip, intro.
import { C, packs } from './course.js';
import { shuffle, pick, one, norm, fold } from './text.js';
import { num, SPOKEN_NUMBERS, clock, official, everyday, DEF, INDEF, ADJ, CASE, genderRule } from './german.js';

export const full = w => (w.a ? w.a + ' ' : '') + w.h;
export const say = (de, g = 'm') => ({ de, g });
const uniq = a => [...new Set(a)];
const upTo = u => C.words.filter(w => w.u >= 1 && w.u <= u);
export const speakable = s => s.length < 75;

function distract(w, f, n = 3) {
  const same = C.words.filter(x => x.n === w.n && Math.abs(x.u - w.u) <= 1 && f(x) !== f(w));
  return pick(uniq(same.map(f)).filter(x => fold(x) !== fold(f(w))), n);
}
const mc = (q, right, wrong, extra) => { const o = shuffle([right, ...wrong]); return { t: 'mc', q, o, a: o.indexOf(right), keep: true, ...extra }; };
export const wordMC = w => mc(full(w), w.en, distract(w, x => x.en), { word: w, de: 1, say: say(full(w)), hint: 'What does it mean?', card: 'w:' + w.id });
export const wordListen = w => mc('', w.en, distract(w, x => x.en), { word: w, listen: say(full(w)), hint: 'Listen. What does it mean?', card: 'w:' + w.id });
export const wordPick = w => mc(w.en, full(w), distract(w, full), { word: w, deOpts: 1, say: say(full(w)), hint: 'How do you say it in German?', card: 'w:' + w.id });
export function wordAnswers(w) {
  const a = [full(w)]; if (w.alt) for (const x of w.alt.split(' / ')) a.push(x);
  if (/^sich /.test(w.h)) a.push(w.h.slice(5));
  return a;
}
export const wordType = w => ({ t: 'type', en: w.en, fa: w.fa, a: wordAnswers(w), word: w, say: say(full(w)), card: 'w:' + w.id, hint: w.a ? 'Type it in German, with der, die or das' : 'Type it in German' });
export const wordDict = w => ({ t: 'type', listen: say(full(w)), a: wordAnswers(w).slice(0, 1), word: w, say: say(full(w)), card: 'w:' + w.id, hint: 'Type what you hear' });
export function wordCloze(w) {
  const re = new RegExp('(^|[^A-Za-zÄÖÜäöüß])(' + w.h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-zÄÖÜäöüß])'); const m = w.ex.match(re);
  if (!m || w.h.length < 3) return null;
  return { ...mc(w.ex.replace(re, '$1___'), w.h, distract(w, x => x.h), { word: w, sub: w.exen, say: say(w.ex), hint: 'Which word fits?', card: 'w:' + w.id, deOpts: 1 }) };
}

/** A pack of new words: meet five, recognise them, meet five more, then recall all of them. */
export function lessonWords(ws) {
  const out = [], halves = [ws.slice(0, Math.ceil(ws.length / 2)), ws.slice(Math.ceil(ws.length / 2))];
  for (const h of halves) { for (const w of h) out.push({ t: 'intro', word: w }); out.push(...shuffle(h).map((w, i) => i % 2 ? wordListen(w) : wordMC(w))); }
  out.push(...shuffle(ws).map((w, i) => (i % 3 === 0 && wordCloze(w)) || wordPick(w)));
  out.push(...shuffle(ws).map(wordType));
  return out;
}

// --- skill trainers ---
const nouns = u => { const n = upTo(u).filter(w => w.n === 'n' && w.pl !== '(only plural)'); return n.length > 20 ? n : upTo(3).filter(w => w.n === 'n'); };
export const D = {
  articles: (u, n) => pick(nouns(u), n).map(w => { const r = genderRule(w.h); return { t: 'mc', q: '___ ' + w.h, sub: w.en, o: ['der', 'die', 'das'], a: ['der', 'die', 'das'].indexOf(w.a), keep: true, art: 1, say: say(full(w)), x: r ? (r.a === w.a ? 'Rule: ' + r.why + '.' : `Exception! Usually ${r.why}.`) : `Picture it in ${({ der: 'blue', die: 'red', das: 'green' })[w.a]}: ${full(w)}.` }; }),
  plurals: (u, n) => pick(nouns(u).filter(w => w.pl && w.pl[0] !== '('), n).map(w => ({ t: 'gap', q: `${full(w)} – die ___`, a: w.pl.split(' / '), sub: w.en, hint: 'Type the plural' })),
  verbs: (u, n) => { const p = ['ich', 'du', 'er / sie / es', 'wir', 'ihr', 'sie / Sie']; return shuffle(C.verbs).slice(0, n).map(v => { const i = one([0, 1, 1, 2, 2, 2, 3, 4, 5]); const [f, pre] = v.p[i].split(' '); return { t: 'gap', q: pre ? `${p[i]} ___ … ${pre}` : `${p[i]} ___`, a: [f], sub: `${v.i} – ${v.en}`, hint: 'Type the verb in the present tense' }; }); },
  perfekt: (u, n) => shuffle(C.verbs.filter(v => !['sollen', 'dürfen', 'mögen', 'müssen', 'können', 'wollen'].includes(v.i))).slice(0, n).map((v, i) => i % 3 === 0
    ? { t: 'mc', q: `er/sie ___ ${v.part}`, sub: `${v.i} – ${v.en}`, o: ['hat', 'ist'], a: v.aux === 'hat' ? 0 : 1, keep: true, x: v.aux === 'ist' ? 'Movement or change of state (or sein, bleiben, passieren) → sein.' : 'No movement from A to B, no change of state → haben.' }
    : { t: 'gap', q: `er/sie ${v.aux} ___`, sub: `${v.i} – ${v.en}`, a: [v.part], hint: 'Type the past participle' }),
  cases: (u, n) => { const N = things(u); const FR = [['akk', 'Ich suche ___ N.'], ['akk', 'Siehst du ___ N?'], ['akk', 'Das ist für ___ N.'], ['dat', 'Was ist mit ___ N?'], ['dat', 'Ich stehe neben ___ N.'], ['dat', 'Wir sprechen von ___ N.'], ['nom', 'Wo ist ___ N?']];
    return Array.from({ length: n }, () => { const w = one(N), [c, f] = one(FR), def = Math.random() < .55 || c === 'nom', T = def ? DEF : INDEF; const right = T[c][w.a]; const o = def ? ['der', 'die', 'das', 'den', 'dem'] : ['ein', 'eine', 'einen', 'einem', 'einer']; return { t: 'mc', q: f.replace('N', w.h), sub: `${full(w)} (${w.en.split(';')[0]}) · use “${def ? 'the' : 'a'}”`, o, a: o.indexOf(right), keep: true, x: `${w.a} ${w.h}: ${CASE[c]} → ${right}.${c === 'dat' && /neben/.test(f) ? ' Where? → dative.' : ''}` }; }); },
  adjectives: (u, n) => { const N = things(u), A = [['klein', 'small'], ['neu', 'new'], ['alt', 'old'], ['schön', 'nice'], ['rot', 'red'], ['blau', 'blue'], ['weiß', 'white'], ['billig', 'cheap']]; const FR = [['nom', 'Das ist ART ADJ___ N.'], ['akk', 'Ich suche ART ADJ___ N.'], ['akk', 'Wir kaufen ART ADJ___ N.'], ['dat', 'Er kommt mit ART ADJ___ N.'], ['dat', 'Sie steht neben ART ADJ___ N.']];
    return Array.from({ length: n }, () => { const w = one(N), [c, f] = one(FR), [adj, en] = one(A), def = Math.random() < .5; const art = (def ? DEF : INDEF)[c][w.a], e = ADJ[def ? 'def' : 'indef'][c][w.a]; const o = ['e', 'en', 'er', 'es']; return { t: 'mc', q: f.replace('ART', art).replace('ADJ', adj).replace('N', w.h), sub: `${full(w)} · ${en} ${w.en.split(';')[0]}`, o: o.map(x => '-' + x), a: o.indexOf(e), keep: true, x: `${CASE[c]}, ${w.a} ${w.h} → ${art} ${adj}${e} ${w.h}. ` + (e === 'er' || e === 'es' ? '"ein" does not show the gender, so the adjective must.' : e === 'en' && c === 'dat' ? 'In the dative it is always -en.' : '') }; }); },
  numbers: (u, n) => shuffle(SPOKEN_NUMBERS).slice(0, n).map(x => ({ t: 'type', listen: say(num(x), x % 2 ? 'm' : 'f'), a: [String(x)], digits: 1, hint: 'Type the number you hear, in digits', x: num(x) })),
  clock: (u, n) => { const P = []; for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m += 5) { if ((h * 12 + m / 5) % 3 === 0) P.push([h, m, official(h, m), 'm']); if (h >= 1 && h < 13 && (h + m / 5) % 2 === 0) P.push([h, m, everyday(h, m), 'f'], [h, m, everyday(h, m), 'f']); }
    return pick(P, n).map(([h, m, t, g]) => { const o = uniq([clock(h, m), clock((h + 1) % 24, m), clock((h + 23) % 24, m), clock(h, (60 - m) % 60), clock(h, (m + 15) % 60), clock(h, (m + 30) % 60)]).slice(0, 4); return mc('', o[0], o.slice(1), { listen: say(t, g), hint: 'What time do you hear?', x: t }); }); },
  dictation: (u, n) => pick(sentences(u).filter(s => s.de.length < 60), n).map(s => ({ t: 'dict', say: say(s.de, s.g), en: s.en })),
  builder: (u, n) => pick(sentences(u).filter(s => { const k = norm(s.de).split(' ').length; return k >= 4 && k <= 11; }), n).map(s => ({ t: 'ord', s: [s.de], en: s.en, listen: say(s.de, s.g), hint: 'Listen and build the sentence' })),
  match: (u, n) => { const w = pick(upTo(u).filter(x => x.en.length < 28), n * 5), out = []; for (let i = 0; i + 5 <= w.length; i += 5) out.push({ t: 'match', words: w.slice(i, i + 5) }); return out; },
  cloze: (u, n) => { const out = []; for (const w of shuffle(upTo(u))) { const c = wordCloze(w); if (c) out.push(c); if (out.length >= n) break; } return out; }
};
const THING = new Set([37, 41]); // furniture and clothes: real objects, no weak nouns
const things = u => { const a = C.words.filter(w => w.n === 'n' && THING.has(w.c) && w.pl && w.pl[0] !== '(' && !/(mieter|kosten|miete|verkäufer|nachbar|umzug|lage|vertrag|größe|quadratmeter|rabatt|sonderpreis|garantie|kunde|euro|cent)/i.test(w.h)); const b = a.filter(w => w.u <= u); return b.length > 15 ? b : a.filter(w => w.c === 37); };
export function sentences(u) {
  const out = [];
  for (const x of C.units) if (x.id <= u && x.id >= u - 6) { for (const l of x.dialog.lines) out.push({ de: l.de, en: l.en, g: l.g }); for (const l of x.read.lines) out.push({ ...l, g: 'f' }); for (const p of x.phrases) out.push({ de: p.de, en: p.en, g: 'm' }); }
  return out;
}
export const MODES = [
  ['articles', 'der, die, das', 'Gender of nouns, with the rule behind it'], ['cases', 'Which article?', 'Nominative, accusative, dative'], ['verbs', 'Verb endings', 'Present tense, 134 common verbs'], ['perfekt', 'Perfekt', 'haben or sein, and the participle'],
  ['plurals', 'Plurals', 'One noun, many nouns'], ['adjectives', 'Adjective endings', 'The full table in small bites'], ['dictation', 'Dictation', 'Listen and write'], ['builder', 'Listen and build', 'Put the sentence together'],
  ['numbers', 'Numbers', 'Hear it, type the digits'], ['clock', 'What time is it?', 'Both ways of telling the time'], ['match', 'Matching pairs', 'Quick word warm-up'], ['cloze', 'Words in context', 'Fill the gap in a sentence']];

/** Unit test: grammar, words and listening from this unit only. */
export function unitTest(u) {
  const g = shuffle(u.gram.flatMap(x => x.q)).slice(0, 10), ws = shuffle(packs(u.id).flat());
  const w = [...ws.slice(0, 3).map(wordType), ...ws.slice(3, 6).map(wordMC), ...ws.slice(6, 8).map(wordListen)];
  const s = pick([...u.dialog.lines, ...u.read.lines.map(l => ({ ...l, g: 'f' }))].filter(l => l.de.length < 50), 2).map(l => ({ t: 'dict', say: say(l.de, l.g), en: l.en }));
  return [...shuffle([...g, ...w]), ...s];
}
