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
DUR = 40.8; m = mg.Mix(duration=DUR, bpm=150, anchor=0.0); m.group('music').level = -20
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
sec(0, 9.6, ['Am', 'F', 'G', 'E'], BOSS); crash.add(chip.crash(.9), 0.02)
sec(10.95, 13.95, ['Am', 'F'], 'A4 A4 C5 A4 E5 A4 C5 A4 F4 F4 A4 F4 C5 F4 A4 -'.split())
for i, n in enumerate('E5 D#5 D5 C#5 C5 B4 A#4 A4'.split()): lead.add(chip.pulse(n, .1, .5, .8), 14.55 + i * .1)
bass.add(chip.triangle('A2', .7, .9), 14.6)
sec(15.7, 18.1, ['F', 'G'], 'C5 F5 A5 C6 A5 F5 C5 F5 D5 G5 B5 D6'.split(), drums=0); sec(18.1, 19.3, ['E'], 'E4 - E4 - E4 -'.split(), drums=0)
sec(20.5, 22.9, ['Am', 'F'], 'A3 C4 E4 A4 C5 E5 F4 A4 C5 F5 A5 C6'.split()); sec(23.45, 24.45, ['G'], 'D5 G5 B5 D6 -'.split())
for t, n in zip([24.72, 25.0, 25.28], ['C4', 'B3', 'A3']): lead.add(chip.pulse(n, .26, .5, .8, vib=.3), t); bass.add(chip.triangle(midi(n) - 12, .26, .9), t)
for t, n in zip([26.1, 26.3, 26.5, 26.9, 27.1], ['E5', 'A5', 'B5', 'E5', 'C6']): lead.add(chip.pulse(n, .16, .125, .5), t)
HERO = 'C5 - G5 - E5 F5 G5 - A5 - F5 - C6 - A5 G5 G5 - B5 - D6 - B5 G5 C6 - G5 E5 C5 E5 G5 C6'.split()
sec(29.35, 35.35, ['C', 'F', 'G', 'C'], HERO); crash.add(chip.crash(.9), 29.35)
sec(37.0, 40.2, ['F', 'G'], 'A5 - F5 A5 C6 - A5 C6 B5 - G5 B5 D6 - B5 D6'.split()); crash.add(chip.crash(.8), 37.0)
lead.add(chip.pulse('C6', .4, .25, .9), 40.2); bass.add(chip.triangle('C3', .4, .9), 40.2); crash.add(chip.crash(.8), 40.2)
# ---- SFX on the picture
f = lambda s, t, g=0, **k: m.sfx(s.loud(-18) if hasattr(s, 'loud') else s, at=t, gain=g, **k)
slamfx = lambda t, g=-3: (f(chip.triangle('C1', .12, 1., slide_from='C4', slide=.07), t, g), f(chip.noise(.22, period_seq=list(range(1, 14)), vel=.9, decay_frames=12), t, g - 4))
for t in (0.0, .75, 1.5, 2.3): f(chip.explosion(.9, .4), t, -4); f(chip.noise(.12, period=2, short=True, vel=.8), t, -9)
for t in (.1, .9, 1.7, 2.5): f(chip.laser(.7), t, -11, pan=.3)
for t in (0.0, .8, 1.6, 2.4): f(chip.jump(.7), t, -13, pan=-.3)
slamfx(2.82)
for i in range(3): f(chip.blip('B5', .8), 2.95 + i * .2, -8); f(chip.blip('F5', .8), 3.05 + i * .2, -8)
slamfx(4.78, 0); f(chip.explosion(.8, .7), 4.8, -7); slamfx(6.35, -6); f(chip.powerup(.7, dur=.5), 6.1, -11)
for i in range(6): f(chip.hit(.4), 6.1 + i * .29, -15)
f(chip.blip('E6', .7), 8.47, -8); slamfx(9.78, 0); f(chip.pulse('A2', .5, .5, .8), 9.8, -5); f(chip.blip('C4', .7), 10.3, -8)
for i in range(12): f(chip.pulse('C5', .1, .5, .8, env='decay', slide_from='C6', slide=.08), 11.75 + i * .14, -9 + i * .15, pan=((i % 4) - 1.5) * .3); f(chip.noise(.06, period=4, vel=.7, decay_frames=3), 11.75 + i * .14, -11)
f(chip.pulse('C6', .24, .25, .7, slide_from='C4', slide=.22), 13.95, -8); f(chip.explosion(1., .9), 14.2, 1); slamfx(14.55, -3)
f(chip.powerup(.8, dur=.7), 15.75, -6); f(chip.oneup(.7), 16.4, -10)
f(chip.select(.8), 18.2, -7); f(chip.select(.9), 18.9, -4); f(chip.blip('G6', .9), 19.35, -3); f(chip.blip('C5', .9), 19.42, -3)
for i in range(12): f(chip.explosion(.7, .25), 19.43 + i * .055, -8 + i * .4, pan=((i % 5) - 2) * .25)
slamfx(20.12, -6)
SC = 'A3 C4 D4 E4 G4 A4 C5 D5 E5 G5 A5 C6'.split()
for i in range(24): f(chip.blip(SC[i // 2], .7), 20.78 + i * .07, -12); f(chip.hit(.5), 20.78 + i * .07, -15)
slamfx(23.42, 1); f(chip.explosion(.7, .5), 23.42, -8); slamfx(24.7, -4)
for i in range(4): f(chip.blip('E7', .5), 26.15 + i * .25, -17, pan=-.5)
f(chip.pulse('A3', 1.05, .125, .7, slide_from='A6', slide=1.05), 27.28, -11, pan=-.2); f(chip.blip('A6', .7), 27.36, -10); f(chip.blip('A6', .7), 27.46, -10)
f(chip.explosion(1., 1.1), 28.35, 3); f(chip.triangle('C1', .4, 1., slide_from='C3', slide=.3), 28.35, 1); f(chip.explosion(.8, .5), 28.5, -5)
f(chip.oneup(.8), 29.5, -8); f(chip.powerup(.8, dur=.6), 30.3, -8); slamfx(31.05, -1); slamfx(32.45, -3)
f(chip.noise(3., period=6, vel=.35, env='sustain'), 32.3, -17)
for t in (33.42, 34.2): f(chip.pulse('C7', .12, .125, .7, env='decay', arp=[0, 7, 12], arp_rate=60), t, -11)
slamfx(35.95, -6)
for i in range(8): f(chip.blip(['G5', 'C5'][i % 2], .8), 35.45 + i * .19, -8)
f(chip.select(.8), 38.08, -6); f(chip.blip('C6', .9), 38.1, -5); f(chip.select(.8), 38.6, -6); f(chip.blip('E6', .9), 38.6, -5); f(chip.coin(.8), 38.92, -5)
for t in (14.13, 19.28, 23.35, 28.28): m.mute(t, .07)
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
