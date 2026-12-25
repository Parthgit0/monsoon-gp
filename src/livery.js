// The colours of the team, painted by hand. The team is invented: no real maker, sponsor or rider.
import * as THREE from 'three';
export const TEAM = { name: 'BIJLI', no: '71', a: '#16123f', b: '#ff7a1a', c: '#f4f1ea', d: '#e8175d' };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, F = "'Avenir Next Condensed', 'Arial Narrow', 'Roboto Condensed', sans-serif";
/** The bike's two sides, 2.3 m long and 1.15 m high each: right side on top. */
export function livery(k = TEAM) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'), M = 2048 / 2.3;
  for (const right of [true, false]) { g.save(); g.beginPath(); g.rect(0, right ? 0 : 1024, 2048, 1024); g.clip(); const X = z => (right ? 1.15 - z : z + 1.15) * M, Y = y => (right ? 1024 : 2048) - (y - .05) * M, P = (p, f) => { g.fillStyle = f; g.beginPath(); p.forEach(([z, y], i) => i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y))); g.fill(); };
    g.fillStyle = k.a; g.fillRect(0, right ? 0 : 1024, 2048, 1024); P([[-1.15, .98], [-.72, .98], [-.36, .62], [-.62, .5], [-1.15, .7]], k.c); // white nose, for the number
    P([[-.62, .05], [-.5, .5], [-.2, .74], [.5, 1.2], [.32, 1.2], [-.36, .84], [-.74, .52], [-.86, .05]], k.b); P([[-.56, .05], [-.44, .46], [-.16, .69], [.6, 1.2], [.55, 1.2], [-.19, .73], [-.5, .5], [-.62, .05]], k.d); // the flash
    P([[-.3, .05], [-.2, .25], [.5, .42], [.5, .05]], k.b); P([[.42, .7], [1.15, .93], [1.15, 1.2], [.7, 1.2]], k.b); P([[.44, .66], [1.15, .88], [1.15, .915], [.43, .69]], k.c);
    const bolt = (z, y, s, f) => P([[z + .02 * s, y + .1 * s], [z - .05 * s, y - .01 * s], [z - .005 * s, y - .005 * s], [z - .03 * s, y - .1 * s], [z + .05 * s, y + .02 * s], [z + .008 * s, y + .015 * s]].map(([a, b]) => [z + (a - z) * (right ? 1 : 1), b]), f);
    const T = (t, z, y, h, f, tilt = 0, stroke) => { g.save(); g.translate(X(z), Y(y)); g.rotate(tilt * (right ? -1 : 1)); g.transform(1, 0, right ? -.2 : .2, 1, 0, 0); g.font = `italic 800 ${h * M}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (stroke) { g.lineWidth = h * M * .14; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(t, 0, 0); } g.fillStyle = f; g.fillText(t, 0, 0); g.restore(); };
    T(k.name, -.02, .5, .2, k.c, 0); T('RACING', .08, .375, .066, k.c); T(k.no, -.765, .8, .16, k.a, 0, k.c); T(k.no, .82, .985, .075, k.c); bolt(-.36, .46, 1.15, k.c); T('CHAI.DEV', -.02, .22, .075, k.a); T('KAVERI', .06, .9, .06, k.c); g.restore(); }
  return tex(c);
}
export function helmet(k = TEAM) { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = k.c; g.fillRect(0, 0, 1024, 512); g.fillStyle = k.b; g.beginPath(); for (const x of [0, 512]) { g.moveTo(x + 40, 0); g.lineTo(x + 200, 0); g.lineTo(x + 330, 512); g.lineTo(x + 230, 512); } g.fill(); g.fillStyle = k.a; g.fillRect(0, 360, 1024, 152); g.fillStyle = k.d; g.fillRect(0, 336, 1024, 24); g.fillStyle = k.a; g.font = `italic 900 130px ${F}`; g.textAlign = 'center'; for (const x of [140, 652]) g.fillText(k.no, x + 160, 230); return tex(c); }
/** The rider's screen: redrawn a few times a second. */
export class Dash {
  constructor() { this.c = document.createElement('canvas'); this.c.width = 512; this.c.height = 288; this.t = tex(this.c); this.was = ''; }
  draw(kmh, gear, rpm, lap) { const id = `${kmh}|${gear}|${Math.round(rpm * 30)}|${lap}`; if (id === this.was) return; this.was = id; const g = this.c.getContext('2d'); g.fillStyle = '#05070b'; g.fillRect(0, 0, 512, 288); for (let i = 0; i < 30; i++) { g.fillStyle = i / 30 < rpm ? i > 26 ? '#ff2d3f' : i > 20 ? '#ffb000' : '#38e08a' : '#1b212c'; g.fillRect(16 + i * 16.2, 16, 12, 46); } g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 170px ${F}`; g.fillText(gear, 100, 232); g.font = `700 110px ${F}`; g.textAlign = 'right'; g.fillText(kmh, 440, 196); g.font = `600 30px ${F}`; g.fillStyle = '#93a0b5'; g.fillText('km/h', 498, 196); g.font = `600 40px ${F}`; g.fillStyle = '#ffd36b'; g.fillText(lap, 498, 262); this.t.needsUpdate = true; }
}
