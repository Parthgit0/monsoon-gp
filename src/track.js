// The circuit. Everything is placed by s (metres along, from the start line) and o (metres across, right is plus).
import { lerp, clamp } from './data.js';
export let T, N, LEN, DS; // filled by load()
export async function load() { const r = await fetch('./data/buddh.json'); if (!r.ok) throw new Error('track ' + r.status); use(await r.json()); }
export function use(t) {
  T = t; N = t.x.length; LEN = t.len; DS = LEN / N; T.rx = new Float64Array(N); T.rz = new Float64Array(N); T.yaw = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i + N - 1) % N, dx = T.x[a] - T.x[b], dz = T.z[a] - T.z[b], l = Math.hypot(dx, dz); T.rx[i] = -dz / l; T.rz[i] = dx / l; T.yaw[i] = Math.atan2(dx, -dz); }
  // how far out it is before the wall: 11 m of run-off on straights, more on the outside of corners, and never into another part of the track
  T.wall = [new Float64Array(N), new Float64Array(N)]; const bend = i => { let m = 0; for (let k = -45; k <= 25; k++) { const c = T.k[(i + k + N) % N]; if (Math.abs(c) > Math.abs(m)) m = c; } return m; };
  for (let i = 0; i < N; i++) { const k = bend(i), out = clamp((Math.abs(k) - .003) / .012, 0, 1); T.wall[0][i] = T.w[i] + 9 + (k > 0 ? out * 17 : 0); T.wall[1][i] = T.w[i] + 9 + (k < 0 ? out * 17 : 0); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j += 3) { const g = Math.min((j - i + N) % N, (i - j + N) % N) * DS; if (g < 90) continue; const dx = T.x[j] - T.x[i], dz = T.z[j] - T.z[i], d = Math.hypot(dx, dz); if (d < 75) { const side = dx * T.rx[i] + dz * T.rz[i] > 0 ? 1 : 0; T.wall[side][i] = Math.min(T.wall[side][i], Math.max(T.w[i] + 3, d / 2 - 1.5)); } }
  for (const w of T.wall) { const c = Float64Array.from(w); for (let i = 0; i < N; i++) { let m = 0; for (let k = -10; k <= 10; k++) m += c[(i + k + N) % N]; w[i] = Math.min(m / 21, c[i] + 1); } }
  // a speed that works from anywhere on the road, not only from the perfect line: what the arrows show and what Easy brakes for
  T.safe = new Float64Array(N); for (let i = 0; i < N; i++) { let m = 0; for (let j = -3; j <= 3; j++) m = Math.max(m, Math.abs(T.k[(i + j + N) % N])); T.safe[i] = Math.min(T.v[i] * .97, Math.sqrt(1.22 * 9.81 / Math.max(m, 1e-4))); }
  ground();
}
export const wrap = s => ((s % LEN) + LEN) % LEN;
/** A value read between two points of a list. */
export const val = (a, s) => { const q = wrap(s) / DS, i = Math.floor(q) % N, f = q - Math.floor(q); return a[i] + (a[(i + 1) % N] - a[i]) * f; };
export const yawAt = s => { const q = wrap(s) / DS, i = Math.floor(q) % N, f = q - Math.floor(q); let d = T.yaw[(i + 1) % N] - T.yaw[i]; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return T.yaw[i] + d * f; };
/** The same, along a smooth curve: whatever rides on it shows no corner at each point. */
const bow = (a, s) => { const q = wrap(s) / DS, i = Math.floor(q) % N, t = q - Math.floor(q); return cub(a[(i + N - 1) % N], a[i], a[(i + 1) % N], a[(i + 2) % N], t); };
export function at(s, o = 0, out = {}) { const rx = bow(T.rx, s), rz = bow(T.rz, s); out.x = bow(T.x, s) + rx * o; out.z = bow(T.z, s) + rz * o; out.y = height(out.x, out.z); out.yaw = yawAt(s); return out; }
/** Which bit of track is nearest. hint: the last index found, so that only the neighbourhood is searched. */
export function locate(x, z, hint = -1, out = {}) {
  let b = 0, bd = Infinity; const look = i => { const j = (i + N) % N, d = (T.x[j] - x) ** 2 + (T.z[j] - z) ** 2; if (d < bd) { bd = d; b = j; } };
  if (hint >= 0) for (let i = -14; i <= 14; i++) look(hint + i); else for (let i = 0; i < N; i++) look(i);
  let best = Infinity; for (const i of [(b + N - 1) % N, b]) { const j = (i + 1) % N, dx = T.x[j] - T.x[i], dz = T.z[j] - T.z[i], f = clamp(((x - T.x[i]) * dx + (z - T.z[i]) * dz) / (dx * dx + dz * dz), 0, 1), d = (T.x[i] + dx * f - x) ** 2 + (T.z[i] + dz * f - z) ** 2; if (d < best) { best = d; out.s = wrap((i + f) * DS); out.i = b; out.o = (x - T.x[i] - dx * f) * lerp(T.rx[i], T.rx[j], f) + (z - T.z[i] - dz * f) * lerp(T.rz[i], T.rz[j], f); } }
  return out;
}
// ---- the lie of the land: one smooth sheet that passes through the track's heights; road, kerbs and bike all stand on it
export const CELL = 8, MAP = { x: 0, z: 0, w: 0, h: 0, y: null };
function ground() {
  const pad = 420, x0 = Math.min(...T.x) - pad, x1 = Math.max(...T.x) + pad, z0 = Math.min(...T.z) - pad, z1 = Math.max(...T.z) + pad; MAP.x = x0; MAP.z = z0; MAP.w = Math.ceil((x1 - x0) / CELL) + 1; MAP.h = Math.ceil((z1 - z0) / CELL) + 1; MAP.y = new Float32Array(MAP.w * MAP.h);
  for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const x = x0 + i * CELL, z = z0 + j * CELL; let s = 0, w = 0; for (let k = 0; k < N; k += 5) { const d = (T.x[k] - x) ** 2 + (T.z[k] - z) ** 2 + 260, q = 1 / (d * d); s += T.y[k] * q; w += q; } MAP.y[j * MAP.w + i] = s / w; }
}
// between the knots the sheet is a smooth curve, not flat plates: at 300 km/h a crease would be felt
const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function height(x, z) { const u = clamp((x - MAP.x) / CELL, 1, MAP.w - 3), v = clamp((z - MAP.z) / CELL, 1, MAP.h - 3), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, y = MAP.y, W = MAP.w, row = q => { const k = q * W + i; return cub(y[k - 1], y[k], y[k + 1], y[k + 2], a); }; return cub(row(j - 1), row(j), row(j + 1), row(j + 2), b); }
