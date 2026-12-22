"""Chiptune score + 8-bit SFX for the Doomsday pixel reel, then voice mix. usage: python audio.py -> out/audio.wav"""
import sys, os, json
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D + '/../../lib/audio')
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from pedalboard import Pedalboard, HighpassFilter, PeakFilter, Compressor, HighShelfFilter
import mgaudio as mg
from mgaudio import chip, sfx
from mgaudio.theory import midi
CU = json.load(open(D + '/cues.json')); T = CU['at']; SH = CU['shots']; DUR = CU['dur']; m = mg.Mix(duration=DUR, bpm=150, anchor=0.0); m.group('music').level = -20
def at(k, s, n=0):   # film time of a moment on a library shot's own clock (n-th use of the shot)
    K = [x for x in SH if x[1] == k][n][2]; i = 0
    while i + 2 < len(K) and s >= K[i + 1][1]: i += 1
    (a, u), (b, v) = K[i], K[i + 1]; return a + (s - u) * (b - a) / (v - u)
st = lambda k: next(x[0] for x in SH if x[1] == k)
lead = m.track('lead', level=-24, pan=-.2, lp=5200); echo = m.track('echo', level=-33, pan=.7, lp=3400); arp = m.track('arp', level=-30, pan=.4, lp=3800)
bass = m.track('bass', level=-23); kick = m.track('kick', level=-24); snare = m.track('snare', level=-26); hat = m.track('hat', level=-34, pan=-.3); crash = m.track('crash', level=-29)
TRI = {'Am': 'A3 C4 E4', 'F': 'F3 A3 C4', 'G': 'G3 B3 D4', 'E': 'E3 G#3 B3', 'C': 'C4 E4 G4', 'Dm': 'D4 F4 A4', 'Bb': 'Bb3 D4 F4'}
def sec(t0, t1, ch, mel, drums=1, busy=1, step=.2):
    """chords one per 1.6 s bar; mel = list of notes on 8ths ('-' rest)"""
    t = t0; i = 0
    while t < t1 - .05:
        c = ch[int((t - t0) / 1.6 + 1e-6) % len(ch)]; tr = TRI[c].split(); n = mel[i % len(mel)] if mel else '-'
        if n != '-':
            lead.add(chip.pulse(n, .18, .25, .8, env='sustain'), t); echo.add(chip.pulse(n, .16, .25, .6, env='sustain'), min(t + .3, DUR - .3))
        arp.add(chip.arp_chord(tr, .18, duty=.125, rate=30, vel=.5, env='sustain'), t)
        if busy: bass.add(chip.triangle(midi(tr[0]) - 12 - (12 if i % 2 == 0 and midi(tr[0]) > 57 else 0) + (0 if i % 2 else 0), .17, .9), t)
        if drums:
            if i % 8 in (0, 3, 4): kick.add(chip.kick(.95), t)
            if i % 4 == 2: snare.add(chip.snare(.85), t)
            hat.add(chip.hat(.5), t); hat.add(chip.hat(.3), t + .1)
        t += step; i += 1
BOSS = 'A4 - A4 C5 - A4 E5 D5 C5 - C5 A4 - F4 A4 C5 B4 - B4 D5 - B4 G5 F5 E5 - E5 G#4 - B4 E5 -'.split()
HERO = 'C5 - G5 - E5 F5 G5 - A5 - F5 - C6 - A5 G5 G5 - B5 - D6 - B5 G5 C6 - G5 E5 C5 E5 G5 C6'.split()
run = lambda ns, t, d=.1, **k: [lead.add(chip.pulse(n, d, .5, .8, **k), t + i * d) for i, n in enumerate(ns.split())]
sec(0, T['loki'] - .1, ['Am', 'F', 'G', 'E'], BOSS); crash.add(chip.crash(.9), .02)
sec(T['stole'], T['two'] - .1, ['F', 'G'], 'C5 F5 A5 C6 A5 F5 C5 F5 D5 G5 B5 D6'.split(), drums=0)
sec(T['two'], T['thor'] - .15, ['Dm', 'E'], 'D5 - D5 - A4 - D5 - E5 - E5 -'.split(), drums=0)
sec(st('odin') + .75, T['rips'] - .05, ['C', 'F', 'G'], HERO); crash.add(chip.crash(.9), st('odin') + .75)
for i, n in enumerate(['E5', 'F5', 'F#5', 'G5', 'G#5', 'A5', 'A#5']): lead.add(chip.pulse(n, .1, .25, .7), st('mask') + .08 + i * .1)
fa = max(T['face'], st('mask') + 1.35)
for n in ('A3', 'D#4', 'A4'): lead.add(chip.pulse(n, .55, .5, .8, vib=.4), fa)
sec(T['killed'], T['freezes'] - .1, ['Am', 'F'], 'A4 A4 C5 A4 E5 A4 C5 A4 F4 F4 A4 F4 C5 F4 A4 -'.split())
over = at(5, 14.55); run('E5 D#5 D5 C#5 C5 B4 A#4 A4', over); bass.add(chip.triangle('A2', .7, .9), over)
for i, n in enumerate(['A4', 'E4', 'C4', 'A3', 'G4', 'E4', 'C4', 'G3']):
    if T['son'] + i * .3 < T['crashes'] - .3: lead.add(chip.pulse(n, .28, .125, .6, vib=.3), T['son'] + i * .3); bass.add(chip.triangle(midi(n) - 12, .28, .7), T['son'] + i * .3)
sec(T['builds'], T['bw'] - .1, ['Am', 'F'], 'A3 C4 E4 A4 C5 E5 F4 A4 C5 F5 A5 C6'.split()); sec(T['bw'], T['memories'] - .1, ['Am'], 'A4 E5 A5 - E5 -'.split())
sec(T['memories'], T['rules'] - .1, ['E', 'Bb'], 'E5 F5 E5 D5 C5 B4 C5 D5'.split(), drums=0); sec(at(8, 23.42, 1), T['steve'] - .2, ['Am', 'G'], 'A4 - A4 C5 E5 - D5 C5'.split())
sec(T['steve'], T['but'] - .1, ['Dm', 'Bb', 'C'], 'D5 - F5 - A5 G5 F5 E5 D5 - F5 A5 Bb5 - A5 -'.split())
sec(T['another'], T['continue'] - .15, ['C', 'F', 'G', 'C'], HERO); crash.add(chip.crash(.9), T['another'])
pk = T['pick']; end = DUR - .55; sec(pk, end, ['F', 'G'], 'A5 - F5 A5 C6 - A5 C6 B5 - G5 B5 D6 - B5 D6'.split()); crash.add(chip.crash(.8), pk)
lead.add(chip.pulse('C6', .4, .25, .9), end); bass.add(chip.triangle('C3', .4, .9), end); crash.add(chip.crash(.8), end)
# ---- SFX on the picture
f = lambda s, t, g=0, **k: m.sfx(s.loud(-18), at=max(0, t), gain=g, **k)
slamfx = lambda t, g=-3: (f(chip.triangle('C1', .12, 1., slide_from='C4', slide=.07), t, g), f(chip.noise(.22, period_seq=list(range(1, 14)), vel=.9, decay_frames=12), t, g - 4))
zap = lambda t, g=-4: (f(chip.explosion(.9, .4), t, g), f(chip.noise(.12, period=2, short=True, vel=.8), t, g - 5))
for s in (0, .75, 1.5, 2.3): zap(at(0, s))
for s in (.1, .9, 1.7, 2.5): f(chip.laser(.7), at(0, s), -11, pan=.3)
slamfx(at(0, 2.82))
for i in range(3): f(chip.blip('B5', .8), at(0, 2.9) + i * .2, -8); f(chip.blip('F5', .8), at(0, 2.9) + .1 + i * .2, -8)
slamfx(at(1, 4.78), 0); f(chip.explosion(.8, .7), at(1, 4.8), -7)
k = st('loki') + .5; f(chip.laser(.9), k - .1, -5); f(chip.explosion(1., .7), k, -1); slamfx(k + .05, -4)
h = st(6); f(chip.powerup(.8, dur=.7), h + .1, -6); f(chip.oneup(.7), h + .75, -10)
w = st('two')
for i in range(12): f(chip.explosion(.7, .25), w + .15 + i * .075, -8 + i * .3, pan=((i % 5) - 2) * .25)
slamfx(w + 1.1, -2)
o = st('odin'); f(chip.powerup(.9, dur=.6), o + .15, -3); f(chip.explosion(.9, .8), o + .72, -2); slamfx(o + .7, -3)
for x in (1.45, 1.85, 2.25, 2.65):
    if o + x < st('mask') - .1: zap(o + x)
q = st('mask'); f(chip.jump(.9), q + .15, -7); f(chip.noise(.3, period=3, short=True, vel=.9), q + .8, -2); f(chip.hit(1.), q + .8, 1); f(chip.pulse('A3', .5, .125, .6, slide_from='A5', slide=.45), q + .85, -12); slamfx(fa, 1); f(chip.explosion(.8, .6), fa, -6)
f(chip.blip('E6', .7), T['tonyq'], -10); f(chip.blip('C6', .7), T['isthat'], -10)
for i in range(12):
    t = at(4, 11.75 + i * .14); f(chip.pulse('C5', .1, .5, .8, env='decay', slide_from='C6', slide=.08), t, -9 + i * .15, pan=((i % 4) - 1.5) * .3); f(chip.noise(.06, period=4, vel=.7, decay_frames=3), t, -11)
z = st('freeze'); f(chip.pulse('E7', .3, .125, .6, env='decay', arp=[0, 3, 6, 9], arp_rate=30), z + .1, -8); f(chip.pulse('C6', .5, .25, .7, slide_from='C4', slide=.45), z + .45, -10)
f(chip.explosion(1., .9), at(5, 14.2), 1); slamfx(over, -3)
n = T['sonword']; slamfx(n, -7); f(chip.pulse('C6', .8, .125, .5, env='decay', arp=[0, 4, 7, 11, 14], arp_rate=16), n + .15, -9)
c = st('crash'); hh = max(.7, st(8) - c - .75); f(chip.noise(hh, period_seq=list(range(12, 2, -1)), vel=.7, env='sustain'), c, -11); f(chip.explosion(1., 1.1), c + hh, 4); f(chip.triangle('C1', .4, 1., slide_from='C3', slide=.3), c + hh, 2)
SC = 'A3 C4 D4 E4 G4 A4 C5 D5 E5 G5 A5 C6'.split()
for i in range(16): t = at(8, 20.78 + i * 1.65 / 16); f(chip.blip(SC[i * 12 // 16], .7), t, -12); f(chip.hit(.5), t, -15)
slamfx(T['bw'], 0)
y = st('memory'); nx = at(8, 22.85, 1)
for i in range(8): f(chip.blip(['A6', 'E6', 'C6', 'F6'][i % 4], .5), y + .15 + i * (nx - y - .7) / 8, -15)
f(chip.select(.9), nx - .5, -5); slamfx(at(8, 23.42, 1), 0); f(chip.explosion(.7, .5), at(8, 23.42, 1), -8); slamfx(T['god'], -4)
slamfx(at(12, 32.45), -3); f(chip.noise(T['but'] - T['nomad'], period=6, vel=.35, env='sustain'), T['nomad'], -14)
for s in (33.42, 34.0): f(chip.pulse('C7', .12, .125, .7, env='decay', arp=[0, 7, 12], arp_rate=60), at(12, s), -11)
s0, s1 = at(10, 27.2), at(10, 28.35); f(chip.pulse('A3', s1 - s0, .125, .7, slide_from='A6', slide=s1 - s0), s0 + .02, -11, pan=-.2); f(chip.blip('A6', .7), s0 + .15, -10); f(chip.blip('A6', .7), s0 + .25, -10)
f(chip.explosion(1., 1.1), s1, 3); f(chip.triangle('C1', .4, 1., slide_from='C3', slide=.3), s1, 1); f(chip.explosion(.8, .5), s1 + .15, -5)
f(chip.oneup(.8), at(11, 29.5), -8); f(chip.powerup(.8, dur=.6), at(11, 30.2), -8); slamfx(at(11, 31.05), -1)
slamfx(at(13, 35.95), -6)
for i in range(8):
    t = at(13, 35.45 + i * .19)
    if t < pk - .1: f(chip.blip(['G5', 'C5'][i % 2], .8), t, -8)
f(chip.select(.8), T['ps'], -6); f(chip.select(.8), T['pt'], -6); f(chip.coin(.8), at(14, 38.92), -5)
for t in (k - .07, fa - .07, c + hh - .07, s1 - .07): m.mute(t, .07)
m.export(D + '/out/bed.wav', tp=-2, spectrogram=None)
# ---- voice
SR = 48000; bed, _ = sf.read(D + '/out/bed.wav', always_2d=True); v, sr = sf.read(D + '/assets/vo.wav'); v = resample_poly(v, SR, sr); v = np.pad(v, (0, max(0, len(bed) - len(v))))[:len(bed)]
v = Pedalboard([HighpassFilter(85), PeakFilter(250, -2, 1), PeakFilter(3200, 3, .8), HighShelfFilter(7500, 2), Compressor(-22, 3, 4, 90)])(v.astype(np.float32), SR)
me = pyln.Meter(SR); v *= 10 ** ((-15.5 - me.integrated_loudness(v)) / 20)
e = (np.abs(v) > .02).astype(float); k = int(.16 * SR); e = np.convolve(np.minimum(1, np.convolve(e, np.ones(k), 'same')), np.hanning(int(.12 * SR)) / np.hanning(int(.12 * SR)).sum(), 'same')
bl = me.integrated_loudness(bed); g = 10 ** ((-17 - bl) / 20) * 10 ** (-9.5 * e / 20); b = bed * g[:, None]
on = e > .9; print('voice over bed while speaking: %.1f dB' % (20 * np.log10(np.sqrt((v[on] ** 2).mean()) / np.sqrt((b[on] ** 2).mean()))))
y = b + v[:, None]; y *= 10 ** ((-13.6 - me.integrated_loudness(y)) / 20); 
C = 10 ** (-2 / 20); w = int(.006 * SR)
for _ in range(3):   # look-ahead limiter, then re-trim to target loudness
    y = y * 10 ** ((-14 - me.integrated_loudness(y)) / 20); gr = np.minimum(1, C / np.maximum(np.abs(y).max(1), 1e-9)); gr = uniform_filter1d(minimum_filter1d(gr, 2 * w + 1), w); y = y * gr[:, None]
y[-4800:] *= np.linspace(1, 0, 4800)[:, None]
sf.write(D + '/out/audio.wav', y, SR, subtype='PCM_24'); print('LUFS', me.integrated_loudness(y), 'peak', 20 * np.log10(np.abs(y).max()), len(y) / SR)
