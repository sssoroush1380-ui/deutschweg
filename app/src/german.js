// Numbers, clock and case tables, used by the drill generators.
const E1 = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split(' ');
const T = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
export function num(n) {
  if (n < 20) return E1[n];
  if (n < 100) return (n % 10 ? (n % 10 === 1 ? 'ein' : E1[n % 10]) + 'und' : '') + T[Math.floor(n / 10)];
  if (n < 1000) return (n < 200 ? 'ein' : E1[Math.floor(n / 100)]) + 'hundert' + (n % 100 ? num(n % 100) : '');
  return (n < 2000 ? 'ein' : num(Math.floor(n / 1000))) + 'tausend' + (n % 1000 ? num(n % 1000) : '');
}
export const SPOKEN_NUMBERS = [...Array(101).keys()].concat([110, 125, 136, 150, 199, 200, 215, 248, 250, 300, 333, 365, 399, 400, 444, 450, 512, 555, 600, 678, 700, 750, 781, 800, 899, 900, 999, 1000, 1250, 1500, 1999, 2000, 2024, 2500, 3600, 5000, 7300, 9999, 10000]);
export const clock = (h, m) => h + ':' + String(m).padStart(2, '0');
export const official = (h, m) => (h === 1 ? 'ein' : num(h)) + ' Uhr' + (m ? ' ' + num(m) : '');
export function everyday(h, m) {
  const H = x => num((x - 1) % 12 + 1);
  return { 0: H(h) === 'eins' ? 'ein Uhr' : H(h) + ' Uhr', 5: 'fünf nach ' + H(h), 10: 'zehn nach ' + H(h), 15: 'Viertel nach ' + H(h), 20: 'zwanzig nach ' + H(h), 25: 'fünf vor halb ' + H(h + 1), 30: 'halb ' + H(h + 1), 35: 'fünf nach halb ' + H(h + 1), 40: 'zwanzig vor ' + H(h + 1), 45: 'Viertel vor ' + H(h + 1), 50: 'zehn vor ' + H(h + 1), 55: 'fünf vor ' + H(h + 1) }[m];
}
export const DEF = { nom: { der: 'der', die: 'die', das: 'das' }, akk: { der: 'den', die: 'die', das: 'das' }, dat: { der: 'dem', die: 'der', das: 'dem' } };
export const INDEF = { nom: { der: 'ein', die: 'eine', das: 'ein' }, akk: { der: 'einen', die: 'eine', das: 'ein' }, dat: { der: 'einem', die: 'einer', das: 'einem' } };
export const ADJ = {
  def: { nom: { der: 'e', die: 'e', das: 'e' }, akk: { der: 'en', die: 'e', das: 'e' }, dat: { der: 'en', die: 'en', das: 'en' } },
  indef: { nom: { der: 'er', die: 'e', das: 'es' }, akk: { der: 'en', die: 'e', das: 'es' }, dat: { der: 'en', die: 'en', das: 'en' } }
};
export const CASE = { nom: 'nominative', akk: 'accusative', dat: 'dative' };
/** Rules that predict the gender from the ending, for feedback. */
export function genderRule(h) {
  const r = [[/(ung|heit|keit|schaft|ion|tät|ik|ur|enz|anz)$/, 'die', 'ending'], [/ei$/, 'die', 'ending'], [/(chen|lein|ment|um)$/, 'das', 'ending'], [/(ling|ismus|or)$/, 'der', 'ending'], [/e$/, 'die', 'ending -e (most words)']];
  for (const [re, a, t] of r) { const m = h.match(re); if (m && h.length > m[0].length + 1) return { a, why: t === 'ending' ? `words in -${m[1] || m[0]} are ${a}` : `most words in -e are ${a}` }; }
  return null;
}
