"""Buddh International Circuit: OpenStreetMap line -> public/data/buddh.json (a point every 2 m, starting at the start line).
Position is from the map. Width and height are NOT in the map: they are set by hand here, from what is known of the place."""
import hashlib, json, math, os
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import lsq_linear
from scipy.sparse import diags, lil_matrix, vstack
here = os.path.dirname(os.path.abspath(__file__)); LAT, LON, K = 28.35, 77.535, 111320
osm = {e['id']: e for e in json.load(open(here + '/buddh-osm.json'))['elements'] if e['type'] == 'way'}
xz = lambda i: [((p['lon'] - LON) * K * math.cos(math.radians(LAT)), -(p['lat'] - LAT) * K) for p in osm[i]['geometry']]  # x east, z south
P = sum((xz(i)[:-1] for i in (188020620, 188020619, 169886195, 188020614, 188020617, 188020613)), [])
Q = np.array(P + P[:1]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
fine = gaussian_filter1d(CubicSpline(s, Q, bc_type='periodic')(np.arange(0, s[-1], 1.)), 8, axis=0, mode='wrap')
START = 4357; fine = np.roll(fine, -START, axis=0); F = np.vstack([fine, fine[:1]]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(F, axis=0).T))]
LEN = s[-1]; N = round(LEN / 2); ds = LEN / N; at = np.arange(N) * ds; C = CubicSpline(s, F, bc_type='periodic')(at)
def frame(p):
    d = (np.roll(p, -1, 0) - np.roll(p, 1, 0)); h = np.hypot(*d.T); t = d / h[:, None]; a = np.unwrap(np.arctan2(t[:, 0], -t[:, 1])); dd = (np.roll(a, -1) - np.roll(a, 1) + np.pi) % (2 * np.pi) - np.pi; return t, dd / h
T, k = frame(C); k = gaussian_filter1d(k, 2, mode='wrap'); R = np.c_[-T[:, 1], T[:, 0]]  # right-hand side; k > 0 turns right
old = lambda v: (v - START) % LEN  # places noted on the first plot, measured from Turn 3
def loop(pts, smooth):
    p = sorted((old(a), b) for a, b in pts); x = [p[-1][0] - LEN] + [q[0] for q in p] + [p[0][0] + LEN]; y = [p[-1][1]] + [q[1] for q in p] + [p[0][1]]
    return gaussian_filter1d(PchipInterpolator(x, y)(at), smooth / ds, mode='wrap')
Y = loop([(4040, 4), (4357, 3), (4687, 3.5), (4860, 9), (5086, 17), (60, 17), (300, 12), (650, 3), (950, 5), (1230, 14), (1500, 8), (1800, 5), (1950, 9), (2200, 6), (2500, 3), (2700, 8), (2950, 10), (3200, 5), (3520, 9), (3750, 6), (3950, 5)], 40)
W = loop([(4040, 7.5), (4600, 7.5), (4700, 8), (4800, 6.5), (4960, 7.5), (5060, 10), (5120, 9), (60, 7), (1050, 7), (1190, 9.5), (1290, 8), (1420, 6.5), (2450, 6.5), (2550, 7.5), (2850, 7.5), (2950, 6.5), (3800, 6.5), (3930, 9), (3990, 8)], 12)
# the racing line: the smoothest path that stays on the road
I = np.arange(N); D = lil_matrix((2 * N, N)); b = np.zeros(2 * N)
for ax in (0, 1):
    for off, w in ((-1, 1), (0, -2), (1, 1)): D[ax * N + I, (I + off) % N] = w * R[(I + off) % N, ax]
    b[ax * N:(ax + 1) * N] = -(np.roll(C[:, ax], 1) - 2 * C[:, ax] + np.roll(C[:, ax], -1))
lim = W - 1.1; key = hashlib.md5(np.r_[C.ravel(), W].round(3).tobytes()).hexdigest(); kept = here + '/../work/line.npz'  # the slow step: kept until the road itself changes
if os.path.exists(kept) and str(np.load(kept)['key']) == key: x = np.load(kept)['x']
else:
    x = lsq_linear(vstack([D.tocsr(), diags([np.full(N, 2e-4)], [0], shape=(N, N))]).tocsr(), np.r_[b, np.zeros(N)], bounds=(-lim, lim), max_iter=200).x; os.makedirs(here + '/../work', exist_ok=True); np.savez(kept, key=key, x=x)
O = gaussian_filter1d(x, 2, mode='wrap'); LP = C + R * O[:, None]; _, kl = frame(LP); kl = gaussian_filter1d(kl, 3, mode='wrap'); step = np.hypot(*(np.roll(LP, -1, 0) - LP).T)
G = 9.81; v = np.minimum(np.sqrt(1.36 * G / np.maximum(np.abs(kl), 1e-5)), 95)
use = lambda i, u: math.sqrt(max(.05, 1 - min(1, u * u * abs(kl[i]) / (1.5 * G)) ** 2))
for _ in range(2):
    for i in range(N - 1, -1, -1): j = (i + 1) % N; v[i] = min(v[i], math.sqrt(v[j] ** 2 + 2 * step[i] * (8.7 * use(j, v[j]) + .00109 * v[j] ** 2)))
    for i in range(N): j = (i + 1) % N; a = min(10, 860 / v[i]) * use(i, v[i]) - .00109 * v[i] ** 2; v[j] = min(v[j], math.sqrt(v[i] ** 2 + 2 * step[i] * a))
print(f'{LEN:.0f} m, ideal lap {np.sum(step / v):.1f} s, slowest {v.min() * 3.6:.0f}, fastest {v.max() * 3.6:.0f} km/h, heights {Y.min():.1f}..{Y.max():.1f}, tightest radius {1 / np.abs(k).max():.0f} m')
turns = [('1', 4720), ('2', 4840), ('3', 5112), ('4', 1254), ('5', 1820), ('6', 1941), ('7', 1995), ('8', 2174), ('9', 2240), ('10', 2560), ('11', 2720), ('12', 2830), ('13', 3189), ('14', 3293), ('15', 3585), ('16', 3994)]
f = lambda a, d: [round(float(q), d) for q in a]
json.dump({'len': round(LEN, 3), 'x': f(C[:, 0], 2), 'z': f(C[:, 1], 2), 'y': f(Y, 2), 'w': f(W, 2), 'k': f(k, 5), 'line': f(O, 2), 'v': f(v, 1), 'turns': [[n, round(old(a))] for n, a in turns], 'credit': 'Track line © OpenStreetMap contributors, ODbL'}, open(here + '/../public/data/buddh.json', 'w'), separators=(',', ':'))
