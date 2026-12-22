"""assets/vo.wav + script -> cues.json (word times by speech-to-text alignment, shot list, clock keys). needs faster-whisper"""
import json, re, difflib, os, sys
import soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
D = os.path.dirname(os.path.abspath(__file__))
SCRIPT = [("hook", ["Here's how *Doomsday* really ends...", "but it's a *VIDEO GAME!*"]), ("spoil", ["*SPOILERS!*"]), ("boss", ["Final boss: *DOCTOR DOOM.*"]),
 ("loki", ["He already killed *LOKI,*"]), ("heart", ["and stole the *heart* that", "holds every *universe* together."]), ("two", ["Now, only *two worlds* are left."]),
 ("odin", ["Thor powers up with the *ODIN FORCE,*", "and he's *winning!*"]), ("mask", ["Then he rips off *Doom's mask,*", "and it's *TONY STARK'S* face."]),
 ("ask", ["*Tony?* Is that you?"]), ("starks", ["Doom says he's killed", "*countless* Tony Starks."]), ("freeze", ["Thor *freezes.*"]), ("over", ["*GAME OVER.*"]),
 ("son", ["Then Doom sacrifices *Steve's son,*"]), ("crash", ["*crashes* the last", "two worlds together,"]), ("build", ["and builds a *new one.*", "*BATTLEWORLD!*"]),
 ("mem", ["He *rewrites* people's memories,"]), ("god", ["and rules it as *GOD EMPEROR.*"]), ("steve", ["And *Steve?*", "He's a *gladiator* now."]), ("nomad", ["The crowd calls him *NOMAD.*"]),
 ("ship", ["But in the *final* seconds,", "a *ship* crashes down,"]), ("tony", ["and out steps *another*", "*TONY STARK!*"]), ("cont", ["So, *continue?*"]), ("pick", ["Pick your fighter:", "*STEVE,* or *TONY?*"])]
nz = lambda w: re.sub(r"[^a-z]", "", w.lower())
W = [(i, w) for i, (_, P) in enumerate(SCRIPT) for p in P for w in p.replace('*', '').split()]
a, sr = sf.read(D + '/assets/vo.wav', dtype='float32'); dur = len(a) / sr
m = WhisperModel(os.environ.get('WMODEL', 'small.en'), compute_type='int8', cpu_threads=int(os.environ.get('WTH', 4)))
H = [w for s in m.transcribe(resample_poly(a, 16000, sr).astype('float32'), word_timestamps=True, beam_size=3)[0] for w in s.words]
hn = [nz(w.word) for w in H]; sn = [nz(w) for _, w in W]; t = [None] * len(W); e = [None] * len(W)
for x in difflib.SequenceMatcher(None, sn, hn, autojunk=False).get_matching_blocks():
    for k in range(x.size): t[x.a + k], e[x.a + k] = H[x.b + k].start, H[x.b + k].end
print('unmatched:', [W[i][1] for i in range(len(W)) if t[i] is None], '| heard:', ' '.join(w.word.strip() for w in H))
for i in range(len(W)):
    if t[i] is None:
        p = max([j for j in range(i) if t[j] is not None], default=None); n = next((j for j in range(i + 1, len(W)) if t[j] is not None), None)
        t0 = e[p] if p is not None and e[p] else (t[p] if p is not None else 0); t1 = t[n] if n is not None else dur; n = n if n is not None else len(W); p = p if p is not None else -1
        t[i] = t0 + (t1 - t0) * (i - p - 1) / max(1, n - p - 1); e[i] = t[i] + .15
lines = []
for i, (id, P) in enumerate(SCRIPT):
    k = [j for j in range(len(W)) if W[j][0] == i]; lines.append(dict(id=id, pages=P, t0=round(t[k[0]], 3), t1=round(e[k[-1]], 3), words=[[W[j][1], round(t[j], 3)] for j in k]))
Q = {l['id']: [w[1] for w in l['words']] for l in lines}; E = {l['id']: l['t1'] for l in lines}
T = dict(spoilers=Q['spoil'][0], boss=Q['boss'][0], doctor=Q['boss'][2], loki=Q['loki'][0], stole=Q['heart'][0], two=Q['two'][0], thor=Q['odin'][0], rips=Q['mask'][0], face=Q['mask'][8], tonyq=Q['ask'][0], isthat=Q['ask'][1],
 killed=Q['starks'][0], freezes=Q['freeze'][0], game=Q['over'][0], son=Q['son'][0], sonword=Q['son'][3], crashes=Q['crash'][0], builds=Q['build'][0], bw=Q['build'][5], memories=Q['mem'][0], rules=Q['god'][0], god=Q['god'][4],
 steve=Q['steve'][0], nomad=Q['nomad'][0], but=Q['ship'][0], ship=Q['ship'][5], another=Q['tony'][0], tonyn=Q['tony'][4], **{'continue': Q['cont'][0]}, pick=Q['pick'][0], ps=Q['pick'][3], pt=Q['pick'][5])
L = -.08; g = lambda k: T[k] + L; DUR = round(E['pick'] + 1.75, 2)
S = [[0, 0, [[0, 0], [T['spoilers'], 2.82], [g('boss'), 3.7]]], [g('boss'), 1, [[g('boss'), 3.95], [T['doctor'], 4.78], [T['doctor'] + 1, 5.78]]], [g('loki'), 'loki', None],
 [g('stole'), 6, [[g('stole'), 15.72], [g('two'), 18.05]]], [g('two'), 'two', None], [g('thor'), 'odin', None], [g('rips'), 'mask', None], [g('tonyq'), 'ask', None],
 [g('killed'), 4, [[g('killed'), 11.0], [E['starks'], 13.5], [g('freezes') + .01, 13.8]]], [g('freezes'), 'freeze', None], [g('game'), 5, [[g('game'), 14.12], [g('game') + 1, 15.12]]],
 [g('son'), 'son', None], [g('crashes'), 'crash', None], [g('builds'), 8, [[g('builds'), 20.5], [T['bw'], 22.55], [g('memories'), 22.8]]], [g('memories'), 'memory', None], [g('rules'), 8, [[g('rules'), 22.85], [g('rules') + .55, 23.42], [g('rules') + 1.5, 24.4]]],
 [g('steve'), 12, [[g('steve'), 32.15], [T['nomad'], 33.4], [T['nomad'] + 1, 34.4]]], [g('but'), 10, [[g('but'), 27.2], [T['ship'], 28.35], [T['ship'] + 1, 29.35]]],
 [g('another'), 11, [[g('another'), 29.4], [T['tonyn'], 31.05], [T['tonyn'] + 1, 32.05]]], [g('continue'), 13, [[g('continue'), 35.4], [T['continue'] + .35, 35.95], [T['continue'] + 1.35, 36.95]]],
 [g('pick'), 14, [[g('pick'), 37.0], [T['ps'], 38.08], [T['pt'], 38.6], [T['pt'] + .4, 38.92], [T['pt'] + 1.4, 39.92]]]]
json.dump(dict(dur=DUR, lines=lines, at={k: round(v, 3) for k, v in T.items()}, shots=[[round(a, 3), k, K] for a, k, K in S]), open(D + '/cues.json', 'w'), indent=0)
print('dur', DUR); prev = 0
for (a, k, _), b in zip(S, S[1:] + [[DUR]]): print(k, round(a, 2), 'len', round(b[0] - a, 2))
