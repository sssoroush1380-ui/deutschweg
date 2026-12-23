"""Synthesise the clips listed by audio_texts.py with Supertonic 3 (sherpa-onnx) and check each one with speech recognition.
A clip that the recogniser does not understand is made again, up to four times; the best try is kept.
usage: make_audio.py clips.tsv supertonic_dir whisper_prefix out_dir report.tsv shard nshards [redo]
redo: second pass over the clips that scored below 0.8, with other voices of the same gender; kept only if clearly better."""
import sys, os, re, subprocess, difflib
import numpy as np, sherpa_onnx as so
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from german_num import num
tsv, d, wh, out, rep = sys.argv[1:6]; sh, n = map(int, sys.argv[6:8])
SID = {'m': 8, 'f': 2}
t = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, supertonic=so.OfflineTtsSupertonicModelConfig(*[f'{d}/{x}' for x in ('duration_predictor.int8.onnx', 'text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.int8.onnx', 'tts.json', 'unicode_indexer.bin', 'voice.bin')]))))
r = so.OfflineRecognizer.from_whisper(encoder=wh + 'encoder.int8.onnx', decoder=wh + 'decoder.int8.onnx', tokens=wh + 'tokens.txt', language='de', num_threads=1, tail_paddings=800)
norm = lambda s: re.sub(r'[^a-zäöüß]', '', re.sub(r'\d+', lambda m: num(int(m[0])) if len(m[0]) < 6 else m[0], re.sub(r'(\d+):(\d+)( Uhr)?', lambda m: m[1] + ' Uhr ' + m[2], s)).lower()).replace('ß', 'ss')
def heard(x, sr):
    y = np.interp(np.arange(0, len(x), sr / 16000), np.arange(len(x)), x).astype(np.float32)
    s = r.create_stream(); s.accept_waveform(16000, np.concatenate([np.zeros(4000, np.float32), y, np.zeros(4000, np.float32)])); r.decode_stream(s); return s.result.text.strip()
def speak(text, sid, speed):
    g = so.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = 8; g.extra = {'lang': 'de'}
    a = t.generate(text if text[-1] in '.!?' else text + '.', g); return np.array(a.samples, dtype=np.float32), a.sample_rate
def save(x, sr, p):
    i = np.flatnonzero(np.abs(x) > .01)
    if len(i): x = x[max(0, i[0] - int(.08 * sr)):i[-1] + int(.18 * sr)]
    x = x * min(.1 / (np.sqrt(np.mean(x ** 2)) + 1e-9), .95 / (np.max(np.abs(x)) + 1e-9))
    os.makedirs(os.path.dirname(p), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '24k', '-ar', '24000', '-f', 'ogg', p + '.tmp'], input=x.astype('<f4').tobytes(), check=True)
    os.rename(p + '.tmp', p)
redo = len(sys.argv) > 8; old = {}
if redo:
    for f in range(n):
        for l in open(f'{rep}.{f}', encoding='utf-8'): c = l.split('\t'); old[c[2]] = float(c[0])
rows = [l.rstrip('\n').split('\t') for l in open(tsv, encoding='utf-8')]
rows = ([r for r in rows if old.get(r[0], 1) < .8] if redo else rows)[sh::n]
log = open(f'{rep}.redo.{sh}' if redo else f'{rep}.{sh}', 'a', encoding='utf-8')
for k, v, _, text in rows:
    p = f'{out}/{k[-1]}/{k}.ogg'
    if not redo and os.path.exists(p): continue
    want = norm(text); best = None
    tries = [(s, sp) for sp in (.85, .75) for s in ((8, 6, 5, 7, 9) if v == 'm' else (2, 0, 1, 3, 4))] if redo else [(SID[v], sp) for sp in ((.85, .8, .9, .76) if len(text) <= 25 else (.88, .84, .8))]
    for sid, sp in tries:
        x, sr = speak(text, sid, sp)
        if not len(x): continue
        h = heard(x, sr); q = difflib.SequenceMatcher(None, want, norm(h)).ratio()
        if best is None or q > best[0] + .01: best = (q, x, sr, h, sid, sp)
        if q >= .9: break
    q, x, sr, h, sid, sp = best
    if not redo or q > old[k] + .1: save(x, sr, p); log.write(f'{q:.2f}\t{sid}/{sp}\t{k}\t{v}\t{text}\t{h}\n'); log.flush()
print('done')
