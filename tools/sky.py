"""python3 -I tools/sky.py: makes the after-rain sky, public/data/sky-after.webp, from two Poly Haven skies (CC0) in work/ph:
the low sun of industrial_sunset_puresky, and away from it the heavy cloud of overcast_soil_puresky."""
import re, subprocess, pathlib, numpy as np
from scipy.ndimage import gaussian_filter
R = pathlib.Path(__file__).resolve().parent.parent
def hdr(f):
    b = f.read_bytes(); m = re.search(rb'-Y (\d+) \+X (\d+)\n', b); H, W = int(m[1]), int(m[2]); d = np.frombuffer(b, np.uint8, offset=m.end()); o = np.zeros((H // 2, 4, W), np.uint8); i = 0
    for y in range(H // 2):  # the sky is the upper half
        i += 4
        for c in range(4):
            x = 0; row = o[y, c]
            while x < W:
                n = int(d[i])
                if n > 128: row[x:x + n - 128] = d[i + 1]; x += n - 128; i += 2
                else: row[x:x + n] = d[i + 1:i + 1 + n]; x += n; i += 1 + n
    o = o.transpose(0, 2, 1).astype(np.float32); return o[..., :3] * np.exp2(o[..., 3:] - 136)
LU = np.array([.3, .59, .11], np.float32)
def middle(a):  # turn it so that the sun is in the middle
    l = gaussian_filter(a @ LU, 6, mode=('nearest', 'wrap')); y, x = np.unravel_index(l.argmax(), l.shape); print('sun at', round(90 - y / a.shape[0] * 90, 1), 'deg up; peak', round(float((a @ LU).max())), 'median', round(float(np.median(a @ LU)), 3)); return np.roll(a, a.shape[1] // 2 - x, 1)
sun, dark = middle(hdr(R / 'work/ph/industrial_sunset_puresky.hdr')), middle(hdr(R / 'work/ph/overcast_soil_puresky.hdr'))
H, W, _ = sun.shape
def grade(a, sat, gain): l = (a @ LU)[..., None]; return np.maximum(l + (a - l) * sat, 0) * gain
sun = grade(sun, .62, .42 / np.median(sun @ LU)); dark = grade(dark, .5, .17 / np.median(dark @ LU)) * np.array([.95, 1, 1.09], np.float32)
az = np.abs(np.linspace(-180, 180, W, endpoint=False))[None, :]; el = np.linspace(90, 0, H)[:, None]; ang = np.degrees(np.arccos(np.clip(np.cos(np.radians(el - 6)) * np.cos(np.radians(az)), -1, 1)))
far = np.clip((ang - 42) / 62, 0, 1); far = far * far * (3 - 2 * far)
# where the two meet, dark cloud wins first, so the edge follows the clouds
ld = np.log(dark @ LU + 1e-4); ld = (ld - gaussian_filter(ld, 60, mode=('nearest', 'wrap'))); k = np.clip(far * 1.5 - .25 - ld * .6 * (4 * far * (1 - far)), 0, 1)[..., None]
o = np.exp(np.log(sun + 1e-4) * (1 - k) + np.log(dark + 1e-4) * k)
# the sun stands at 4 degrees in the photograph and at 9 in the game: the lowest band is drawn out, the rest gives way
e = np.linspace(90, 0, H); src = np.where(e < 9, e * 4.2 / 9, 4.2 + (e - 9) * (4.2 / 9) + (90 - 4.2 - 81 * 4.2 / 9) * ((e - 9) / 81) ** 1.6); y = (90 - src) / 90 * (H - 1); a = np.clip(y.astype(int), 0, H - 2); f = (y - a)[:, None, None]; o = (o[a] * (1 - f) + o[a + 1] * f).astype(np.float32)
print('mean', o.mean((0, 1)))
px = np.concatenate([o[:, -16:], o, o[:, :16]], 1); q = np.sqrt(np.clip(px / 1.8, 0, 1)); q = (q * 255 + np.random.default_rng(1).random(q.shape)).clip(0, 255).astype(np.uint8)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W + 32}x{H}', '-i', '-', '-vf', f'scale=4096:1024', str(R / 'work/sky.png')], stdin=subprocess.PIPE); p.communicate(q.tobytes())
subprocess.run(['node', '-e', f"require('{R}/../bike/node_modules/sharp')('{R}/work/sky.png').webp({{quality:90,smartSubsample:true}}).toFile('{R}/public/data/sky-after.webp').then(i=>console.log(i.size>>10,'KB'))"])
