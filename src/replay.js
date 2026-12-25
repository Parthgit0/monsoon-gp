// The last three quarters of a minute, kept so that it can be watched again from cameras beside the track.
import * as THREE from 'three'; import * as R from './track.js'; import { clamp, lerp, damp, hash } from './data.js';
const F = ['x', 'y', 'z', 'yaw', 'lean', 'side', 'pitch', 'slope', 'v', 'brake', 'gas', 'gear', 'rpm', 'down', 'sd', 'dir', 'v0', 'hit', 's', 'scrape', 'o', 'grass'], N = F.length, HZ = 30, turns = new Set(['yaw', 'dir']);
export class Replay {
  constructor(teams, seconds = 45) { this.max = seconds * HZ; this.six = teams + 1; this.L = []; this.t = 0; this.wait = 0; this.cast = Array.from({ length: this.six }, (_, i) => ({ i: i - 1, ground: 'road', mist: 0, drop: 0 })); this.eye = new THREE.Vector3(); this.to = new THREE.Vector3(); this.fov = 30; this.cam = -1; }
  get length() { return this.L.length / HZ; }
  clear() { this.L.length = 0; this.wait = 0; }
  keep(dt, ride, list) { this.wait -= dt; if (this.wait > 0) return; this.wait += 1 / HZ; if (this.wait < 0) this.wait = 0; const a = this.L.length >= this.max ? this.L.shift() : new Float32Array(N * this.six); [ride, ...list].forEach((b, i) => F.forEach((k, j) => { a[i * N + j] = k === 'grass' ? +(b.ground === 'grass') : +b[k] || 0; })); this.L.push(a); }
  /** How much of the road near s a wall or a bank hides from somebody standing at o. */
  hidden(s, o) { let n = 0; const e = R.at(s, o), p = {}, q = {}; for (let d = -70; d <= 100; d += 17) { R.at(s + d, R.val(R.T.line, s + d), p); for (const f of [.3, .5, .7]) { R.locate(lerp(e.x, p.x, f), lerp(e.z, p.z, f), -1, q); if (Math.abs(q.o) > R.val(R.T.wall[q.o > 0 ? 1 : 0], q.s) - .3) { n++; break; } } } return n; }
  start() { this.t = 0; this.cam = -1; }
  /** Moves on by dt; at the end it starts again. */
  play(dt) {
    this.t += dt; const last = this.L.length - 1; if (last < 2) return false; let q = this.t * HZ; if (q >= last) { this.start(); q = 0; } const i = Math.floor(q), f = q - i, A = this.L[i], B = this.L[i + 1];
    this.cast.forEach((b, n) => { F.forEach((k, j) => { const a = A[n * N + j]; let c = B[n * N + j]; if (turns.has(k)) c = a + Math.atan2(Math.sin(c - a), Math.cos(c - a)); b[k] = k === 's' ? (Math.abs(c - a) > 50 ? c : lerp(a, c, f)) : k === 'gear' || k === 'down' || k === 'sd' || k === 'hit' || k === 'scrape' ? a : lerp(a, c, f); }); if (Math.hypot(B[n * N] - A[n * N], B[n * N + 2] - A[n * N + 2]) > 8) { b.x = A[n * N]; b.y = A[n * N + 1]; b.z = A[n * N + 2]; } b.team = null; b.use = b.front = b.cut = 0; b.ground = b.grass ? 'grass' : 'road'; b.d = b.s; b.long = 0; }); return true;
  }
  /** Points the camera. Every 190 m of track has a place of its own: low by the kerb, at the wall, or up on a crane; and now and then the camera rides along. True when it has just cut to another. */
  look(camera, dt, now) {
    const b = this.cast[0], G = 190, c = Math.floor(R.wrap(b.s + 75) / G), cut = c !== this.cam, kind = c % 5; if (cut) { this.cam = c; const s = c * G + (c % 2 ? 40 : 10), k = R.val(R.T.k, s), side = Math.abs(k) > .004 ? -Math.sign(k) : hash(c, 3) < .5 ? -1 : 1, place = sg => (kind === 1 ? R.val(R.T.w, s) + 2.6 : R.val(R.T.wall[sg > 0 ? 1 : 0], s) - 1) * sg, sg = this.hidden(s, place(side)) > this.hidden(s, place(-side)) ? -side : side, o = place(sg), p = R.at(s, o); this.eye.set(p.x, p.y + [1.7, .45, 2.4, 7, 1.2][kind], p.z); }
    const S = Math.sin(b.yaw), C = Math.cos(b.yaw); if (kind === 4) { // from a bike alongside
      const a = b.yaw + 2.5 + .5 * Math.sin(now * .35), e = new THREE.Vector3(b.x + Math.sin(a) * 4.2 , 0, b.z - Math.cos(a) * 4.2); e.y = Math.max(R.height(e.x, e.z) + .5, b.y + .75 + .3 * Math.sin(now * .5)); this.eye.copy(e); this.to.set(b.x + S * .4, b.y + .7, b.z - C * .4); this.fov = 46; }
    else { const lead = clamp(b.v * .035, 0, 2.2), to = new THREE.Vector3(b.x + S * lead, b.y + .75, b.z - C * lead); if (cut) this.to.copy(to); else this.to.lerp(to, 1 - Math.exp(-dt * 16)); const d = this.eye.distanceTo(to), w = clamp(Math.atan(3.1 / Math.max(3, d)) * 2 * 57.3, 7, 58); this.fov = cut ? w : damp(this.fov, w, 5, dt); }
    camera.position.copy(this.eye); camera.up.set(0, 1, 0); camera.lookAt(this.to); const j = kind === 4 ? .0025 : .0009 * this.fov / 20; camera.rotateX(j * Math.sin(now * 5.3) * Math.sin(now * 2.1 + 1)); camera.rotateY(j * Math.sin(now * 4.1 + 2) * Math.sin(now * 1.7)); camera.fov = this.fov * (camera.aspect < 1 ? 1.6 : 1); camera.updateProjectionMatrix(); return cut || kind === 4 && dt === 0;
  }
}
