// Playback of the bundled clips, recording, and (Android only) speech recognition.
import { clipKey } from './text.js';
import { get } from './store.js';
let el = null, token = 0; const cache = new Map();
export const N = typeof window !== 'undefined' ? window.DWNative : null; // Java bridge on Android
export const canListen = () => { try { return !!(N && N.canListen()); } catch { return false; } };

async function url(voice, text) {
  const k = clipKey(voice, text); if (cache.has(k)) return cache.get(k);
  const r = await fetch(`audio/${k[k.length - 1]}/${k}.ogg`); if (!r.ok) throw new Error('no clip');
  const u = URL.createObjectURL(await r.blob()); cache.set(k, u);
  if (cache.size > 60) { const [a, b] = cache.entries().next().value; URL.revokeObjectURL(b); cache.delete(a); }
  return u;
}
export function stop() { token++; if (el) { el.pause(); el = null; } try { speechSynthesis.cancel(); } catch { /* not available */ } }
/** Play one line. Resolves when it has finished. Falls back to the system voice if a clip is missing. */
export async function play(s, rate) {
  stop(); const my = token, r = rate || get()?.set.rate || 1; let src = null;
  for (const v of s.g === 'f' ? ['f', 'm'] : ['m', 'f']) { try { src = await url(v, s.de); break; } catch { /* try the other voice */ } }
  if (my !== token) return false;
  if (src) return new Promise(res => { el = new Audio(src); el.playbackRate = r; el.preservesPitch = true; el.onended = () => res(true); el.onerror = () => res(false); el.onpause = () => res(false); el.play().catch(() => res(false)); });
  return new Promise(res => { try { const v = speechSynthesis.getVoices().find(x => /^de/i.test(x.lang)); if (!v) return res(false); const x = new SpeechSynthesisUtterance(s.de); x.lang = 'de-DE'; x.voice = v; x.rate = r * .9; x.onend = () => res(true); x.onerror = () => res(false); speechSynthesis.speak(x); } catch { res(false); } });
}
export async function has(s) { try { await url(s.g || 'm', s.de); return true; } catch { return false; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function playAll(lines, onLine, rate) {
  const start = {}; playAll.run = start;
  for (let i = 0; i < lines.length; i++) { if (playAll.run !== start) return; onLine(i); await play(lines[i], rate); if (playAll.run !== start) return; await wait(350); }
  onLine(-1);
}
export const stopAll = () => { playAll.run = null; stop(); };

// --- recording ---
let rec = null;
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export async function startRec() {
  stopAll(); const st = await navigator.mediaDevices.getUserMedia({ audio: true }); const parts = [];
  const m = new MediaRecorder(st); m.ondataavailable = e => parts.push(e.data);
  rec = { m, done: new Promise(r => { m.onstop = () => { st.getTracks().forEach(t => t.stop()); r(URL.createObjectURL(new Blob(parts, { type: m.mimeType }))); }; }) };
  m.start();
}
export async function stopRec() { if (!rec) return null; const r = rec; rec = null; if (r.m.state !== 'inactive') r.m.stop(); return r.done; }
export function playUrl(u) { stop(); el = new Audio(u); return el.play().catch(() => {}); }

/** Android speech recognition: resolves with the recognised German text. */
export function listen() {
  stopAll();
  return new Promise((res, rej) => { window.__dwSpeech = (text, err) => { window.__dwSpeech = null; err ? rej(new Error(err)) : res(text); }; N.listen(); });
}

let ctx = null;
export function blip(ok) {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ctx.currentTime, g = ctx.createGain(); g.connect(ctx.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(ok ? 660 : 240, t); if (ok) o.frequency.setValueAtTime(880, t + .08); o.connect(g); o.start(t); o.stop(t + .24); } catch { /* sound is optional */ }
}
