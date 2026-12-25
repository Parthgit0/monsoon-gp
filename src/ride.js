// How the bike rides. No drawing in here, so a test can ride a lap in a second.
// A motorbike turns by leaning: at speed v and lean a it comes round at g·tan(a)/v. Everything else hangs on that.
import { clamp, lerp, damp } from './data.js'; import * as R from './track.js';
export const G = 9.81, GRIP = 1.55 /* sideways g the tyres hold: a lean of 57° */, STOP = 9.6 /* braking, m/s² */, PULL = 10.2 /* more than this and the front wheel lifts */, POWER = 890 /* W per kg, bike and rider */, DRAG = .00109;
export const GEARS = [0, 34, 47, 59, 71, 83, 97]; // where each gear runs out, m/s
export const REACH = Math.atan(GRIP);
/** How much the bike helps. near: how far past a safe speed it lets you go before it brakes for you; share: how much of a bend it holds by itself; pull: how firmly it keeps to the road, hands off and hands on; edge: how far over the edge it lets you wander, m. Pro has none of this. */
export const HELP = { easy: { near: .93, share: .58, pull: [1.5, 3.4], edge: 0 }, normal: { near: 1.3, share: .2, pull: [1, 2.7], edge: 4.5 }, hard: { near: 1.85, share: 0, pull: [.35, 2.3], edge: 9 } };
export class Ride {
  constructor(say = () => {}) { this.say = say; this.level = 'easy'; this.put(-12); }
  put(s, o = 0, v = 0) { const p = R.at(s, o); Object.assign(this, { x: p.x, z: p.z, y: p.y, yaw: p.yaw, v, lean: 0, leanV: 0, side: 0, sideV: 0, pitch: 0, brake: 0, gas: 0, long: 0, gear: 1, rpm: .2, cut: 0, use: 0, front: 0, hot: 0, down: 0, off: 0, scrape: 0, slope: 0, wall: 0, ground: 'road', steer: 0 }); this.i = -1; this.where(); }
  where() { const q = R.locate(this.x, this.z, this.i, this.q ??= {}); this.i = q.i; this.s = q.s; this.o = q.o; }
  get help() { return HELP[this.level]; }
  /** I: { gas 0..1, brake 0..1, steer -1..1 } */
  update(dt, I) {
    if (this.down) return this.slideOn(dt);
    const w = R.val(R.T.w, this.s), a = Math.abs(this.o), was = this.ground; this.ground = a < w ? 'road' : a < w + 1.5 ? 'kerb' : a < w + 4.5 ? 'apron' : 'grass';
    if (this.help) { const v = this.v, near = this.help.near; let over = 0; for (let q = 0; q < 300; q += q < 40 ? 5 : 15) over = Math.max(over, v - Math.sqrt(R.val(R.T.safe, this.s + q) ** 2 * near + 2 * 9.5 * Math.max(0, q - v * .12))); this.eased = over > 0; if (over > 0) I = { ...I, gas: 0, brake: Math.max(I.brake, clamp(over / 2, 0, 1)) }; } else this.eased = false; // too fast for what is coming: Easy brakes in good time, the others only to save you from the worst
    const mu = this.ground === 'grass' ? .5 : this.ground === 'road' ? 1 : .96, most = Math.atan(GRIP * mu), v = this.v;
    this.brake = damp(this.brake, I.brake, I.brake > this.brake ? 9 : 16, dt); this.gas = damp(this.gas, I.brake > .1 ? 0 : I.gas, 11, dt); this.steer = damp(this.steer, I.steer, 14, dt);
    // ---- the lean. A key is only on or off, so with help the bike reads the corner: held, it leans as far as this corner needs and a little more; let go, it eases out
    const free = Math.min(lerp(REACH, .5, clamp((v - 38) / 50, 0, 1)), Math.atan(v * 1.5 / G)), st = this.steer; let to = st * free;
    if (this.help) { // the bike holds the bend and points along it; the rider's hand moves it across the road. Easy does nearly all of that, the others want the corner asked for
      const A = this.help, k = R.val(R.T.k, this.s + v * .2) * .6 + R.val(R.T.k, this.s + v * .34) * .4, kk = k / Math.max(.4, 1 - k * this.o), sg = Math.sign(k), ask = clamp(st * sg, 0, 1), off = this.yaw - R.yawAt(this.s), e = off - Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      const idle = (1 - ask) * clamp(Math.abs(Math.atan(v * v * kk / G)) / .15, 0, 1); let across = st * (3.2 + v * .1); const push = across, room = o => R.val(R.T.w, this.s) - .9 - o * this.o, right = room(1) * 1.5, left = -room(-1) * 1.5; across = A.edge ? clamp(across, left - A.edge, right + A.edge) : clamp(across, Math.min(left, right), Math.max(left, right)); // near the edge it is drawn back
      across = lerp(across, push, idle); // in a corner nobody leans for, the bike runs wide
      const share = lerp(A.share, 1, ask), hand = Math.abs(st), pull = lerp(A.pull[0], A.pull[1], hand) * (clamp(across / Math.max(v, 8), -.42, .42) - e), soft = lerp(.17, 1.2, hand); to = Math.atan(v * v * kk * share / G) + clamp(Math.atan(v * pull / G), -soft, soft); // hands off, it settles gently and never flicks over to the other side
    }
    to = clamp(to, -most, most); const stiff = lerp(8.2, 5, clamp(v / 85, 0, 1)); this.leanV += (stiff * stiff * (to - this.lean) - 2 * stiff * .92 * this.leanV) * dt; this.leanV = clamp(this.leanV, -3, 3); this.lean += this.leanV * dt;
    if (this.help) this.brake = Math.min(this.brake, 1.06 * Math.sqrt(Math.max(.05, 1.16 - Math.min(1, (Math.tan(this.lean) / (GRIP * mu)) ** 2)))); // and the brakes ease off by themselves before the front goes
    // ---- one tyre does two jobs: what cornering takes, braking and pulling cannot have
    const lat = Math.min(1.2, Math.tan(Math.abs(this.lean)) / (GRIP * mu)), left = Math.sqrt(Math.max(.06, 1 - Math.min(1, lat * .95) ** 2)), slip = Math.max(0, lat * lat + (this.brake * .95) ** 2 - 1.12);
    let acc = Math.min(PULL * mu, POWER / Math.max(v, 6)) * this.gas * left; if (this.cut > 0) { this.cut -= dt; acc *= .15; } const stop = STOP * mu * this.brake * lerp(left, 1, .12) * Math.min(1, v / 2);
    const drag = DRAG * v * v * (1 + this.brake * .15) + .15 + (this.gas < .1 ? .9 : 0) * Math.min(1, v / 5) + (this.ground === 'grass' ? 2.6 + v * .045 : 0); const f = { x: Math.sin(this.yaw), z: -Math.cos(this.yaw) }; this.slope = damp(this.slope, (R.height(this.x + f.x * 2, this.z + f.z * 2) - R.height(this.x - f.x * 2, this.z - f.z * 2)) / 4, 12, dt);
    this.long = acc - stop - drag; this.v = Math.max(0, v + (this.long - G * this.slope * (v > 1 || this.gas ? 1 : 0)) * dt);
    // turning. Hard on the brakes the bike stands up and runs wide
    const turn = G * Math.tan(this.lean) / Math.max(v, 7) * Math.min(1, v / 5) * (1 - .3 * this.brake * lat); this.yaw += clamp(turn, -1.9, 1.9) * dt; this.use = Math.hypot(lat, (acc + stop) / (STOP * mu));
    // the back steps out: under power when leant over, or light under the brakes
    const sg = Math.sign(this.lean) || 1, out = sg * (.2 * this.gas * smooth(.72, 1, lat) * smooth(78, 30, v) + .16 * this.brake * smooth(.2, .6, lat) * smooth(12, 30, v)); this.sideV += (46 * (out - this.side) - 9 * this.sideV) * dt; this.side += this.sideV * dt;
    this.x += Math.sin(this.yaw) * this.v * dt; this.z -= Math.cos(this.yaw) * this.v * dt; this.where(); this.y = R.height(this.x, this.z);
    this.pitch = damp(this.pitch, this.v < 1 ? 0 : clamp(this.long / 11, -1, 1) * (this.long > 0 ? .07 * smooth(60, 20, v) * this.gas : .035), 6, dt); this.gears(dt);
    // ---- what goes wrong
    this.front = clamp(this.front + (slip > .22 ? slip * 2.1 : -2.4) * dt, 0, 1); if (this.front >= 1) return this.fall('The front let go'); // too much brake at full lean; the squeal is the warning
    if (this.ground === 'grass') { this.off += dt; if (Math.abs(this.lean) > most * 1.12 && this.off > (this.help ? .7 : .3)) return this.fall('Too much lean on the grass'); } else this.off = 0;
    if (this.ground === 'kerb' && was === 'road') this.say('kerb'); const wall = R.val(R.T.wall[this.o > 0 ? 1 : 0], this.s) - .5; this.wall = Math.max(0, this.wall - dt);
    if (Math.abs(this.o) > wall) { const d = this.yaw - R.yawAt(this.s), into = Math.sin(d) * this.v * Math.sign(this.o), p = R.at(this.s, Math.sign(this.o) * wall); this.x = p.x; this.z = p.z; if (into > 5.5) return this.fall('Into the barrier', true); if (into > 0) { this.yaw = R.yawAt(this.s) - Math.sign(this.o) * .03; this.v *= .94; if (!this.wall) this.say('scrape'); this.wall = .4; } }
    this.scrape = Math.abs(this.lean) > .86 && this.ground !== 'grass' ? 1 : 0; // knee on the ground
  }
  gears(dt) { let g = this.gear; const v = this.v; if (v > GEARS[g] * .985 && g < 6) { g++; this.cut = .055; this.say('up'); } else if (g > 1 && v < GEARS[g - 1] * .8) { g--; this.say('down'); } this.gear = g; const want = clamp(v / GEARS[g], .16, 1.02); this.rpm = damp(this.rpm, v < 4 ? Math.max(want, .16 + this.gas * .4) : want, 22, dt); }
  fall(why, hit) { this.down = .001; this.hit = !!hit; this.why = why; this.sd = Math.sign(this.lean) || 1; this.dir = this.yaw; if (hit) { this.dir = R.yawAt(this.s) - Math.sign(this.o) * .25; this.v *= .45; } this.v0 = this.v; this.spin = 0; this.say('fall', why); }
  slideOn(dt) { // down: bike and rider slide on, along the way they were going
    this.down += dt; const g = Math.abs(this.o) > R.val(R.T.w, this.s) + 4.5; this.v = Math.max(0, this.v - (g ? 11 : 7.5) * dt); this.lean = damp(this.lean, this.sd * 1.42, 9, dt); this.spin += this.v * .035 * dt * this.sd; this.yaw = this.dir + this.spin; this.x += Math.sin(this.dir) * this.v * dt; this.z -= Math.cos(this.dir) * this.v * dt; this.where();
    const wall = R.val(R.T.wall[this.o > 0 ? 1 : 0], this.s) - .7; if (Math.abs(this.o) > wall) { const p = R.at(this.s, Math.sign(this.o) * wall); this.x = p.x; this.z = p.z; this.dir = R.yawAt(this.s); this.v *= .6; } this.y = R.height(this.x, this.z); this.rpm = damp(this.rpm, .1, 3, dt); this.gas = this.brake = this.scrape = this.front = 0; this.long = 0; this.use = 1;
    if (this.down > 3 || (this.down > 1.7 && this.v < 1)) { const s = this.s; this.put(s, R.val(R.T.line, s), 17); this.gear = 1; this.say('back'); }
  }
}
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Rides by itself, for tests and for the picture behind the menu. nerve: 1 rides to the ideal speeds. keys: only full on or full off, as a keyboard does. */
export function robot(b, nerve = .93, keys = false) {
  const look = 6 + b.v * .32, t = R.at(b.s + look, R.val(R.T.line, b.s + look)); let d = Math.atan2(t.x - b.x, -(t.z - b.z)) - b.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; const turn = 2 * Math.sin(d) / look, want = Math.atan(turn * b.v * b.v / G);
  let steer = b.help ? clamp((R.val(R.T.line, b.s + b.v * .45) - b.o) * .5, -1, 1) : clamp((want - b.lean - b.leanV * .12) * 5 + want / .8, -1, 1); if (keys) steer = Math.abs(steer) < .35 ? 0 : Math.sign(steer);
  const v = R.val(R.T.v, b.s + b.v * .12) * nerve, e = v - b.v; return { steer, gas: e > -.3 ? 1 : 0, brake: e < -.8 ? (keys ? 1 : clamp(-e / 2.5, 0, 1)) : 0 };
}
