// The five others: how they ride and race. No drawing in here, so a test can run a race in a second.
// They ride on rails across and along the road, not on tyres: each follows the best line at its own share of the ideal speed, makes room, and never falls.
import { clamp, damp, lerp } from './data.js'; import * as R from './track.js'; import { G, GEARS, PULL, POWER, STOP, DRAG } from './ride.js';
export const TEAMS = [
  { name: 'MALHAR', rider: 'TOOFAN', no: '8', a: '#0a4f57', b: '#ffd23f', c: '#eef6f4', d: '#17b5a6' },
  { name: 'HIMGIRI', rider: 'YETI', no: '23', a: '#1c5fc4', b: '#f2f5fa', c: '#ffffff', d: '#0a1c4a' },
  { name: 'PATANG', rider: 'BAAZ', no: '32', a: '#b80f22', b: '#f3efe8', c: '#ffffff', d: '#24080c' },
  { name: 'KAVERI', rider: 'NAAG', no: '17', a: '#0b5a3c', b: '#d8e34a', c: '#f4f1ea', d: '#052a1c' },
  { name: 'TIFFIN', rider: 'ROCKET', no: '54', a: '#17171b', b: '#f7c52b', c: '#f4f1ea', d: '#8d9298' },
];
export const LAPS = 2, PACE = { easy: .815, normal: .77, hard: .75, pro: .9 };
const gap = (a, b) => { const d = R.wrap(a - b); return d > R.LEN / 2 ? d - R.LEN : d; };
/** The place on the grid; 0 is the front. */
export const slot = i => ({ s: -9.6 - 9 * i, o: ((i % 3) - 1) * 3.6 });
export class Pack {
  constructor() { this.K = null; this.list = TEAMS.map((team, i) => ({ team, i, skill: [.022, .012, 0, -.012, -.026][i], taste: [.5, -.4, .2, -.7, .8][i], down: 0, sd: 1, rx: 0 })); this.level = 'easy'; this.press = 0; if (R.T) this.grid(); }
  /** How sharply the best line itself bends, and how it drifts across the road. */
  line() { if (this.K) return this.K; const N = R.N, x = [], z = [], K = new Float64Array(N), q = {}; for (let i = 0; i < N; i++) { R.at(i * R.DS, R.T.line[i], q); x.push(q.x); z.push(q.z); } const h = 5; for (let i = 0; i < N; i++) { const a = (i + N - h) % N, b = (i + h) % N, y0 = Math.atan2(x[i] - x[a], -(z[i] - z[a])), y1 = Math.atan2(x[b] - x[i], -(z[b] - z[i])); let d = y1 - y0; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; K[i] = d / Math.hypot(x[b] - x[i], z[b] - z[i]); } return this.K = K; }
  start(b, d, o, v) { Object.assign(b, { d, o, v, vo: 0, lean: 0, leanV: 0, side: 0, pitch: 0, brake: 0, gas: 0, gear: 1, rpm: .2, cut: 0, slope: 0, yaw: 0, ground: 'road', done: 0, bump: 0, was: null }); b.gear = Math.max(1, GEARS.findIndex(g => g > v)); this.stand(b); }
  grid() { this.list.forEach((b, i) => { const p = slot(i); this.start(b, p.s, p.o, 0); }); }
  /** Strings them out round a place on the lap, for the picture behind the menu. */
  around(s, v) { this.list.forEach((b, i) => this.start(b, s + [-7, -13, -19, 24, -31][i], clamp(R.val(R.T.line, s) + [2.2, -1.4, 1.2, -.5, .4][i], -5, 5), v)); }
  stand(b) { const p = R.at(b.d, b.o); b.s = R.wrap(b.d); b.x = p.x; b.y = p.y; b.z = p.z; b.yaw = p.yaw + Math.atan2(b.vo, Math.max(b.v, 4)); b.slope = (R.at(b.d + 2, b.o).y - R.at(b.d - 2, b.o).y) / 4; }
  /** me: the player { d: metres since the line, o, v, down }. */
  update(dt, me) {
    const K = this.line(), base = PACE[this.level] ?? .8, all = me ? [...this.list, me] : this.list;
    for (const b of this.list) {
      const s = b.d, w = R.val(R.T.w, s) - .7, lead = me ? b.d - me.d : 0; // a race stays a race: whoever is far ahead takes it easier, whoever is far behind tries harder
      const n = base + b.skill - clamp((lead - 15) / 300, 0, 1) * (this.level === 'easy' ? .12 : .17) + clamp((-lead - 20) / 220, 0, 1) * .055; let vt = R.val(R.T.v, s + b.v * .12) * n, want = clamp(R.val(R.T.line, s + b.v * .4) + b.taste, -w, w), hold = 99;
      for (const a of all) { if (a === b) continue; const ds = gap(a.d, b.d), dv = b.v - a.v, by = Math.sign(b.o - a.o) || (b.i % 2 ? 1 : -1);
        if (ds > 0 && ds < 5 + Math.max(0, dv) * 1.7 && Math.abs(a.o - want) < 1.45) { let to = a.o + 1.75 * by; if (Math.abs(to) > w) to = a.o - 1.75 * by; want = clamp(to, -w, w); } // go round
        else if (Math.abs(ds) <= 2.6 && Math.abs(a.o - want) < 1.45) want = clamp(a.o + 1.6 * by, -w, w); // keep your side
        if (ds > .3 && ds < 3.6 + Math.max(0, dv) * .35 && Math.abs(a.o - b.o) < .95) hold = Math.min(hold, Math.max(a.v - .4, a.down ? 6 : 0)); }
      vt = Math.min(vt, hold); const e = vt - b.v, gas = e > -.3 ? 1 : 0, brake = e < -.8 ? clamp(-e / 2.5, 0, 1) : 0; b.gas = damp(b.gas, gas, 11, dt); b.brake = damp(b.brake, brake, 9, dt); if (b.cut > 0) b.cut -= dt;
      const lat = clamp(Math.tan(Math.abs(b.lean)) / 1.55, 0, 1), left = Math.sqrt(Math.max(.1, 1 - (lat * .95) ** 2)), acc = Math.min(PULL, POWER / Math.max(b.v, 6)) * b.gas * left * (b.cut > 0 ? .15 : 1), long = acc - STOP * 1.05 * b.brake * Math.min(1, b.v / 2) - DRAG * b.v * b.v - .15 - (b.gas < .1 ? .9 : 0) * Math.min(1, b.v / 5);
      b.v = Math.max(0, b.v + (long - G * b.slope) * dt); const top = .6 + b.v * .055, go = clamp((want - b.o) * 1.5, -top, top) * Math.min(1, b.v / 4), was = b.vo; b.vo = damp(b.vo, go, 3.4, dt); b.o = clamp(b.o + (b.vo + b.bump) * dt, -w - .6, w + .6); b.bump = damp(b.bump, 0, 3, dt); b.d += b.v * dt / Math.max(.6, 1 - R.val(R.T.k, s) * b.o);
      const k = R.val(K, s + b.v * .1), to = clamp(Math.atan((b.v * b.v * k + (b.vo - was) / Math.max(dt, 1e-3) * .8) / G), -.99, .99); b.leanV += (49 * (to - b.lean) - 13 * b.leanV) * dt; b.lean += clamp(b.leanV, -3, 3) * dt; b.long = long;
      b.side = damp(b.side, Math.sign(b.lean) * .1 * b.gas * clamp((lat - .7) / .3, 0, 1) * clamp((70 - b.v) / 40, 0, 1), 6, dt); b.pitch = damp(b.pitch, b.v < 1 ? 0 : clamp(long / 11, -1, 1) * (long > 0 ? .05 * clamp((55 - b.v) / 35, 0, 1) * b.gas : .035), 6, dt); b.scrape = Math.abs(b.lean) > .86 ? 1 : 0;
      let g = b.gear; if (b.v > GEARS[g] * .985 && g < 6) { g++; b.cut = .055; } else if (g > 1 && b.v < GEARS[g - 1] * .8) g--; b.gear = g; b.rpm = damp(b.rpm, clamp(b.v / GEARS[g], .16, 1.02), 22, dt); this.stand(b);
    }
  }
  /** The player rubs against somebody: both are pushed apart. Answers how hard, 0 if not at all. */
  touch(ride, me, dt) {
    let hit = 0, near = false; if (ride.down) return 0; for (const b of this.list) { const ds = gap(b.d, me.d), dl = b.o - me.o, wide = .62; if (Math.abs(ds) > 1.9 || Math.abs(dl) > wide) continue; near = true; const sg = Math.sign(dl) || 1, deep = wide - Math.abs(dl), dv = me.v - b.v;
      if (ds > .8 && dv > 0) { ride.v -= Math.min(dv, (3 + dv * 3) * this.press * dt); hit = Math.max(hit, dv); } const q = R.yawAt(ride.s), push = -sg * deep * Math.min(1, dt * 7) * this.press; ride.x += Math.cos(q) * push; ride.z += Math.sin(q) * push; ride.where(); b.bump = clamp(b.bump + sg * 9 * dt, -2.2, 2.2); hit = Math.max(hit, .5); }
    this.press = damp(this.press || 0, near ? 1 : 0, near ? 7 : 4, dt); return hit; // the touch builds up over a moment, like two people leaning on each other
  }
  place(d) { return 1 + this.list.filter(b => b.d > d).length; }
}
