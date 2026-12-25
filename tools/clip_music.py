"""Makes the two films of Monsoon GP from the shots and sounds of clip.mjs: one with race music written here, one with the race alone.
python3 tools/clip_music.py -> monsoon-gp.mp4 and monsoon-gp-race-sound.mp4        --music: only writes the tune, to listen to"""
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; BPM = 170; B = 60 / BPM; D = 'work/clip/'; rng = np.random.default_rng(11)
CUT = [('pack', 8), ('grid', 12), ('chase', 16), ('kerb', 8), ('eyes', 8), ('knee', 8), ('night', 12), ('nfront', 8), ('gold', 4), ('card', 12)]; AT = np.cumsum([0] + [n for _, n in CUT]); TOTAL = AT[-1] * B; N = int(TOTAL * SR); DROP = AT[1] + 4; NIGHT = AT[6]; END = AT[-2] # the drop falls as the lights go out
hz = lambda m: 440 * 2 ** ((m - 69) / 12); buf = {k: np.zeros((N + SR * 5, 2)) for k in ('drum', 'snare', 'bass', 'gtr', 'lead', 'fx')}; T = lambda s: np.arange(int(s * SR)) / SR; flt = lambda x, kind, f, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def put(bus, beat, x, g=1., pan=0.): i = int(beat * B * SR); x = x[:max(0, len(buf[bus]) - i)]; buf[bus][i:i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.414; buf[bus][i:i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.414
def kick(): t = T(.24); return np.tanh(2.4 * np.sin(2 * np.pi * (52 * t + 6.2 * (1 - np.exp(-t * 42))))) * np.exp(-t * 13) + .45 * flt(rng.standard_normal(len(t)), 'high', 3000) * np.exp(-t * 300)
def snare(): t = T(.26); n = rng.standard_normal(len(t)); return np.tanh(1.6 * (.8 * np.sin(2 * np.pi * (188 * t + 2.2 * (1 - np.exp(-t * 60)))) * np.exp(-t * 22) + flt(n, 'band', [1400, 9500]) * np.exp(-t * 17) * .75))
def hat(d=95.): t = T(.12); return flt(rng.standard_normal(len(t)), 'high', 8000, 4) * np.exp(-t * d)
def tom(f): t = T(.45); return np.tanh(1.8 * np.sin(2 * np.pi * (f * t + f / 34 * (1 - np.exp(-t * 20))))) * np.exp(-t * 8)
def pluck(m, sec, damp): # one string
    n = int(sec * SR); per = SR / hz(m) - .5; L = int(per); fr = per - L; y = np.zeros(n + L + 2); y[:L] = flt(rng.uniform(-1, 1, L), 'low', 5200, 1)
    for i in range(L + 2, n, L - 1): a = np.arange(i, i + min(L - 1, n - i)); y[a] += damp * ((1 - fr) * .5 * (y[a - L] + y[a - L - 1]) + fr * .5 * (y[a - L - 1] + y[a - L - 2]))
    return y[:n] / (np.abs(y).max() + 1e-9)
MEMO = {}
def guitar(root, sec, mute=False, drive=16.): # a power chord through a hard-driven amplifier and its loudspeaker
    k = (root, round(sec, 3), mute, rng.integers(3))
    if k not in MEMO: d = .93 if mute else .9985; x = sum(pluck(root + q, sec, d) * g for q, g in ((0, 1), (7, .8), (12, .6))); x = flt(x, 'high', 95); x = np.tanh(drive * x) + .25 * np.tanh(3 * drive * x); x = flt(flt(x, 'low', 4300, 4), 'high', 110); x += .5 * flt(x, 'band', [1500, 3200]); t = T(sec)[:len(x)]; MEMO[k] = x / np.abs(x).max() * np.minimum(1, (sec - t) * 90) * (np.exp(-t * 9) if mute else 1)
    return MEMO[k]
def saw(f, sec, det): t = T(sec); return sum(2 * ((f * (1 + d) * t + p) % 1) - 1 for d, p in zip(np.linspace(-det, det, 5), (.1, .7, .3, .9, .5))) / 5
def reese(m, sec): t = T(sec); x = np.tanh(2.2 * saw(hz(m), sec, .011)); w = 420 + 520 * (.5 + .5 * np.sin(2 * np.pi * t / (B * 2))); a, b = flt(x, 'low', 420), flt(x, 'low', 1300); k = (w - 420) / 520; return (a * (1 - k) + b * k * .8 + .9 * np.sin(2 * np.pi * hz(m) * t)) * np.minimum(1, t * 200) * np.minimum(1, (sec - t) * 80)
def lead(m, sec, frm=None): t = T(sec); f = hz(m) * (1 if frm is None else (hz(frm) / hz(m)) ** np.exp(-t * 34)); f = f * (1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 5)); ph = np.cumsum(f) / SR; x = sum(2 * ((ph * (1 + d) + p) % 1) - 1 for d, p in ((-.004, .1), (0, .5), (.004, .8))) / 3; return flt(np.tanh(3 * x), 'low', 5200) * np.minimum(1, t * 250) * np.minimum(1, (sec - t) * 40)
def rise(sec): t = T(sec); k = t / sec; n = rng.standard_normal(len(t)); return sum(flt(n, 'band', b) * np.clip(k * 4 - i, 0, 1) for i, b in enumerate([(400, 1200), (1200, 3200), (3200, 7000), (7000, 14000)])) * k ** 1.7
def rev(sec): t = T(sec); f = 90 * 2 ** (3.2 * (t / sec) ** 1.4); return flt(np.tanh(2 * (2 * ((np.cumsum(f) / SR) % 1) - 1)), 'low', 2600) * (t / sec) ** 1.2 # like an engine climbing through the gears
def crash(): t = T(2.4); return flt(rng.standard_normal(len(t)), 'high', 3400) * np.exp(-t * 2.1)
def boom(): t = T(1.8); return np.tanh(1.5 * np.sin(2 * np.pi * (36 * t + 10 * (1 - np.exp(-t * 9))))) * np.exp(-t * 2.4)
ROOT = [40, 40, 43, 45, 40, 40, 36, 38] # E E G A, E E C D
RIFF = [[(0, .5, 76), (.75, .25, 79), (1, .5, 81), (1.75, .25, 79), (2, .5, 76), (2.75, .5, 74), (3.25, .75, 76)], [(0, .5, 76), (.75, .25, 79), (1, .5, 81), (1.5, .5, 82), (2, .5, 83), (2.75, .5, 81), (3.25, .75, 79)], [(0, .5, 79), (.75, .25, 81), (1, .5, 83), (1.75, .25, 81), (2, 1, 86), (3, .5, 83), (3.5, .5, 81)], [(0, .75, 81), (.75, .75, 83), (1.5, .5, 84), (2, .75, 86), (2.75, .75, 88), (3.5, .5, 86)]]
def bar(b0, n, tune=True, last=False):
    root = ROOT[n % 8]
    for q in (0, 2.5) + ((1.75,) if n % 2 else ()): put('drum', b0 + q, kick(), 1.)
    for q in (1, 3): put('snare', b0 + q, snare(), .95)
    for q in ((2.25, 3.75) if n % 2 else (1.75,)): put('snare', b0 + q, snare(), .22)
    for q in range(16): put('drum', b0 + q / 4, hat(38 if q % 4 == 2 else 110), (.3 if q % 4 == 2 else .15) * (1 if q % 2 == 0 else .7), .3 if q % 2 else -.2)
    for q in range(8): # palm-muted chugs, with open chords as accents
        opened = q in ((0, 3, 6) if n % 2 == 0 else (0, 3, 5, 7)); x = guitar(root if opened else 40 if root > 38 else root, B * (.98 if opened and q < 6 else .48), not opened)
        for pan in (-.75, .75): put('gtr', b0 + q / 2 + (.012 if pan > 0 else 0), x, .62 if opened else .55, pan)
    for q, l in ((0, 1.4), (1.5, .9), (2.5, 1.4)): put('bass', b0 + q, reese(root - 12, l * B), .8)
    if tune:
        was = None
        for q, l, m in RIFF[n % 4]: put('lead', b0 + q, lead(m, l * B * .95, was), .3, .05); was = m
    if last: [put('snare', b0 + 3 + q / 4, snare(), .5 + .12 * q) for q in range(4)]
# the opening: one great chord, war drums under the pack
put('fx', 0, boom(), 1.); put('fx', 0, crash(), .45)
for pan in (-.7, .7): put('gtr', 0, guitar(40, 4 * B), .6, pan); put('gtr', 4, guitar(43, 2 * B), .6, pan); put('gtr', 6, guitar(45, 2 * B), .6, pan)
for q in range(16): put('drum', q / 2, tom((62, 62, 82, 62, 62, 98, 82, 70)[q % 8]), .75 if q % 4 == 0 else .5, (q % 3 - 1) * .4); put('drum', q / 2, hat(70), .14, .3)
# the lights: an engine climbs, a roll, a breath of silence, then everything at once
put('fx', AT[1], rev(3.6 * B), .5); put('fx', AT[1], rise(3.6 * B), .4); [put('snare', AT[1] + q / 4, snare(), .16 + .045 * q) for q in range(14)]; [put('drum', AT[1] + q, kick(), .9) for q in range(3)]
for i, b0 in enumerate(range(DROP, END, 4)): bar(b0, i, tune=i % 8 >= 2 or i >= 12, last=b0 + 4 in (NIGHT, END))
for at in (DROP, AT[3], NIGHT, END): put('fx', at, crash(), .5); put('fx', at, boom(), .9)
for at in (NIGHT, END): put('fx', at - 4, rise(3.9 * B), .3)
# the card: the last chord rings out
for pan in (-.7, .7): put('gtr', END, guitar(40, 9 * B), .75, pan)
put('drum', END, kick(), 1.2); put('snare', END, snare(), 1.); put('bass', END, reese(28, 6 * B) * np.exp(-T(6 * B) * .7), .9)
for q, l, m in ((0, .75, 88), (.75, .75, 86), (1.5, .5, 83), (2, 3.5, 88)): put('lead', END + q, lead(m, l * B), .3)
duck = np.ones(len(buf['bass'])); t = T(.13)
for b in [b0 + q for b0 in range(DROP, END, 4) for q in (0, 1, 2.5, 3)]: i = int(b * B * SR); duck[i:i + len(t)] = np.minimum(duck[i:i + len(t)], .35 + .65 * (t / .13) ** 1.3)
buf['bass'] *= duck[:, None] * .55; buf['gtr'] *= (.55 + .45 * duck[:, None]) * .85; buf['lead'] *= 1.35; buf['drum'] *= .85
t = T(1.1); ir = np.stack([flt(rng.standard_normal(len(t)), 'band', [400, 7000]) * np.exp(-t * 6) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0)); wet = buf['lead'] * .4 + buf['snare'] * .16 + buf['fx'] * .2 + buf['gtr'] * .06
music = (sum(buf.values()) + np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(wet)] for c in range(2)], 1))[:N]; music = np.tanh(music / np.percentile(np.abs(music), 99.7) * 1.25); music /= np.abs(music).max()
rms = lambda x: np.sqrt((x ** 2).mean())
if '--music' in sys.argv: (music * .9).astype('<f4').tofile(D + 'music.f32'); print('music', round(TOTAL, 1), 's, drop at', round(DROP * B, 2), 's', {k: round(float(rms(v[:N])), 3) for k, v in buf.items()}); sys.exit()
game = np.zeros((N + SR, 2)) # the race itself, each piece under its picture, crossing over quickly at the cuts
for (name, n), a in zip(CUT, AT): x = np.fromfile(D + name + '.f32', '<f4').reshape(-1, 2).astype(float); L = min(len(x), int((n * B + .05) * SR)); x = x[:L]; f = int(.05 * SR); e = np.ones(L); e[:f] = np.linspace(0, 1, f); e[-f:] = np.linspace(1, 0, f); i = int(a * B * SR); assert L > n * B * SR - 900, name + ' is too short'; game[i:i + L] += x * e[:, None] * min(2., .16 / rms(x)) # no shot much louder than another
game = game[:N]; fade = np.minimum(1, (N - np.arange(N)) / (SR * .9))[:, None]
def save(x, f, k): x = np.tanh(x / np.percentile(np.abs(x), 99.8) * k) * fade; (x / np.abs(x).max() * .9).astype('<f4').tofile(D + f)
save(music * .62 / rms(music) * .2 + game / rms(game) * .115, 'mix.f32', 1.1); save(game, 'race.f32', .9)
v = ''.join(f"[{i}]trim=end_frame={round(AT[i + 1] * B * 60) - round(AT[i] * B * 60)},setpts=PTS-STARTPTS[v{i}];" for i in range(len(CUT))) + ''.join(f'[v{i}]' for i in range(len(CUT))) + f"concat=n={len(CUT)}:v=1:a=0,format=yuv420p[v]"
run = lambda *a: subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *a], check=True); run(*[q for n, _ in CUT for q in ('-i', D + n + '.mp4')], '-filter_complex', v, '-map', '[v]', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-profile:v', 'high', '-r', '60', D + 'picture.mp4')
for f, out in (('mix.f32', 'monsoon-gp.mp4'), ('race.f32', 'monsoon-gp-race-sound.mp4')): run('-i', D + 'picture.mp4', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', D + f, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000', '-c:a', 'aac', '-b:a', '256k', '-t', f'{TOTAL:.3f}', '-movflags', '+faststart', out)
print('done', round(TOTAL, 1), 's')
