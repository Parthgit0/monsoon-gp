"""Writes an original tune for the film of Monsoon GP and puts picture, tune and the game's own sound together. python3 tools/clip_music.py (after film and tape: see clip.mjs)"""
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; BPM = 128; B = 60 / BPM; D = 'work/clip/'; rng = np.random.default_rng(7)
CUT = [('pack', 6), ('grid', 8), ('chase', 12), ('kerb', 5), ('eyes', 6), ('knee', 6), ('night', 10), ('nfront', 5), ('gold', 4), ('card', 9)]; AT = np.cumsum([0] + [n for _, n in CUT]); TOTAL = AT[-1] * B; N = int(TOTAL * SR); DROP = AT[1] + 3
hz = lambda m: 440 * 2 ** ((m - 69) / 12); buf = {k: np.zeros((N + SR * 5, 2)) for k in ('drum', 'bass', 'pluck', 'pad', 'fx')}; T = lambda s: np.arange(int(s * SR)) / SR; flt = lambda x, kind, f, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def put(bus, beat, x, g=1., pan=0.): i = int(beat * B * SR); x = x[:max(0, len(buf[bus]) - i)]; buf[bus][i:i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.414; buf[bus][i:i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.414
def kick(): t = T(.32); return np.tanh(1.8 * np.sin(2 * np.pi * (47 * t + 5 * (1 - np.exp(-t * 38))))) * np.exp(-t * 9.5) + .3 * flt(rng.standard_normal(len(t)), 'high', 2500) * np.exp(-t * 280)
def clap(): t = T(.35); n = flt(rng.standard_normal(len(t)), 'band', [900, 5200]); return n * (sum(np.exp(-np.maximum(0, t - d) * 170) * (t >= d) for d in (0, .011, .021)) * .6 + np.exp(-t * 15) * .5)
def hat(d=70.): t = T(.16); return flt(rng.standard_normal(len(t)), 'high', 7500, 4) * np.exp(-t * d)
def dhol(f, drop, d): t = T(.4); ph = 2 * np.pi * np.cumsum(f * (1 + drop * np.exp(-t * 26))) / SR; return (np.sin(ph) + .35 * np.sin(ph * 1.6) * np.exp(-t * 16)) * np.exp(-t * d) + .3 * flt(rng.standard_normal(len(t)), 'band', [1000, 5000]) * np.exp(-t * 120)
def string(m, sec=.9, bright=.6):
    n = int(sec * SR); per = SR / hz(m) - .5; L = int(per); fr = per - L; y = np.zeros(n + L + 2); y[:L] = flt(rng.uniform(-1, 1, L), 'low', 2500 + 5500 * bright, 1)
    for i in range(L + 2, n, L - 1): a = np.arange(i, i + min(L - 1, n - i)); y[a] += .996 * ((1 - fr) * .5 * (y[a - L] + y[a - L - 1]) + fr * .5 * (y[a - L - 1] + y[a - L - 2]))
    y = y[:n] / (np.abs(y).max() + 1e-9); return (y + .3 * np.tanh(4 * flt(y, 'high', 1200))) * np.minimum(1, (sec - T(sec)[:n]) * 14)
def saw(f, sec, det=.004): t = T(sec); return sum(2 * ((f * (1 + d) * t + p) % 1) - 1 for d, p in ((-det, .1), (0, .5), (det, .8))) / 3
def bass(m, sec, cut=700): t = T(sec); x = np.tanh(1.6 * (saw(hz(m), sec, .003) * .8 + np.sin(2 * np.pi * hz(m) * t) * .7)); return flt(x, 'low', cut) * np.minimum(1, t * 300) * np.minimum(1, (sec - t) * 50) * np.exp(-t * 3)
def pad(ns, sec, cut): t = T(sec); return flt(sum(saw(hz(n), sec, .007) for n in ns) / len(ns), 'low', cut) * np.minimum(1, t * 5) * np.minimum(1, (sec - t) * 5)
def rise(sec): t = T(sec); k = t / sec; n = rng.standard_normal(len(t)); return sum(flt(n, 'band', b) * np.clip(k * 4 - i, 0, 1) for i, b in enumerate([(400, 1200), (1200, 3200), (3200, 7000), (7000, 14000)])) * k ** 1.6
def crash(): t = T(2.6); return flt(rng.standard_normal(len(t)), 'high', 3600) * np.exp(-t * 1.8)
def boom(): t = T(2.2); return np.sin(2 * np.pi * (34 * t + 9 * (1 - np.exp(-t * 9)))) * np.exp(-t * 2.1)
def beat(a, b, full=True): # drums and bass from beat a to beat b. E minor with a flat second, as in raga Bhairavi
    for q in range(int((b - a) * 4)):
        at = a + q / 4; k = int(round((at - DROP) * 4)) % 16; bar = int((at - DROP) // 4) % 4; root = [28, 28, 29, 26][bar] if full else 28
        if k % 4 == 0: put('drum', at, kick(), 1.)
        if k in (4, 12) and full: put('drum', at, clap(), .55)
        put('drum', at, hat(26 if k % 4 == 2 else 85), .24 if k % 4 == 2 else .1, .25 if q % 2 else -.25)
        if k in (0, 3, 6, 8, 11, 14): put('drum', at, dhol(88, .8, 9), .34, -.3)
        if k in (2, 5, 7, 10, 13, 15): put('drum', at, dhol(260, .15, 24), .2, .35)
        if k % 4: put('bass', at, bass(root + (12 if k in (3, 7, 14) else 0), B * .24, 900 if full else 500), .75)
HOOK = [(0, 76), (.75, 77), (1.5, 76), (2, 74), (2.5, 72), (3, 71), (3.5, 72), (4, 74), (4.75, 72), (5.5, 71), (6, 69), (6.5, 71), (7, 72), (7.5, 74), (8, 77), (8.75, 79), (9.5, 77), (10, 76), (10.5, 74), (11, 72), (11.5, 74), (12, 71), (12.5, 72), (13, 74), (13.5, 76), (14, 79), (14.5, 81), (15, 83), (15.5, 81)]
def hook(a, b, g=.5):
    for rep in range(9):
        for q, m in HOOK:
            at = DROP + rep * 16 + q
            if a <= at < b: put('pluck', at, string(m, .8, .8), g, .12); put('pluck', at, string(m - 12, .8, .5), g * .5, -.2)
# the opening: pack, low and tense; the lights, one tick each; then everything at once
put('fx', 0, boom(), .9); put('fx', 0, crash(), .25); beat(0, AT[1] - .01, False); put('pad', 0, pad((52, 59, 64), (AT[1] + 3) * B, 900), .4)
for q in range(12): put('pluck', q / 2, string((64, 65, 64, 71)[q % 4], .4, .4), .22, .4 if q % 2 else -.4)
put('fx', DROP - 4, rise(4 * B), .4); [put('drum', DROP - 1 + q / 8, clap(), .1 + .05 * q) for q in range(8)]
END = AT[-2]; put('fx', DROP, crash(), .45); put('fx', DROP, boom(), .8); NIGHT = AT[6]; beat(DROP, NIGHT - 1); hook(DROP, NIGHT - 1); beat(NIGHT, END - 1); hook(NIGHT, END - 1, .55)
for at in np.arange(DROP, END, 4): put('pad', at, pad([(64, 67, 71), (64, 67, 71), (65, 69, 72), (62, 65, 69)][int((at - DROP) // 4) % 4], 4 * B, 2200), .26)
for at in (NIGHT, END): put('fx', at - 1.9, rise(1.9 * B), .34); put('fx', at, crash(), .4); put('fx', at, boom(), .8)
put('drum', END, kick(), 1.2); put('pad', END, pad((52, 59, 64, 67, 71), 8.6 * B, 2600) * np.exp(-T(8.6 * B) * .35), .7); put('bass', END, bass(28, 6 * B) * 1., .9)
for q, m in ((0, 83), (.75, 81), (1.5, 79), (2, 77), (2.5, 76), (3.5, 74), (4, 76)): put('pluck', END + q, string(m, 1.5, .8), .55, .1); put('pluck', END + q, string(m - 12, 1.5, .4), .28, -.2)
duck = np.ones(len(buf['bass'])); t = T(.24)
for b in list(range(0, AT[1])) + list(range(DROP, END)): i = int(b * B * SR); duck[i:i + len(t)] = np.minimum(duck[i:i + len(t)], .3 + .7 * (t / .24) ** 1.4)
for k in ('bass', 'pad'): buf[k] *= duck[:, None]
buf['pluck'] *= 1.7; buf['pad'] *= 1.2; buf['bass'] *= .8; t = T(1.5); ir = np.stack([flt(rng.standard_normal(len(t)), 'band', [300, 6500]) * np.exp(-t * 4) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0)); wet = buf['pluck'] * .32 + buf['pad'] * .2 + buf['fx'] * .3 + buf['drum'] * .06
music = (sum(buf.values()) + np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(wet)] for c in range(2)], 1))[:N]; music = np.tanh(music / np.abs(music).max() * 2) / np.tanh(2)
if '--music' in sys.argv: print('music only', music.shape); sys.exit()
game = np.zeros((N + SR, 2))
for (name, n), a in zip(CUT, AT): # the game's sound, each piece under its picture, with short fades
    x = np.fromfile(D + name + '.f32', '<f4').reshape(-1, 2).astype(float); L = min(len(x), int((n * B + .05) * SR)); x = x[:L]; f = int(.04 * SR); e = np.ones(L); e[:f] = np.linspace(0, 1, f); e[-f:] = np.linspace(1, 0, f); r = np.sqrt((x ** 2).mean()); i = int(a * B * SR); print(f'{name:7} game sound rms {r:.3f} peak {np.abs(x).max():.2f}'); game[i:i + L] += x * e[:, None] * (.35 if name == 'card' else 1)
game = game[:N]; rms = lambda x: np.sqrt((x ** 2).mean()); mix = music * .8 + game * (rms(music) * .75 / rms(game)); fade = np.minimum(1, (N - np.arange(N)) / (SR * .8)); mix = np.tanh(mix / np.abs(mix).max() * 1.5) * fade[:, None]; (mix / np.abs(mix).max() * .9).astype('<f4').tofile(D + 'mix.f32')
v = ''.join(f"[{i}]trim=end_frame={round(AT[i + 1] * B * 60) - round(AT[i] * B * 60)},setpts=PTS-STARTPTS[v{i}];" for i in range(len(CUT))) + ''.join(f'[v{i}]' for i in range(len(CUT))) + f"concat=n={len(CUT)}:v=1:a=0,format=yuv420p[v];[{len(CUT)}]loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000[s]"
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *[q for n, _ in CUT for q in ('-i', D + n + '.mp4')], '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', D + 'mix.f32', '-filter_complex', v, '-map', '[v]', '-map', '[s]', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-profile:v', 'high', '-r', '60', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', f'{TOTAL:.3f}', D + 'monsoon-gp.mp4'], check=True); print('done', round(TOTAL, 1), 's')
