// Text helpers: normalising, forgiving comparison, word diff, clip hash.
export const strip = s => s.replace(/\*+/g, '');
export const norm = s => strip(s).normalize('NFC').toLowerCase().replace(/[„“”"'’‚‘.,!?;:…()\-–—/]/g, ' ').replace(/\s+/g, ' ').trim();
export const fold = s => norm(s).replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');

export function lev(a, b) {
  if (a === b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}

/** Compare typed input with the accepted answers.
 *  ok: right (umlauts as ae/oe/ue, ß as ss, case and punctuation are forgiven)
 *  near: one small slip; best: closest accepted answer; caps: right, but the capitals differ */
export function check(input, answers) {
  const u = fold(input); let best = answers[0], d = Infinity;
  for (const a of answers) { const x = lev(u, fold(a)); if (x < d) { d = x; best = a; } }
  const ok = u !== '' && d === 0;
  const plain = s => strip(s).replace(/[„“”".,!?;:…]/g, '').replace(/ß/g, 'ss').replace(/\s+/g, ' ').trim();
  const deUml = s => s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue');
  const tail = s => deUml(plain(s)).slice(1);
  return { ok, near: !ok && u.length > 2 && d <= Math.max(1, Math.floor(u.length / 14)), best, caps: ok && tail(input) !== tail(best) };
}

/** Word diff: the expected words, each marked as hit or missed. */
export function diffWords(input, expected) {
  const a = fold(input).split(' ').filter(Boolean), raw = strip(expected).split(/\s+/).filter(w => fold(w)), b = raw.map(fold);
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? 1 + L[i + 1][j + 1] : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(b.length).fill(false); let i = 0, j = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { hit[j] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return { words: raw.map((w, k) => ({ w, hit: hit[k] })), score: b.length ? hit.filter(Boolean).length / b.length : 0 };
}

// Constants as signed 32-bit numbers: one Android emulator got Math.imul wrong with constants above 2^31.
export function clipKey(voice, text) {
  const s = voice + '|' + strip(text).trim().replace(/\n/g, ' '); let h1 = -559038737, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, -1640531535); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), -2048144789) ^ Math.imul(h2 ^ (h2 >>> 13), -1028477387);
  h2 = Math.imul(h2 ^ (h2 >>> 16), -2048144789) ^ Math.imul(h1 ^ (h1 >>> 13), -1028477387);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}

export const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a, n = 1) => shuffle(a).slice(0, n);
export const one = a => a[Math.floor(Math.random() * a.length)];
